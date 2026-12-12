import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { FaAddressBook, FaLock, FaEnvelope, FaUser } from 'react-icons/fa';
import { loginUser, registerUser } from '../api';

const AuthForm = ({ onAuthSuccess }) => {
    const [mode, setMode] = useState('login');
    const [formData, setFormData] = useState({ name: '', email: '', password: '' });
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
        if (error) setError('');
    };

    const switchMode = (nextMode) => {
        setMode(nextMode);
        setError('');
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (mode === 'register' && !formData.name.trim()) {
            setError('Please enter your name');
            return;
        }
        if (!formData.email.trim() || !formData.password) {
            setError('Email and password are required');
            return;
        }
        if (mode === 'register' && formData.password.length < 6) {
            setError('Password must be at least 6 characters');
            return;
        }

        setSubmitting(true);
        try {
            const response =
                mode === 'register'
                    ? await registerUser({
                          name: formData.name.trim(),
                          email: formData.email.trim(),
                          password: formData.password,
                      })
                    : await loginUser({
                          email: formData.email.trim(),
                          password: formData.password,
                      });

            const { token, user } = response.data;
            localStorage.setItem('token', token);
            localStorage.setItem('user', JSON.stringify(user));
            toast.success(mode === 'register' ? `Welcome, ${user.name}!` : `Signed in as ${user.name}`);
            onAuthSuccess(user, token);
        } catch (err) {
            const msg = err.response?.data?.message || 'Authentication failed';
            setError(msg);
            toast.error(msg);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#F2F5F9] flex items-center justify-center p-4">
            <div className="w-full max-w-md bg-white rounded-[2.5rem] shadow-sm p-8">
                <div className="flex items-center gap-3 mb-6">
                    <div className="w-11 h-11 bg-blue-600 rounded-2xl flex items-center justify-center text-white text-xl shadow-sm">
                        <FaAddressBook />
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-slate-800">Contact Manager</h1>
                        <p className="text-sm text-slate-400">Private, synced address book</p>
                    </div>
                </div>

                <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-2xl mb-6" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={mode === 'login'}
                        onClick={() => switchMode('login')}
                        className={`py-2.5 rounded-xl text-sm font-semibold transition-all ${
                            mode === 'login' ? 'bg-white text-slate-800 shadow-sm' : 'text-slate-500 hover:text-slate-700'
                        }`}
                    >
                        Sign In
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={mode === 'register'}
                        onClick={() => switchMode('register')}
                        className={`py-2.5 rounded-xl text-sm font-semibold transition-all ${
                            mode === 'register'
                                ? 'bg-white text-slate-800 shadow-sm'
                                : 'text-slate-500 hover:text-slate-700'
                        }`}
                    >
                        Create Account
                    </button>
                </div>

                {error && (
                    <div
                        role="alert"
                        className="mb-4 rounded-xl bg-red-50 border border-red-100 text-red-600 text-sm px-4 py-3 font-medium"
                    >
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    {mode === 'register' && (
                        <div>
                            <label htmlFor="auth-name" className="block text-xs font-semibold text-slate-500 uppercase mb-1.5">
                                Full Name
                            </label>
                            <div className="relative">
                                <FaUser className="absolute left-4 top-3.5 text-slate-400 text-sm" />
                                <input
                                    id="auth-name"
                                    type="text"
                                    name="name"
                                    value={formData.name}
                                    onChange={handleChange}
                                    placeholder="Jane Doe"
                                    className="w-full bg-slate-50 border-none rounded-xl pl-10 pr-4 py-3 text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-blue-100 font-medium"
                                />
                            </div>
                        </div>
                    )}

                    <div>
                        <label htmlFor="auth-email" className="block text-xs font-semibold text-slate-500 uppercase mb-1.5">
                            Email Address
                        </label>
                        <div className="relative">
                            <FaEnvelope className="absolute left-4 top-3.5 text-slate-400 text-sm" />
                            <input
                                id="auth-email"
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="you@example.com"
                                className="w-full bg-slate-50 border-none rounded-xl pl-10 pr-4 py-3 text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-blue-100 font-medium"
                            />
                        </div>
                    </div>

                    <div>
                        <label htmlFor="auth-password" className="block text-xs font-semibold text-slate-500 uppercase mb-1.5">
                            Password
                        </label>
                        <div className="relative">
                            <FaLock className="absolute left-4 top-3.5 text-slate-400 text-sm" />
                            <input
                                id="auth-password"
                                type="password"
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                placeholder={mode === 'register' ? 'At least 6 characters' : 'Your password'}
                                className="w-full bg-slate-50 border-none rounded-xl pl-10 pr-4 py-3 text-slate-700 placeholder-slate-400 focus:ring-2 focus:ring-blue-100 font-medium"
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={submitting}
                        className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl transition-all mt-2"
                    >
                        {submitting
                            ? 'Please wait...'
                            : mode === 'register'
                              ? 'Create Account'
                              : 'Sign In'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default AuthForm;
