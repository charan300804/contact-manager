import React from 'react';
import { FaExclamationTriangle, FaCompressArrowsAlt, FaCheck, FaTimes } from 'react-icons/fa';

const DuplicateWarningModal = ({
    isOpen,
    incoming,
    duplicates = [],
    busy = false,
    onMerge,
    onForceSave,
    onCancel,
}) => {
    if (!isOpen || duplicates.length === 0) return null;

    const primaryDuplicate = duplicates[0];

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="duplicate-warning-title"
        >
            <div className="w-full max-w-lg bg-white rounded-[2rem] shadow-xl p-6 sm:p-7">
                <div className="flex items-start gap-3 mb-4">
                    <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                        <FaExclamationTriangle />
                    </div>
                    <div>
                        <h3 id="duplicate-warning-title" className="text-lg font-bold text-slate-800">
                            Possible Duplicate Contact
                        </h3>
                        <p className="text-sm text-slate-500 mt-0.5">
                            A contact with the same normalized phone number or email already exists in your address book.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 my-4 text-sm">
                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100">
                        <p className="text-xs font-bold uppercase text-slate-400 mb-2">Existing Contact</p>
                        <p className="font-bold text-slate-800">{primaryDuplicate.name}</p>
                        {primaryDuplicate.phone && <p className="text-slate-600 mt-1">{primaryDuplicate.phone}</p>}
                        {primaryDuplicate.email && <p className="text-slate-500 truncate">{primaryDuplicate.email}</p>}
                        {primaryDuplicate.message && (
                            <p className="text-xs text-slate-400 mt-2 line-clamp-2">{primaryDuplicate.message}</p>
                        )}
                    </div>

                    <div className="bg-blue-50/60 rounded-2xl p-4 border border-blue-100">
                        <p className="text-xs font-bold uppercase text-blue-500 mb-2">New Details</p>
                        <p className="font-bold text-slate-800">{incoming?.name}</p>
                        {incoming?.phone && <p className="text-slate-600 mt-1">{incoming.phone}</p>}
                        {incoming?.email && <p className="text-slate-500 truncate">{incoming.email}</p>}
                        {incoming?.message && (
                            <p className="text-xs text-slate-500 mt-2 line-clamp-2">{incoming.message}</p>
                        )}
                    </div>
                </div>

                {duplicates.length > 1 && (
                    <p className="text-xs text-amber-600 font-medium mb-3">
                        +{duplicates.length - 1} additional matching contact(s) found.
                    </p>
                )}

                <div className="flex flex-col sm:flex-row gap-2.5 mt-5">
                    <button
                        type="button"
                        disabled={busy}
                        onClick={() => onMerge(primaryDuplicate._id)}
                        className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all text-sm"
                    >
                        <FaCompressArrowsAlt /> Merge with Existing
                    </button>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={onForceSave}
                        className="flex-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-700 font-semibold py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition-all text-sm"
                    >
                        <FaCheck /> Save Anyway
                    </button>
                    <button
                        type="button"
                        disabled={busy}
                        onClick={onCancel}
                        className="bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 font-semibold py-2.5 px-4 rounded-xl flex items-center justify-center gap-1.5 transition-all text-sm"
                    >
                        <FaTimes /> Cancel
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DuplicateWarningModal;
