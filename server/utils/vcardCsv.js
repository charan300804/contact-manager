const { validateContactInput } = require('./normalize');

/**
 * Escape a single field for RFC 4180 CSV output.
 * @param {string} value
 * @returns {string}
 */
function escapeCsvField(value) {
    const str = value == null ? '' : String(value);
    if (/[",\r\n]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

/**
 * Serialize contacts to an RFC 4180 CSV string.
 * @param {Array<{ name?: string, email?: string, phone?: string, message?: string }>} contacts
 * @returns {string}
 */
function contactsToCsv(contacts) {
    const header = ['Name', 'Email', 'Phone', 'Notes'].join(',');
    const rows = (contacts || []).map((c) =>
        [
            escapeCsvField(c.name || ''),
            escapeCsvField(c.email || ''),
            escapeCsvField(c.phone || ''),
            escapeCsvField(c.message || ''),
        ].join(',')
    );
    return [header, ...rows].join('\r\n');
}

/**
 * Parse raw CSV text into a 2D array of rows/cells following RFC 4180.
 * Handles UTF-8 BOM, quoted values, escaped quotes, and embedded newlines.
 * @param {string} text
 * @returns {string[][]}
 */
function parseCsvRows(text) {
    const clean = (text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < clean.length; i++) {
        const ch = clean[i];
        const next = clean[i + 1];

        if (inQuotes) {
            if (ch === '"' && next === '"') {
                field += '"';
                i++;
            } else if (ch === '"') {
                inQuotes = false;
            } else {
                field += ch;
            }
        } else if (ch === '"') {
            inQuotes = true;
        } else if (ch === ',') {
            row.push(field);
            field = '';
        } else if (ch === '\r' && next === '\n') {
            row.push(field);
            rows.push(row);
            row = [];
            field = '';
            i++;
        } else if (ch === '\n' || ch === '\r') {
            row.push(field);
            rows.push(row);
            row = [];
            field = '';
        } else {
            field += ch;
        }
    }

    if (field.length > 0 || row.length > 0) {
        row.push(field);
        rows.push(row);
    }

    return rows.filter((r) => r.some((cell) => cell.trim() !== ''));
}

/**
 * Parse and validate contacts from CSV text.
 * @param {string} csvText
 * @returns {{ valid: Array<{ name: string, email: string, phone: string, message: string }>, errors: Array<{ row: number, reason: string }> }}
 */
function parseCsvContacts(csvText) {
    if (!csvText || typeof csvText !== 'string' || !csvText.trim()) {
        return { valid: [], errors: [{ row: 0, reason: 'CSV content is empty' }] };
    }

    const rows = parseCsvRows(csvText);
    if (rows.length < 2) {
        return { valid: [], errors: [{ row: 1, reason: 'CSV must include a header row and at least one contact row' }] };
    }

    const headers = rows[0].map((h) => h.trim().toLowerCase().replace(/[\s_-]+/g, ''));
    const idx = {
        name: headers.findIndex((h) => ['name', 'fullname', 'fn', 'contactname'].includes(h)),
        firstName: headers.findIndex((h) => ['firstname', 'givenname', 'first'].includes(h)),
        lastName: headers.findIndex((h) => ['lastname', 'familyname', 'surname', 'last'].includes(h)),
        email: headers.findIndex((h) => ['email', 'emailaddress', 'mail'].includes(h)),
        phone: headers.findIndex((h) => ['phone', 'phonenumber', 'mobile', 'tel', 'telephone', 'cell'].includes(h)),
        message: headers.findIndex((h) => ['message', 'notes', 'note', 'description', 'comment'].includes(h)),
    };

    if (idx.name === -1 && idx.firstName === -1 && idx.lastName === -1) {
        return {
            valid: [],
            errors: [{ row: 1, reason: 'Missing Name column (expected Name or First Name / Last Name)' }],
        };
    }

    const valid = [];
    const errors = [];

    for (let r = 1; r < rows.length; r++) {
        const cells = rows[r];
        let name = '';
        if (idx.name !== -1) {
            name = (cells[idx.name] || '').trim();
        }
        if (!name && (idx.firstName !== -1 || idx.lastName !== -1)) {
            const first = idx.firstName !== -1 ? (cells[idx.firstName] || '').trim() : '';
            const last = idx.lastName !== -1 ? (cells[idx.lastName] || '').trim() : '';
            name = `${first} ${last}`.trim();
        }

        const email = idx.email !== -1 ? (cells[idx.email] || '').trim() : '';
        const phone = idx.phone !== -1 ? (cells[idx.phone] || '').trim() : '';
        const message = idx.message !== -1 ? (cells[idx.message] || '').trim() : '';

        const contact = { name, email, phone, message };
        const check = validateContactInput(contact);
        if (!check.valid) {
            errors.push({ row: r + 1, reason: check.error });
        } else {
            valid.push(contact);
        }
    }

    return { valid, errors };
}

/**
 * Escape text according to vCard 3.0 rules.
 * @param {string} value
 * @returns {string}
 */
function escapeVcfValue(value) {
    return (value || '')
        .replace(/\\/g, '\\\\')
        .replace(/\r?\n/g, '\\n')
        .replace(/;/g, '\\;')
        .replace(/,/g, '\\,');
}

/**
 * Unescape vCard 3.0 property value.
 * @param {string} value
 * @returns {string}
 */
function unescapeVcfValue(value) {
    return (value || '')
        .replace(/\\n/gi, '\n')
        .replace(/\\,/g, ',')
        .replace(/\\;/g, ';')
        .replace(/\\\\/g, '\\');
}

/**
 * Serialize contacts into a vCard 3.0 (.vcf) string.
 * @param {Array<{ name?: string, email?: string, phone?: string, message?: string }>} contacts
 * @returns {string}
 */
function contactsToVcf(contacts) {
    return (contacts || [])
        .map((c) => {
            const name = (c.name || '').trim();
            const parts = name.split(/\s+/);
            const first = parts[0] || '';
            const last = parts.length > 1 ? parts.slice(1).join(' ') : '';

            const lines = [
                'BEGIN:VCARD',
                'VERSION:3.0',
                `FN:${escapeVcfValue(name)}`,
                `N:${escapeVcfValue(last)};${escapeVcfValue(first)};;;`,
            ];
            if (c.phone && c.phone.trim()) {
                lines.push(`TEL;TYPE=CELL:${c.phone.trim()}`);
            }
            if (c.email && c.email.trim()) {
                lines.push(`EMAIL;TYPE=INTERNET:${c.email.trim()}`);
            }
            if (c.message && c.message.trim()) {
                lines.push(`NOTE:${escapeVcfValue(c.message.trim())}`);
            }
            lines.push('END:VCARD');
            return lines.join('\r\n');
        })
        .join('\r\n');
}

/**
 * Parse and validate contacts from vCard (.vcf) content.
 * Supports folded lines and vCard 2.1/3.0/4.0 property parameters.
 * @param {string} vcfText
 * @returns {{ valid: Array<{ name: string, email: string, phone: string, message: string }>, errors: Array<{ index: number, reason: string }> }}
 */
function parseVcfContacts(vcfText) {
    if (!vcfText || typeof vcfText !== 'string' || !vcfText.trim()) {
        return { valid: [], errors: [{ index: 0, reason: 'vCard content is empty' }] };
    }

    // Unfold RFC 2426 / 6350 folded lines (newline followed by space or tab)
    const unfolded = vcfText.replace(/^\uFEFF/, '').replace(/\r?\n[ \t]/g, '');
    const lines = unfolded.split(/\r?\n/);

    const cards = [];
    let current = null;

    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;

        if (/^BEGIN:VCARD$/i.test(line)) {
            current = { fn: '', n: '', email: '', phone: '', message: '' };
            continue;
        }
        if (/^END:VCARD$/i.test(line)) {
            if (current) {
                cards.push(current);
                current = null;
            }
            continue;
        }
        if (!current) continue;

        const colonIdx = line.indexOf(':');
        if (colonIdx === -1) continue;

        const propPart = line.slice(0, colonIdx);
        const value = line.slice(colonIdx + 1).trim();
        const propName = propPart.split(';')[0].toUpperCase();

        if (propName === 'FN' && !current.fn) {
            current.fn = unescapeVcfValue(value).trim();
        } else if (propName === 'N' && !current.n) {
            const segments = value.split(';').map((s) => unescapeVcfValue(s).trim());
            const family = segments[0] || '';
            const given = segments[1] || '';
            current.n = `${given} ${family}`.trim();
        } else if (propName === 'TEL' && !current.phone) {
            current.phone = value.replace(/^tel:/i, '').trim();
        } else if (propName === 'EMAIL' && !current.email) {
            current.email = value.trim();
        } else if (propName === 'NOTE' && !current.message) {
            current.message = unescapeVcfValue(value).trim();
        }
    }

    if (cards.length === 0) {
        return { valid: [], errors: [{ index: 0, reason: 'No valid VCARD blocks found' }] };
    }

    const valid = [];
    const errors = [];

    cards.forEach((card, idx) => {
        const contact = {
            name: card.fn || card.n || '',
            email: card.email || '',
            phone: card.phone || '',
            message: card.message || '',
        };
        const check = validateContactInput(contact);
        if (!check.valid) {
            errors.push({ index: idx + 1, reason: check.error });
        } else {
            valid.push(contact);
        }
    });

    return { valid, errors };
}

module.exports = {
    contactsToCsv,
    parseCsvContacts,
    contactsToVcf,
    parseVcfContacts,
};
