const mongoose = require('mongoose');
const { normalizeEmail, normalizePhone } = require('../utils/normalize');

const contactSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true,
            index: true,
        },
        name: {
            type: String,
            required: true,
            trim: true,
        },
        email: {
            type: String,
            trim: true,
            default: '',
        },
        phone: {
            type: String,
            trim: true,
            default: '',
        },
        message: {
            type: String,
            trim: true,
            default: '',
        },
        normalizedEmail: {
            type: String,
            default: '',
            index: true,
        },
        normalizedPhone: {
            type: String,
            default: '',
            index: true,
        },
    },
    { timestamps: true }
);

contactSchema.pre('validate', function syncNormalizedFields() {
    this.normalizedEmail = normalizeEmail(this.email);
    this.normalizedPhone = normalizePhone(this.phone);
});

module.exports = mongoose.model('Contact', contactSchema);
