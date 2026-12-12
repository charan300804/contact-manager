const express = require('express');
const mongoose = require('mongoose');
const Contact = require('../models/Contact');
const { authenticateToken } = require('../middleware/auth');
const { normalizeEmail, normalizePhone, validateContactInput } = require('../utils/normalize');
const {
    findDuplicateContacts,
    mergeIntoContact,
    groupExistingDuplicates,
} = require('../utils/duplicate');
const {
    contactsToCsv,
    parseCsvContacts,
    contactsToVcf,
    parseVcfContacts,
} = require('../utils/vcardCsv');

const router = express.Router();

router.use(authenticateToken);

// GET /api/contacts - View authenticated user's contacts
router.get('/', async (req, res) => {
    try {
        const contacts = await Contact.find({ user: req.user.id }).sort({ createdAt: -1 });
        return res.json(contacts);
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

// GET /api/contacts/duplicates - List duplicate clusters for authenticated user
router.get('/duplicates', async (req, res) => {
    try {
        const contacts = await Contact.find({ user: req.user.id }).sort({ createdAt: 1 });
        const groups = groupExistingDuplicates(contacts);
        return res.json({ groups });
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

// GET /api/contacts/export?format=csv|vcf - Export contacts as CSV or vCard
router.get('/export', async (req, res) => {
    try {
        const format = String(req.query.format || 'csv').toLowerCase();
        if (!['csv', 'vcf', 'vcard'].includes(format)) {
            return res.status(400).json({ message: 'Unsupported export format. Use csv or vcf.' });
        }

        const contacts = await Contact.find({ user: req.user.id }).sort({ name: 1 });
        if (format === 'vcf' || format === 'vcard') {
            const payload = contactsToVcf(contacts);
            res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
            res.setHeader('Content-Disposition', 'attachment; filename="contacts.vcf"');
            return res.send(payload);
        }

        const payload = contactsToCsv(contacts);
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="contacts.csv"');
        return res.send(payload);
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

// POST /api/contacts/import - Parse, validate, and import CSV or vCard contacts
router.post('/import', async (req, res) => {
    try {
        const format = String(req.body?.format || '').toLowerCase();
        const content = typeof req.body?.content === 'string' ? req.body.content : '';
        const mode = ['skip', 'merge', 'create'].includes(req.body?.mode) ? req.body.mode : 'skip';
        const dryRun = Boolean(req.body?.dryRun);

        if (!['csv', 'vcf', 'vcard'].includes(format)) {
            return res.status(400).json({ message: 'Import format must be csv or vcf' });
        }
        if (!content.trim()) {
            return res.status(400).json({ message: 'Import file content cannot be empty' });
        }

        const parsed = format === 'csv' ? parseCsvContacts(content) : parseVcfContacts(content);
        const existingContacts = await Contact.find({ user: req.user.id });

        // Track existing + newly created contacts by normalized email/phone for in-batch dedup
        const emailMap = new Map();
        const phoneMap = new Map();
        for (const c of existingContacts) {
            if (c.normalizedEmail) emailMap.set(c.normalizedEmail, c);
            if (c.normalizedPhone) phoneMap.set(c.normalizedPhone, c);
        }

        const duplicateEntries = [];
        const createdContacts = [];
        const mergedContacts = [];
        let skippedCount = 0;

        for (const row of parsed.valid) {
            const nEmail = normalizeEmail(row.email);
            const nPhone = normalizePhone(row.phone);
            const match = (nEmail && emailMap.get(nEmail)) || (nPhone && phoneMap.get(nPhone)) || null;

            if (match) {
                duplicateEntries.push({
                    incoming: row,
                    existing: {
                        _id: match._id,
                        name: match.name,
                        email: match.email,
                        phone: match.phone,
                    },
                });
                if (dryRun) continue;

                if (mode === 'skip') {
                    skippedCount++;
                    continue;
                }
                if (mode === 'merge') {
                    const updated = await mergeIntoContact(match, row);
                    if (updated.normalizedEmail) emailMap.set(updated.normalizedEmail, updated);
                    if (updated.normalizedPhone) phoneMap.set(updated.normalizedPhone, updated);
                    mergedContacts.push(updated);
                    continue;
                }
            }

            if (dryRun) continue;

            const created = await Contact.create({
                user: req.user.id,
                name: row.name,
                email: row.email,
                phone: row.phone,
                message: row.message,
            });
            if (created.normalizedEmail && !emailMap.has(created.normalizedEmail)) {
                emailMap.set(created.normalizedEmail, created);
            }
            if (created.normalizedPhone && !phoneMap.has(created.normalizedPhone)) {
                phoneMap.set(created.normalizedPhone, created);
            }
            createdContacts.push(created);
        }

        if (dryRun) {
            return res.json({
                dryRun: true,
                validCount: parsed.valid.length,
                errors: parsed.errors,
                duplicates: duplicateEntries,
                newCount: parsed.valid.length - duplicateEntries.length,
            });
        }

        return res.status(200).json({
            importedCount: createdContacts.length,
            mergedCount: mergedContacts.length,
            skippedCount,
            errors: parsed.errors,
            contacts: [...createdContacts, ...mergedContacts],
        });
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

// POST /api/contacts/merge - Merge an incoming payload or another contact into targetId
router.post('/merge', async (req, res) => {
    try {
        const { targetId, sourceId, incoming } = req.body || {};
        if (!targetId || !mongoose.Types.ObjectId.isValid(targetId)) {
            return res.status(400).json({ message: 'Valid targetId is required' });
        }

        const target = await Contact.findOne({ _id: targetId, user: req.user.id });
        if (!target) {
            return res.status(404).json({ message: 'Target contact not found' });
        }

        if (sourceId) {
            if (!mongoose.Types.ObjectId.isValid(sourceId) || sourceId === targetId) {
                return res.status(400).json({ message: 'Valid distinct sourceId is required' });
            }
            const source = await Contact.findOne({ _id: sourceId, user: req.user.id });
            if (!source) {
                return res.status(404).json({ message: 'Source contact not found' });
            }
            const merged = await mergeIntoContact(target, {
                name: source.name,
                email: source.email,
                phone: source.phone,
                message: source.message,
            });
            await source.deleteOne();
            return res.json(merged);
        }

        if (incoming && typeof incoming === 'object') {
            const check = validateContactInput({
                name: incoming.name || target.name,
                email: incoming.email ?? target.email,
                phone: incoming.phone ?? target.phone,
            });
            if (!check.valid) {
                return res.status(400).json({ message: check.error });
            }
            const merged = await mergeIntoContact(target, incoming);
            return res.json(merged);
        }

        return res.status(400).json({ message: 'Provide either sourceId or incoming contact data to merge' });
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

// GET /api/contacts/:id - Get a single contact owned by user
router.get('/:id', async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid contact ID' });
    }
    try {
        const contact = await Contact.findOne({ _id: req.params.id, user: req.user.id });
        if (!contact) {
            return res.status(404).json({ message: 'Contact not found' });
        }
        return res.json(contact);
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

// POST /api/contacts - Create a new contact with duplicate detection
router.post('/', async (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const force = Boolean(req.body?.force);

    const check = validateContactInput({ name, email, phone });
    if (!check.valid) {
        return res.status(400).json({ message: check.error });
    }

    try {
        if (!force) {
            const duplicates = await findDuplicateContacts({
                userId: req.user.id,
                email,
                phone,
            });
            if (duplicates.length > 0) {
                return res.status(409).json({
                    message: 'Duplicate contact detected with matching phone or email',
                    code: 'DUPLICATE_CONTACT',
                    duplicates,
                });
            }
        }

        const newContact = await Contact.create({
            user: req.user.id,
            name,
            email,
            phone,
            message,
        });
        return res.status(201).json(newContact);
    } catch (err) {
        return res.status(400).json({ message: err.message });
    }
});

// Shared update handler for PUT & PATCH /api/contacts/:id
async function handleUpdateContact(req, res) {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid contact ID' });
    }

    try {
        const contact = await Contact.findOne({ _id: req.params.id, user: req.user.id });
        if (!contact) {
            return res.status(404).json({ message: 'Contact not found' });
        }

        const nextName = req.body?.name !== undefined ? String(req.body.name).trim() : contact.name;
        const nextEmail = req.body?.email !== undefined ? String(req.body.email).trim() : contact.email;
        const nextPhone = req.body?.phone !== undefined ? String(req.body.phone).trim() : contact.phone;
        const nextMessage = req.body?.message !== undefined ? String(req.body.message).trim() : contact.message;
        const force = Boolean(req.body?.force);

        const check = validateContactInput({
            name: nextName,
            email: nextEmail,
            phone: nextPhone,
        });
        if (!check.valid) {
            return res.status(400).json({ message: check.error });
        }

        if (!force) {
            const duplicates = await findDuplicateContacts({
                userId: req.user.id,
                email: nextEmail,
                phone: nextPhone,
                excludeId: contact._id,
            });
            if (duplicates.length > 0) {
                return res.status(409).json({
                    message: 'Another contact already uses this phone or email',
                    code: 'DUPLICATE_CONTACT',
                    duplicates,
                });
            }
        }

        contact.name = nextName;
        contact.email = nextEmail;
        contact.phone = nextPhone;
        contact.message = nextMessage;

        const updated = await contact.save();
        return res.json(updated);
    } catch (err) {
        return res.status(400).json({ message: err.message });
    }
}

router.put('/:id', handleUpdateContact);
router.patch('/:id', handleUpdateContact);

// DELETE /api/contacts/:id - Delete a contact owned by user
router.delete('/:id', async (req, res) => {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid contact ID' });
    }

    try {
        const contact = await Contact.findOne({ _id: req.params.id, user: req.user.id });
        if (!contact) {
            return res.status(404).json({ message: 'Contact not found' });
        }
        await contact.deleteOne();
        return res.json({ message: 'Contact deleted' });
    } catch (err) {
        return res.status(500).json({ message: err.message });
    }
});

module.exports = router;
