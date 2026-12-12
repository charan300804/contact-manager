import React, { useState } from 'react';
import { createContact, mergeContacts } from '../api';
import toast from 'react-hot-toast';
import { FaPlus } from 'react-icons/fa';
import DuplicateWarningModal from './DuplicateWarningModal';

const ContactForm = ({ onContactAdded }) => {
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        message: '',
    });
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [duplicates, setDuplicates] = useState([]);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const submitContact = async (force = false) => {
        if (!formData.name.trim()) {
            toast.error('Name is required');
            return;
        }
        if (!formData.phone.trim() && !formData.email.trim()) {
            toast.error('Phone or Email is required');
            return;
        }

        setIsSubmitting(true);
        try {
            await createContact({ ...formData, force });
            toast.success('Contact Added');
            setFormData({ name: '', email: '', phone: '', message: '' });
            setDuplicates([]);
            onContactAdded();
        } catch (error) {
            if (error.response?.status === 409 && error.response?.data?.code === 'DUPLICATE_CONTACT') {
                setDuplicates(error.response.data.duplicates || []);
            } else {
                toast.error(error.response?.data?.message || 'Failed to add contact');
            }
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        submitContact(false);
    };

    const handleMerge = async (targetId) => {
        setIsSubmitting(true);
        try {
            await mergeContacts({ targetId, incoming: formData });
            toast.success('Merged with existing contact');
            setFormData({ name: '', email: '', phone: '', message: '' });
            setDuplicates([]);
            onContactAdded();
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to merge contact');
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <>
            <div className="bg-white rounded-[2rem] p-6 shadow-sm">
                <form onSubmit={handleSubmit} className="space-y-4">
                    <input
                        type="text"
                        name="name"
                        value={formData.name}
                        onChange={handleChange}
                        placeholder="Name"
                        aria-label="Name"
                        className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-blue-100 transition-all font-medium"
                    />
                    <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleChange}
                        placeholder="Email"
                        aria-label="Email"
                        className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-blue-100 transition-all font-medium"
                    />
                    <input
                        type="tel"
                        name="phone"
                        value={formData.phone}
                        onChange={handleChange}
                        placeholder="Phone"
                        aria-label="Phone"
                        className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-blue-100 transition-all font-medium"
                    />
                    <textarea
                        name="message"
                        rows={2}
                        value={formData.message}
                        onChange={handleChange}
                        placeholder="Notes (optional)"
                        aria-label="Notes"
                        className="w-full bg-slate-50 border-none rounded-xl px-4 py-3 text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-blue-100 transition-all font-medium resize-none"
                    />

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2 mt-2"
                    >
                        {isSubmitting ? 'Saving...' : <><FaPlus className="text-sm" /> Add New</>}
                    </button>
                </form>
            </div>

            <DuplicateWarningModal
                isOpen={duplicates.length > 0}
                incoming={formData}
                duplicates={duplicates}
                busy={isSubmitting}
                onMerge={handleMerge}
                onForceSave={() => submitContact(true)}
                onCancel={() => setDuplicates([])}
            />
        </>
    );
};

export default ContactForm;
