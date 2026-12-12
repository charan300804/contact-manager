import React, { useEffect, useState } from 'react';
import { fetchContacts, deleteContact, exportContacts } from '../api';
import ContactItem from './ContactItem';
import EditContactModal from './EditContactModal';
import ImportModal from './ImportModal';
import DuplicatesModal from './DuplicatesModal';
import { triggerFileDownload } from '../utils/contactHelpers';
import { FaSearch, FaSpinner, FaFileImport, FaFileCsv, FaAddressCard, FaClone } from 'react-icons/fa';
import { motion as Motion } from 'framer-motion';
import toast from 'react-hot-toast';

const ContactList = ({ refreshTrigger, setTotalCount, onContactsChanged }) => {
    const [contacts, setContacts] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const [editingContact, setEditingContact] = useState(null);
    const [showImportModal, setShowImportModal] = useState(false);
    const [showDuplicatesModal, setShowDuplicatesModal] = useState(false);

    useEffect(() => {
        const loadContacts = async () => {
            try {
                setLoading(true);
                const { data } = await fetchContacts();
                const sorted = [...data].sort((a, b) => a.name.localeCompare(b.name));
                setContacts(sorted);
                if (setTotalCount) setTotalCount(data.length);
            } catch {
                toast.error('Failed to load contacts');
            } finally {
                setLoading(false);
            }
        };
        loadContacts();
    }, [refreshTrigger, setTotalCount]);

    const handleDelete = async (id) => {
        if (!window.confirm('Delete this contact?')) return;
        try {
            await deleteContact(id);
            const updated = contacts.filter((c) => c._id !== id);
            setContacts(updated);
            if (setTotalCount) setTotalCount(updated.length);
            toast.success('Contact deleted');
        } catch {
            toast.error('Failed to delete contact');
        }
    };

    const handleExport = async (format) => {
        try {
            const response = await exportContacts(format);
            const ext = format === 'vcf' ? 'vcf' : 'csv';
            const mime = format === 'vcf' ? 'text/vcard;charset=utf-8' : 'text/csv;charset=utf-8';
            triggerFileDownload(response.data, `contacts.${ext}`, mime);
            toast.success(`Exported contacts.${ext}`);
        } catch {
            toast.error(`Failed to export ${format.toUpperCase()}`);
        }
    };

    const filteredContacts = contacts.filter((contact) => {
        const query = searchTerm.toLowerCase();
        return (
            (contact.name || '').toLowerCase().includes(query) ||
            (contact.phone || '').toLowerCase().includes(query) ||
            (contact.email || '').toLowerCase().includes(query)
        );
    });

    const groupedContacts = filteredContacts.reduce((acc, contact) => {
        const firstChar = (contact.name?.trim()[0] || '#').toUpperCase();
        const groupKey = /[A-Z]/.test(firstChar) ? firstChar : '#';
        if (!acc[groupKey]) acc[groupKey] = [];
        acc[groupKey].push(contact);
        return acc;
    }, {});

    const sortedKeys = Object.keys(groupedContacts).sort();

    return (
        <div className="h-full flex flex-col">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
                <h2 className="text-2xl font-bold text-slate-800">My Contacts</h2>

                <div className="relative w-full sm:w-64">
                    <FaSearch className="absolute left-4 top-3.5 text-slate-400 text-sm" />
                    <input
                        type="text"
                        placeholder="Search name, phone, email..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full bg-slate-50 border-none rounded-full pl-10 pr-4 py-2.5 text-sm text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-blue-100 transition-all"
                    />
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 mb-6">
                <button
                    type="button"
                    onClick={() => setShowImportModal(true)}
                    className="bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-colors"
                >
                    <FaFileImport className="text-blue-500" /> Import
                </button>
                <button
                    type="button"
                    onClick={() => handleExport('csv')}
                    className="bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-colors"
                >
                    <FaFileCsv className="text-emerald-600" /> Export CSV
                </button>
                <button
                    type="button"
                    onClick={() => handleExport('vcf')}
                    className="bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-colors"
                >
                    <FaAddressCard className="text-indigo-500" /> Export vCard
                </button>
                <button
                    type="button"
                    onClick={() => setShowDuplicatesModal(true)}
                    className="bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold px-3.5 py-2 rounded-xl flex items-center gap-1.5 transition-colors"
                >
                    <FaClone className="text-amber-500" /> Find Duplicates
                </button>
            </div>

            {loading ? (
                <div className="flex justify-center items-center py-20">
                    <FaSpinner className="animate-spin text-blue-500 text-2xl" />
                </div>
            ) : (
                <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                    {filteredContacts.length === 0 ? (
                        <div className="text-center py-20">
                            <p className="text-slate-400">No contacts found</p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {sortedKeys.map((letter) => (
                                <Motion.div
                                    key={letter}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    className="relative"
                                >
                                    <h3 className="text-blue-500 font-bold mb-2 ml-4 text-sm">{letter}</h3>
                                    {groupedContacts[letter].map((contact) => (
                                        <ContactItem
                                            key={contact._id}
                                            contact={contact}
                                            onEdit={setEditingContact}
                                            onDelete={handleDelete}
                                        />
                                    ))}
                                </Motion.div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            <EditContactModal
                contact={editingContact}
                onClose={() => setEditingContact(null)}
                onSaved={() => onContactsChanged && onContactsChanged()}
            />

            <ImportModal
                isOpen={showImportModal}
                onClose={() => setShowImportModal(false)}
                onImported={() => onContactsChanged && onContactsChanged()}
            />

            <DuplicatesModal
                isOpen={showDuplicatesModal}
                onClose={() => setShowDuplicatesModal(false)}
                onMerged={() => onContactsChanged && onContactsChanged()}
            />
        </div>
    );
};

export default ContactList;
