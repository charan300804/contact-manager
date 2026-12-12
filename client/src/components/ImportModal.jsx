import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { FaTimes, FaUpload, FaFileImport } from 'react-icons/fa';
import { importContacts } from '../api';
import { detectImportFormat } from '../utils/contactHelpers';

const ImportModal = ({ isOpen, onClose, onImported }) => {
    const [format, setFormat] = useState('csv');
    const [content, setContent] = useState('');
    const [mode, setMode] = useState('skip');
    const [preview, setPreview] = useState(null);
    const [loading, setLoading] = useState(false);

    if (!isOpen) return null;

    const resetAndClose = () => {
        setContent('');
        setPreview(null);
        onClose();
    };

    const handleFileChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const text = await file.text();
        const detected = detectImportFormat(file.name, text);
        setFormat(detected);
        setContent(text);
        setPreview(null);
    };

    const handlePreview = async () => {
        if (!content.trim()) {
            toast.error('Select a file or paste CSV / vCard content first');
            return;
        }
        setLoading(true);
        try {
            const { data } = await importContacts({ format, content, dryRun: true });
            setPreview(data);
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to parse import content');
        } finally {
            setLoading(false);
        }
    };

    const handleImport = async () => {
        if (!content.trim()) {
            toast.error('Nothing to import');
            return;
        }
        setLoading(true);
        try {
            const { data } = await importContacts({ format, content, mode, dryRun: false });
            toast.success(
                `Imported ${data.importedCount}, merged ${data.mergedCount}, skipped ${data.skippedCount}`
            );
            onImported();
            resetAndClose();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Import failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/35 backdrop-blur-sm p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="import-contacts-title"
            onClick={resetAndClose}
        >
            <div
                className="w-full max-w-xl bg-white rounded-[2rem] shadow-xl p-6 sm:p-8 max-h-[90vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between mb-5">
                    <h3 id="import-contacts-title" className="text-xl font-bold text-slate-800 flex items-center gap-2">
                        <FaFileImport className="text-blue-500" /> Import Contacts
                    </h3>
                    <button
                        type="button"
                        onClick={resetAndClose}
                        aria-label="Close import modal"
                        className="p-2 rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                    >
                        <FaTimes />
                    </button>
                </div>

                <div className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                        <label className="cursor-pointer bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold text-sm px-4 py-2.5 rounded-xl flex items-center gap-2 transition-colors">
                            <FaUpload /> Choose .csv or .vcf File
                            <input
                                type="file"
                                accept=".csv,.vcf,.vcard,text/csv,text/vcard"
                                onChange={handleFileChange}
                                className="hidden"
                            />
                        </label>

                        <select
                            aria-label="Import format"
                            value={format}
                            onChange={(e) => {
                                setFormat(e.target.value);
                                setPreview(null);
                            }}
                            className="bg-slate-50 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 border border-slate-200"
                        >
                            <option value="csv">CSV Format</option>
                            <option value="vcf">vCard (.vcf)</option>
                        </select>

                        <select
                            aria-label="Duplicate handling mode"
                            value={mode}
                            onChange={(e) => setMode(e.target.value)}
                            className="bg-slate-50 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-700 border border-slate-200"
                        >
                            <option value="skip">Duplicates: Skip</option>
                            <option value="merge">Duplicates: Merge</option>
                            <option value="create">Duplicates: Import Anyway</option>
                        </select>
                    </div>

                    <div>
                        <label htmlFor="import-content" className="block text-xs font-semibold text-slate-500 uppercase mb-1.5">
                            File Contents / Paste Raw Data
                        </label>
                        <textarea
                            id="import-content"
                            rows={6}
                            value={content}
                            onChange={(e) => {
                                setContent(e.target.value);
                                setPreview(null);
                            }}
                            placeholder={
                                format === 'csv'
                                    ? 'Name,Email,Phone,Notes\nJane Doe,jane@example.com,555-0100,VIP'
                                    : 'BEGIN:VCARD\nVERSION:3.0\nFN:Jane Doe\nTEL:555-0100\nEMAIL:jane@example.com\nEND:VCARD'
                            }
                            className="w-full bg-slate-50 rounded-xl p-3 text-xs font-mono text-slate-700 border border-slate-200 focus:ring-2 focus:ring-blue-100"
                        />
                    </div>

                    {preview && (
                        <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 text-sm space-y-2">
                            <div className="flex flex-wrap gap-3 font-semibold">
                                <span className="text-emerald-600">{preview.newCount} new</span>
                                <span className="text-amber-600">{preview.duplicates.length} duplicate(s)</span>
                                <span className="text-red-600">{preview.errors.length} invalid row(s)</span>
                            </div>
                            {preview.errors.length > 0 && (
                                <ul className="text-xs text-red-600 list-disc pl-4 space-y-0.5 max-h-24 overflow-y-auto">
                                    {preview.errors.map((err, i) => (
                                        <li key={i}>
                                            {err.row ? `Row ${err.row}` : `Card ${err.index}`}: {err.reason}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}

                    <div className="flex gap-3 pt-2">
                        <button
                            type="button"
                            disabled={loading}
                            onClick={handlePreview}
                            className="flex-1 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-700 font-semibold py-2.5 rounded-xl transition-all text-sm"
                        >
                            Validate & Preview
                        </button>
                        <button
                            type="button"
                            disabled={loading}
                            onClick={handleImport}
                            className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-2.5 rounded-xl transition-all text-sm"
                        >
                            {loading ? 'Processing...' : 'Import Contacts'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ImportModal;
