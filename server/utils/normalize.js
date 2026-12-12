/**
 * Normalization and validation helpers for contact fields.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Normalize an email address for duplicate detection and storage.
 * @param {string} email
 * @returns {string}
 */
function normalizeEmail(email) {
    if (!email || typeof email !== 'string') return '';
    return email.trim().toLowerCase();
}

/**
 * Normalize a phone number by stripping all non-digit characters.
 * @param {string} phone
 * @returns {string}
 */
function normalizePhone(phone) {
    if (!phone || typeof phone !== 'string') return '';
    return phone.replace(/\D/g, '');
}

/**
 * Check whether an email string is syntactically valid.
 * @param {string} email
 * @returns {boolean}
 */
function isValidEmail(email) {
    if (!email || typeof email !== 'string') return false;
    return EMAIL_REGEX.test(email.trim());
}

/**
 * Validate contact fields for create/update/import.
 * Requires a non-empty name, at least one of email or phone, and valid email if provided.
 * @param {{ name?: string, email?: string, phone?: string }} contact
 * @returns {{ valid: boolean, error?: string }}
 */
function validateContactInput(contact) {
    const name = typeof contact?.name === 'string' ? contact.name.trim() : '';
    const email = typeof contact?.email === 'string' ? contact.email.trim() : '';
    const phone = typeof contact?.phone === 'string' ? contact.phone.trim() : '';

    if (!name) {
        return { valid: false, error: 'Contact name is required' };
    }
    if (!email && !phone) {
        return { valid: false, error: 'Please provide at least a phone number or an email address' };
    }
    if (email && !isValidEmail(email)) {
        return { valid: false, error: `Invalid email address: ${email}` };
    }
    return { valid: true };
}

module.exports = {
    normalizeEmail,
    normalizePhone,
    isValidEmail,
    validateContactInput,
};
