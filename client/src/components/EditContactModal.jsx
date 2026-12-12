import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FaTimes, FaSave } from 'react-icons/fa';
import { mergeContacts, updateContact } from '../api';
import DuplicateWarningModal from './DuplicateWarningModal';

const EditContactModal = ({ contact, onClose, onSaved }) => {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        message: '',
    });
    const [saving, setSaving] = useState(false);
    const [duplicates, setDuplicates] = useState([]);

    useEffect(() => {
        if (contact) {
            setFormData({
                name: contact.name || '',
                email: contact.email || '',
                phone: contact.phone || '',
                message: contact.message || '',
            });
            setDuplicates([]);
        }
    }, [contact]);

    if (!contact) return null;

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const submitUpdate = async (force = false) => {
        if (!formData.name.trim()) {
            toast.error('Name is required');
            return;
        }
        if (!formData.phone.trim() && !formData.email.trim()) {
            toast.error('Please provide a phone number or email');
            return;
        }

        setSaving(true);
        try {
            await updateContact(contact._id, { ...formData, force });
            toast.success('Contact updated');
            setDuplicates([]);
            onSaved();
            onClose();
        } catch (err) {
            if (err.response?.status === 409 && err.response?.data?.code === 'DUPLICATE_CONTACT') {
                setDuplicates(err.response.data.duplicates || []);
            } else {
                toast.error(err.response?.data?.message || 'Failed to update contact');
            }
        } finally {
            setSaving(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        submitUpdate(false);
    };

    const handleMergeIntoExisting = async (targetId) => {
        setSaving(true);
        try {
            await updateContact(contact._id, { ...formData, force: true });
            await mergeContacts({ targetId, sourceId: contact._id });
            toast.success('Contacts merged');
            setDuplicates([]);
            onSaved();
            onClose();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to merge contacts');
        } finally {
            setSaving(false);
        }
    };

    return (
        <>
            <div
                className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/35 backdrop-blur-sm p-4"
                role="dialog"
                aria-modal="true"
                aria-labelledby="edit-contact-title"
                onClick={onClose}
            >
                <div
                    className="w-full max-w-md bg-white rounded-[2rem] shadow-xl p-6 sm:p-8"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="flex items-center justify-between mb-6">
                        <h3 id="edit-contact-title" className="text-xl font-bold text-slate-800">
                            Edit Contact
                        </h3>
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Close edit modal"
                            className="p-2 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
                        >
                            <FaTimes />
                        </button>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div>
                            <label htmlFor="edit-name" className="block text-xs font-semibold text-slate-500 uppercase mb-1">
                                Name
                            </label>
                            <input
                                id="edit-name"
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={handleChange}
                                placeholder="Full Name"
                                className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-slate-700 focus:ring-2 focus:ring-blue-100 font-medium"
                            />
                        </div>

                        <div>
                            <label htmlFor="edit-email" className="block text-xs font-semibold text-slate-500 uppercase mb-1">
                                Email
                            </label>
                            <input
                                id="edit-email"
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="Email Address"
                                className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-slate-700 focus:ring-2 focus:ring-blue-100 font-medium"
                            />
                        </div>

                        <div>
                            <label htmlFor="edit-phone" className="block text-xs font-semibold text-slate-500 uppercase mb-1">
                                Phone
                            </label>
                            <input
                                id="edit-phone"
                                type="tel"
                                name="phone"
                                value={formData.phone}
                                onChange={handleChange}
                                placeholder="Phone Number"
                                className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-slate-700 focus:ring-2 focus:ring-blue-100 font-medium"
                            />
                        </div>

                        <div>
                            <label htmlFor="edit-message" className="block text-xs font-semibold text-slate-500 uppercase mb-1">
                                Notes
                            </label>
                            <textarea
                                id="edit-message"
                                name="message"
                                rows={3}
                                value={formData.message}
                                onChange={handleChange}
                                placeholder="Optional notes..."
                                className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-slate-700 focus:ring-2 focus:ring-blue-100 font-medium resize-none"
                            />
                        </div>

                        <div className="flex gap-3 pt-2">
                            <button
                                type="button"
                                onClick={onClose}
                                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold py-3 rounded-xl transition-all"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={saving}
                                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2"
                            >
                                <FaSave /> {saving ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            <DuplicateWarningModal
                isOpen={duplicates.length > 0}
                incoming={formData}
                duplicates={duplicates}
                busy={saving}
                onMerge={handleMergeIntoExisting}
                onForceSave={() => submitUpdate(true)}
                onCancel={() => setDuplicates([])}
            />
        </>
    );
};

export default EditContactModal;
