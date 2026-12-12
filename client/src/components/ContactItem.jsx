import React from 'react';
import { FaTrash, FaPen } from 'react-icons/fa';
import { motion as Motion } from 'framer-motion';

const ContactItem = ({ contact, onEdit, onDelete }) => {
    const getAvatarColor = (name) => {
        const colors = ['bg-blue-500', 'bg-indigo-500', 'bg-purple-500', 'bg-pink-500', 'bg-teal-500'];
        const index = (name || '').length % colors.length;
        return colors[index];
    };

    const initials = (contact.name || '?')
        .trim()
        .split(/\s+/)
        .map((n) => n[0])
        .join('')
        .substring(0, 2)
        .toUpperCase();

    return (
        <Motion.div
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            whileHover={{ scale: 1.01 }}
            onClick={() => onEdit && onEdit(contact)}
            className="flex items-center justify-between p-4 mb-2 hover:bg-slate-50 rounded-2xl transition-colors group cursor-pointer"
        >
            <div className="flex items-center gap-4 min-w-0">
                <div
                    className={`w-12 h-12 shrink-0 ${getAvatarColor(contact.name)} rounded-full flex items-center justify-center text-white font-bold text-lg shadow-sm border-2 border-white`}
                >
                    {initials}
                </div>

                <div className="min-w-0">
                    <h3 className="font-bold text-slate-800 text-base leading-tight truncate">{contact.name}</h3>
                    <p className="text-slate-400 text-sm font-medium mt-0.5 truncate">
                        {[contact.phone, contact.email].filter(Boolean).join(' • ')}
                    </p>
                </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
                <button
                    type="button"
                    aria-label={`Edit ${contact.name}`}
                    onClick={(e) => {
                        e.stopPropagation();
                        onEdit && onEdit(contact);
                    }}
                    className="opacity-70 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-blue-500 p-2 transition-all"
                >
                    <FaPen className="text-sm" />
                </button>
                <button
                    type="button"
                    aria-label={`Delete ${contact.name}`}
                    onClick={(e) => {
                        e.stopPropagation();
                        onDelete(contact._id);
                    }}
                    className="opacity-70 sm:opacity-0 group-hover:opacity-100 focus:opacity-100 text-slate-400 hover:text-red-500 p-2 transition-all"
                >
                    <FaTrash className="text-sm" />
                </button>
            </div>
        </Motion.div>
    );
};

export default ContactItem;
