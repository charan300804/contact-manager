/**
 * Trigger a browser file download for a Blob or string payload.
 * @param {Blob|string} data
 * @param {string} filename
 * @param {string} mimeType
 */
export function triggerFileDownload(data, filename, mimeType = 'text/plain;charset=utf-8') {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mimeType });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
}

/**
 * Infer import format ('csv' or 'vcf') from filename or text content.
 * @param {string} filename
 * @param {string} content
 * @returns {'csv' | 'vcf'}
 */
export function detectImportFormat(filename = '', content = '') {
    const lowerName = filename.toLowerCase();
    if (lowerName.endsWith('.vcf') || lowerName.endsWith('.vcard')) {
        return 'vcf';
    }
    if (lowerName.endsWith('.csv')) {
        return 'csv';
    }
    if (/BEGIN:VCARD/i.test(content)) {
        return 'vcf';
    }
    return 'csv';
}

/**
 * Normalize a phone string to digits only for client-side display comparisons.
 * @param {string} phone
 * @returns {string}
 */
export function normalizePhone(phone) {
    return typeof phone === 'string' ? phone.replace(/\D/g, '') : '';
}

/**
 * Normalize an email string for client-side display comparisons.
 * @param {string} email
 * @returns {string}
 */
export function normalizeEmail(email) {
    return typeof email === 'string' ? email.trim().toLowerCase() : '';
}
