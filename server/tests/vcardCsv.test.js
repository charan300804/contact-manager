const {
    contactsToCsv,
    parseCsvContacts,
    contactsToVcf,
    parseVcfContacts,
} = require('../utils/vcardCsv');
const { normalizeEmail, normalizePhone, validateContactInput } = require('../utils/normalize');

describe('Normalization & validation helpers', () => {
    test('normalizes emails and phone numbers consistently', () => {
        expect(normalizeEmail('  Alice.Smith@Example.COM ')).toBe('alice.smith@example.com');
        expect(normalizePhone('+1 (555) 234-5678')).toBe('15552345678');
        expect(normalizePhone('555.234.5678')).toBe('5552345678');
    });

    test('validates contact input rules', () => {
        expect(validateContactInput({ name: '', phone: '123' }).valid).toBe(false);
        expect(validateContactInput({ name: 'Bob', email: '', phone: '' }).valid).toBe(false);
        expect(validateContactInput({ name: 'Bob', email: 'not-an-email', phone: '123' }).valid).toBe(false);
        expect(validateContactInput({ name: 'Bob', email: 'bob@example.com', phone: '' }).valid).toBe(true);
        expect(validateContactInput({ name: 'Bob', email: '', phone: '555-0100' }).valid).toBe(true);
    });
});

describe('CSV export and import', () => {
    test('round-trips contacts with commas, quotes, and newlines', () => {
        const sample = [
            {
                name: 'Doe, Jane',
                email: 'jane@example.com',
                phone: '+1-555-0101',
                message: 'Met at "React Conf"\nFollow up next week',
            },
            {
                name: 'John Smith',
                email: 'john@example.com',
                phone: '555-0102',
                message: '',
            },
        ];

        const csv = contactsToCsv(sample);
        const parsed = parseCsvContacts(csv);

        expect(parsed.errors).toHaveLength(0);
        expect(parsed.valid).toHaveLength(2);
        expect(parsed.valid[0]).toEqual(sample[0]);
        expect(parsed.valid[1]).toEqual(sample[1]);
    });

    test('supports First Name / Last Name columns and reports invalid rows', () => {
        const csv = [
            'First Name,Last Name,Email,Phone,Notes',
            'Ada,Lovelace,ada@math.org,555-1111,Pioneer',
            'Bad Row,,invalid-email,,Missing phone and bad email',
            ',,test@example.com,555-2222,Missing name',
        ].join('\n');

        const parsed = parseCsvContacts(csv);
        expect(parsed.valid).toHaveLength(1);
        expect(parsed.valid[0].name).toBe('Ada Lovelace');
        expect(parsed.errors).toHaveLength(2);
        expect(parsed.errors[0].row).toBe(3);
        expect(parsed.errors[1].row).toBe(4);
    });
});

describe('vCard (.vcf) export and import', () => {
    test('round-trips contacts through vCard 3.0 format', () => {
        const sample = [
            {
                name: 'Grace Hopper',
                email: 'grace@navy.mil',
                phone: '+1-555-9000',
                message: 'Compiler pioneer; note, details\nLine 2',
            },
        ];

        const vcf = contactsToVcf(sample);
        expect(vcf).toContain('BEGIN:VCARD');
        expect(vcf).toContain('VERSION:3.0');
        expect(vcf).toContain('FN:Grace Hopper');
        expect(vcf).toContain('END:VCARD');

        const parsed = parseVcfContacts(vcf);
        expect(parsed.errors).toHaveLength(0);
        expect(parsed.valid).toHaveLength(1);
        expect(parsed.valid[0]).toEqual(sample[0]);
    });

    test('parses folded lines and N fallback without FN, and flags invalid cards', () => {
        const vcf = [
            'BEGIN:VCARD',
            'VERSION:3.0',
            'N:Turing;Alan;;;',
            'TEL;TYPE=HOME,VOICE:555-4242',
            'NOTE:Line one ',
            ' continued here',
            'END:VCARD',
            'BEGIN:VCARD',
            'VERSION:3.0',
            'FN:Invalid Email User',
            'EMAIL:bad-email',
            'END:VCARD',
        ].join('\r\n');

        const parsed = parseVcfContacts(vcf);
        expect(parsed.valid).toHaveLength(1);
        expect(parsed.valid[0].name).toBe('Alan Turing');
        expect(parsed.valid[0].phone).toBe('555-4242');
        expect(parsed.valid[0].message).toBe('Line one continued here');
        expect(parsed.errors).toHaveLength(1);
    });
});
