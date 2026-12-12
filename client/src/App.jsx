import React, { useState, useEffect, useCallback } from 'react';
import { Toaster } from 'react-hot-toast';
import ContactForm from './components/ContactForm';
import ContactList from './components/ContactList';
import AuthForm from './components/AuthForm';
import { fetchContacts, fetchCurrentUser } from './api';
import { FaAddressBook, FaSignOutAlt, FaUserCircle } from 'react-icons/fa';

function App() {
    const [user, setUser] = useState(() => {
        try {
            const raw = localStorage.getItem('user');
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });
    const [token, setToken] = useState(() => localStorage.getItem('token') || '');
    const [authChecking, setAuthChecking] = useState(() => Boolean(localStorage.getItem('token')));
    const [refresh, setRefresh] = useState(false);
    const [totalContacts, setTotalContacts] = useState(0);

    const handleLogout = useCallback(() => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setToken('');
        setUser(null);
        setTotalContacts(0);
    }, []);

    useEffect(() => {
        const onUnauthorized = () => handleLogout();
        window.addEventListener('auth:unauthorized', onUnauthorized);
        return () => window.removeEventListener('auth:unauthorized', onUnauthorized);
    }, [handleLogout]);

    useEffect(() => {
        if (!token) {
            setAuthChecking(false);
            return;
        }
        let cancelled = false;
        const verifySession = async () => {
            try {
                const { data } = await fetchCurrentUser();
                if (!cancelled) {
                    setUser(data);
                    localStorage.setItem('user', JSON.stringify(data));
                }
            } catch {
                if (!cancelled) {
                    handleLogout();
                }
            } finally {
                if (!cancelled) {
                    setAuthChecking(false);
                }
            }
        };
        verifySession();
        return () => {
            cancelled = true;
        };
    }, [token, handleLogout]);

    useEffect(() => {
        if (!token) return;
        const getCount = async () => {
            try {
                const { data } = await fetchContacts();
                setTotalContacts(data.length);
            } catch {
                // Handled by ContactList / auth interceptor
            }
        };
        getCount();
    }, [refresh, token]);

    const handleContactsChanged = useCallback(() => {
        setRefresh((prev) => !prev);
    }, []);

    const handleAuthSuccess = (nextUser, nextToken) => {
        setUser(nextUser);
        setToken(nextToken);
        setAuthChecking(false);
    };

    const currentDate = new Date().toLocaleDateString('en-US', {
        weekday: 'long',
        month: 'long',
        day: 'numeric',
    });

    if (authChecking) {
        return (
            <div className="min-h-screen bg-[#F2F5F9] flex items-center justify-center text-slate-500 font-medium">
                Loading your address book...
            </div>
        );
    }

    if (!token || !user) {
        return (
            <>
                <AuthForm onAuthSuccess={handleAuthSuccess} />
                <Toaster position="top-center" reverseOrder={false} />
            </>
        );
    }

    return (
        <div className="min-h-screen bg-[#F2F5F9] font-sans text-slate-800">
            <div className="max-w-7xl mx-auto p-4 sm:p-6 lg:p-8">
                <header className="flex flex-wrap justify-between items-center gap-4 mb-8">
                    <div className="flex items-center gap-4 text-slate-600">
                        <span className="font-semibold text-lg flex items-center gap-2">
                            <FaAddressBook className="text-blue-500" />
                            Contact Manager
                        </span>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-full shadow-sm text-sm text-slate-700">
                            <FaUserCircle className="text-blue-500 text-lg" />
                            <span className="font-semibold">{user.name}</span>
                        </div>
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="bg-white hover:bg-slate-50 text-slate-600 hover:text-red-500 px-4 py-2 rounded-full shadow-sm text-sm font-semibold flex items-center gap-2 transition-colors"
                        >
                            <FaSignOutAlt /> Sign Out
                        </button>
                    </div>
                </header>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                    <div className="lg:col-span-4 space-y-8">
                        <div>
                            <h1 className="text-3xl font-bold text-slate-800">Welcome, {user.name.split(' ')[0]}</h1>
                            <h2 className="text-2xl font-bold text-slate-800 mb-2">My Address Book</h2>
                            <p className="text-slate-400 font-medium">{currentDate}</p>
                        </div>

                        <div className="bg-white p-6 rounded-[2rem] shadow-sm flex flex-col justify-between h-40 relative overflow-hidden group hover:shadow-md transition-shadow">
                            <div className="z-10">
                                <h3 className="font-bold text-slate-700">Total Contacts</h3>
                                <p className="text-slate-400 text-sm mt-1">{totalContacts} Saved</p>
                            </div>
                            <div className="z-10">
                                <div className="w-10 h-10 bg-blue-500 rounded-full flex items-center justify-center text-white">
                                    <FaAddressBook />
                                </div>
                            </div>
                            <div className="absolute -right-4 -bottom-4 w-24 h-24 bg-blue-50 rounded-full opacity-50 z-0"></div>
                        </div>

                        <div className="mt-8">
                            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">
                                Add New Contact
                            </h3>
                            <ContactForm onContactAdded={handleContactsChanged} />
                        </div>
                    </div>

                    <div className="lg:col-span-8 bg-white rounded-[2.5rem] p-6 sm:p-8 shadow-sm min-h-[600px]">
                        <ContactList
                            refreshTrigger={refresh}
                            setTotalCount={setTotalContacts}
                            onContactsChanged={handleContactsChanged}
                        />
                    </div>
                </div>
            </div>
            <Toaster position="top-center" reverseOrder={false} />
        </div>
    );
}

export default App;
