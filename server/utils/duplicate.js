const Contact = require('../models/Contact');
const { normalizeEmail, normalizePhone } = require('./normalize');

/**
 * Find existing contacts for a user that match the given email or phone.
 * @param {{ userId: string, email?: string, phone?: string, excludeId?: string }} params
 * @returns {Promise<Array>}
 */
async function findDuplicateContacts({ userId, email, phone, excludeId }) {
    const normEmail = normalizeEmail(email);
    const normPhone = normalizePhone(phone);

    const orConditions = [];
    if (normEmail) {
        orConditions.push({ normalizedEmail: normEmail });
    }
    if (normPhone) {
        orConditions.push({ normalizedPhone: normPhone });
    }

    if (orConditions.length === 0) {
        return [];
    }

    const query = {
        user: userId,
        $or: orConditions,
    };
    if (excludeId) {
        query._id = { $ne: excludeId };
    }

    return Contact.find(query).sort({ createdAt: 1 });
}

/**
 * Merge incoming contact fields into an existing Mongoose Contact document.
 * Non-empty incoming fields update existing fields; distinct notes are combined.
 * @param {import('mongoose').Document} existingContact
 * @param {{ name?: string, email?: string, phone?: string, message?: string }} incoming
 * @returns {Promise<import('mongoose').Document>}
 */
async function mergeIntoContact(existingContact, incoming) {
    const nextName = typeof incoming?.name === 'string' ? incoming.name.trim() : '';
    const nextEmail = typeof incoming?.email === 'string' ? incoming.email.trim() : '';
    const nextPhone = typeof incoming?.phone === 'string' ? incoming.phone.trim() : '';
    const nextMessage = typeof incoming?.message === 'string' ? incoming.message.trim() : '';

    if (nextName) existingContact.name = nextName;
    if (nextEmail) existingContact.email = nextEmail;
    if (nextPhone) existingContact.phone = nextPhone;

    if (nextMessage) {
        const currentMsg = (existingContact.message || '').trim();
        if (!currentMsg) {
            existingContact.message = nextMessage;
        } else if (!currentMsg.includes(nextMessage)) {
            existingContact.message = `${currentMsg}\n${nextMessage}`;
        }
    }

    return existingContact.save();
}

/**
 * Group a list of contacts into clusters of duplicates sharing normalized email or phone.
 * @param {Array} contacts
 * @returns {Array<Array>}
 */
function groupExistingDuplicates(contacts) {
    const n = contacts.length;
    if (n < 2) return [];

    const parent = Array.from({ length: n }, (_, i) => i);
    const find = (i) => {
        while (parent[i] !== i) {
            parent[i] = parent[parent[i]];
            i = parent[i];
        }
        return i;
    };
    const union = (a, b) => {
        const ra = find(a);
        const rb = find(b);
        if (ra !== rb) parent[rb] = ra;
    };

    const byEmail = new Map();
    const byPhone = new Map();

    contacts.forEach((contact, idx) => {
        const email = contact.normalizedEmail || normalizeEmail(contact.email);
        const phone = contact.normalizedPhone || normalizePhone(contact.phone);

        if (email) {
            if (byEmail.has(email)) union(byEmail.get(email), idx);
            else byEmail.set(email, idx);
        }
        if (phone) {
            if (byPhone.has(phone)) union(byPhone.get(phone), idx);
            else byPhone.set(phone, idx);
        }
    });

    const groups = new Map();
    for (let i = 0; i < n; i++) {
        const root = find(i);
        if (!groups.has(root)) groups.set(root, []);
        groups.get(root).push(contacts[i]);
    }

    return Array.from(groups.values()).filter((g) => g.length > 1);
}

module.exports = {
    findDuplicateContacts,
    mergeIntoContact,
    groupExistingDuplicates,
};
