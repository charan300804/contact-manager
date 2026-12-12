import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { FaTimes, FaCompressArrowsAlt, FaCheckCircle } from 'react-icons/fa';
import { fetchDuplicateGroups, mergeContacts } from '../api';

const DuplicatesModal = ({ isOpen, onClose, onMerged }) => {
    const [groups, setGroups] = useState([]);
    const [loading, setLoading] = useState(false);
    const [mergingIdx, setMergingIdx] = useState(null);

    const loadGroups = async () => {
        setLoading(true);
        try {
            const { data } = await fetchDuplicateGroups();
            setGroups(data.groups || []);
        } catch {
            toast.error('Failed to scan for duplicates');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        if (isOpen) {
            loadGroups();
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const handleMergeGroup = async (group, idx) => {
        if (group.length < 2) return;
        setMergingIdx(idx);
        try {
            const [primary, ...rest] = group;
            for (const dup of rest) {
                await mergeContacts({ targetId: primary._id, sourceId: dup._id });
            }
            toast.success(`Merged ${group.length} duplicate contacts`);
            onMerged();
            await loadGroups();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to merge group');
        } finally {
            setMergingIdx(null);
        }
    };

    return (
        <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/35 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="duplicates-scanner-title"
            onClick={onClose}
        >
            <div
                className="w-full max-w-xl bg-white rounded-[2rem] shadow-xl p-6 sm:p-8 max-h-[85vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between mb-5">
                    <h3 id="duplicates-scanner-title" className="text-xl font-bold text-slate-800">
                        Duplicate Contacts
                    </h3>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close duplicates modal"
                        className="p-2 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                    >
                        <FaTimes />
                    </button>
                </div>

                {loading ? (
                    <p className="text-slate-400 text-sm py-8 text-center">Scanning address book...</p>
                ) : groups.length === 0 ? (
                    <div className="text-center py-8 space-y-2">
                        <FaCheckCircle className="text-emerald-500 text-3xl mx-auto" />
                        <p className="font-semibold text-slate-700">No duplicate contacts found</p>
                        <p className="text-xs text-slate-400">
                            All contacts have unique normalized phone numbers and emails.
                        </p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {groups.map((group, idx) => (
                            <div key={group[0]._id} className="bg-slate-50 rounded-2xl p-4 border border-slate-200">
                                <div className="flex items-center justify-between mb-3">
                                    <span className="text-xs font-bold uppercase text-amber-600">
                                        {group.length} matching contacts
                                    </span>
                                    <button
                                        type="button"
                                        disabled={mergingIdx === idx}
                                        onClick={() => handleMergeGroup(group, idx)}
                                        className="bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5"
                                    >
                                        <FaCompressArrowsAlt />
                                        {mergingIdx === idx ? 'Merging...' : 'Merge Group'}
                                    </button>
                                </div>
                                <div className="space-y-2">
                                    {group.map((c) => (
                                        <div key={c._id} className="bg-white rounded-xl px-3 py-2 text-sm flex justify-between gap-2">
                                            <span className="font-semibold text-slate-800">{c.name}</span>
                                            <span className="text-slate-500 text-xs">
                                                {[c.phone, c.email].filter(Boolean).join(' • ')}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default DuplicatesModal;
