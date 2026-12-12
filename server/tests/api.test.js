const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../app');

let mongoServer;

beforeAll(async () => {
    process.env.JWT_SECRET = 'test-secret-for-jest';
    mongoServer = await MongoMemoryServer.create();
    const uri = mongoServer.getUri();
    await mongoose.connect(uri);
}, 120000);

afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) {
        await mongoServer.stop();
    }
});

beforeEach(async () => {
    const collections = mongoose.connection.collections;
    for (const key of Object.keys(collections)) {
        await collections[key].deleteMany({});
    }
});

async function registerAndGetToken(user = { name: 'Alice', email: 'alice@example.com', password: 'password123' }) {
    const res = await request(app).post('/api/auth/register').send(user);
    return { token: res.body.token, user: res.body.user, res };
}

describe('Auth & per-user isolation', () => {
    test('registers, logs in, fetches /me, and rejects unauthenticated requests', async () => {
        const unauth = await request(app).get('/api/contacts');
        expect(unauth.status).toBe(401);

        const { token, res: regRes } = await registerAndGetToken();
        expect(regRes.status).toBe(201);
        expect(regRes.body.user.email).toBe('alice@example.com');
        expect(regRes.body.user.password).toBeUndefined();

        const dupReg = await request(app)
            .post('/api/auth/register')
            .send({ name: 'Alice2', email: 'ALICE@example.com', password: 'password123' });
        expect(dupReg.status).toBe(409);

        const loginRes = await request(app)
            .post('/api/auth/login')
            .send({ email: 'alice@example.com', password: 'password123' });
        expect(loginRes.status).toBe(200);
        expect(loginRes.body.token).toBeTruthy();

        const meRes = await request(app)
            .get('/api/auth/me')
            .set('Authorization', `Bearer ${token}`);
        expect(meRes.status).toBe(200);
        expect(meRes.body.name).toBe('Alice');
    });

    test('isolates contacts per user across read, update, and delete', async () => {
        const alice = await registerAndGetToken({
            name: 'Alice',
            email: 'alice@example.com',
            password: 'password123',
        });
        const bob = await registerAndGetToken({
            name: 'Bob',
            email: 'bob@example.com',
            password: 'password123',
        });

        const created = await request(app)
            .post('/api/contacts')
            .set('Authorization', `Bearer ${alice.token}`)
            .send({ name: 'Charlie', email: 'charlie@example.com', phone: '555-1234', message: 'VIP' });
        expect(created.status).toBe(201);
        const contactId = created.body._id;

        const bobList = await request(app)
            .get('/api/contacts')
            .set('Authorization', `Bearer ${bob.token}`);
        expect(bobList.status).toBe(200);
        expect(bobList.body).toHaveLength(0);

        const bobUpdate = await request(app)
            .put(`/api/contacts/${contactId}`)
            .set('Authorization', `Bearer ${bob.token}`)
            .send({ name: 'Hacked' });
        expect(bobUpdate.status).toBe(404);

        const bobDelete = await request(app)
            .delete(`/api/contacts/${contactId}`)
            .set('Authorization', `Bearer ${bob.token}`);
        expect(bobDelete.status).toBe(404);

        const aliceList = await request(app)
            .get('/api/contacts')
            .set('Authorization', `Bearer ${alice.token}`);
        expect(aliceList.body).toHaveLength(1);
    });
});

describe('Contact CRUD, duplicate detection, merge, and import/export', () => {
    test('creates, updates, detects normalized duplicates, and merges contacts', async () => {
        const { token } = await registerAndGetToken();

        const c1 = await request(app)
            .post('/api/contacts')
            .set('Authorization', `Bearer ${token}`)
            .send({ name: 'Jane Doe', email: 'Jane@Example.com', phone: '(555) 111-2222', message: 'First note' });
        expect(c1.status).toBe(201);

        // Duplicate phone with different formatting triggers 409
        const dupRes = await request(app)
            .post('/api/contacts')
            .set('Authorization', `Bearer ${token}`)
            .send({ name: 'Jane D.', email: 'jane.alt@example.com', phone: '555.111.2222', message: 'Second note' });
        expect(dupRes.status).toBe(409);
        expect(dupRes.body.code).toBe('DUPLICATE_CONTACT');
        expect(dupRes.body.duplicates).toHaveLength(1);

        // Merge incoming into existing contact
        const mergeRes = await request(app)
            .post('/api/contacts/merge')
            .set('Authorization', `Bearer ${token}`)
            .send({
                targetId: c1.body._id,
                incoming: { name: 'Jane Doe', email: 'jane.alt@example.com', phone: '555-111-2222', message: 'Second note' },
            });
        expect(mergeRes.status).toBe(200);
        expect(mergeRes.body.email).toBe('jane.alt@example.com');
        expect(mergeRes.body.message).toContain('First note');
        expect(mergeRes.body.message).toContain('Second note');

        // Full edit/update via PUT
        const editRes = await request(app)
            .put(`/api/contacts/${c1.body._id}`)
            .set('Authorization', `Bearer ${token}`)
            .send({ name: 'Jane Updated', email: 'jane.updated@example.com', phone: '555-999-0000', message: 'Edited' });
        expect(editRes.status).toBe(200);
        expect(editRes.body.name).toBe('Jane Updated');
        expect(editRes.body.phone).toBe('555-999-0000');

        // Delete contact
        const delRes = await request(app)
            .delete(`/api/contacts/${c1.body._id}`)
            .set('Authorization', `Bearer ${token}`);
        expect(delRes.status).toBe(200);
    });

    test('exports and imports CSV and vCard with duplicate handling', async () => {
        const { token } = await registerAndGetToken();

        // Import CSV
        const csvPayload = [
            'Name,Email,Phone,Notes',
            'Ada Lovelace,ada@example.com,555-1000,Math',
            'Grace Hopper,grace@example.com,555-2000,Navy',
            'Invalid Row,bad-email,,Should fail',
        ].join('\n');

        const importCsvRes = await request(app)
            .post('/api/contacts/import')
            .set('Authorization', `Bearer ${token}`)
            .send({ format: 'csv', content: csvPayload, mode: 'skip' });
        expect(importCsvRes.status).toBe(200);
        expect(importCsvRes.body.importedCount).toBe(2);
        expect(importCsvRes.body.errors).toHaveLength(1);

        // Export vCard
        const exportVcfRes = await request(app)
            .get('/api/contacts/export?format=vcf')
            .set('Authorization', `Bearer ${token}`);
        expect(exportVcfRes.status).toBe(200);
        expect(exportVcfRes.headers['content-type']).toContain('text/vcard');
        expect(exportVcfRes.text).toContain('FN:Ada Lovelace');
        expect(exportVcfRes.text).toContain('FN:Grace Hopper');

        // Export CSV
        const exportCsvRes = await request(app)
            .get('/api/contacts/export?format=csv')
            .set('Authorization', `Bearer ${token}`);
        expect(exportCsvRes.status).toBe(200);
        expect(exportCsvRes.headers['content-type']).toContain('text/csv');
        expect(exportCsvRes.text).toContain('Ada Lovelace');

        // Dry-run vCard import detects duplicates
        const vcfImport = [
            'BEGIN:VCARD',
            'VERSION:3.0',
            'FN:Ada L.',
            'TEL:5551000',
            'NOTE:Updated note',
            'END:VCARD',
            'BEGIN:VCARD',
            'VERSION:3.0',
            'FN:Alan Turing',
            'EMAIL:alan@example.com',
            'TEL:555-3000',
            'END:VCARD',
        ].join('\r\n');

        const dryRunRes = await request(app)
            .post('/api/contacts/import')
            .set('Authorization', `Bearer ${token}`)
            .send({ format: 'vcf', content: vcfImport, dryRun: true });
        expect(dryRunRes.status).toBe(200);
        expect(dryRunRes.body.duplicates).toHaveLength(1);
        expect(dryRunRes.body.newCount).toBe(1);

        // Commit vCard import in merge mode
        const mergeImportRes = await request(app)
            .post('/api/contacts/import')
            .set('Authorization', `Bearer ${token}`)
            .send({ format: 'vcf', content: vcfImport, mode: 'merge' });
        expect(mergeImportRes.status).toBe(200);
        expect(mergeImportRes.body.importedCount).toBe(1);
        expect(mergeImportRes.body.mergedCount).toBe(1);
    });
});
