import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const API = axios.create({
    baseURL: API_BASE_URL,
});

API.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

API.interceptors.response.use(
    (response) => response,
    (error) => {
        const requestUrl = error.config?.url || '';
        if (error.response?.status === 401 && !requestUrl.includes('/auth/login') && !requestUrl.includes('/auth/register')) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            window.dispatchEvent(new Event('auth:unauthorized'));
        }
        return Promise.reject(error);
    }
);

// Auth endpoints
export const registerUser = (payload) => API.post('/auth/register', payload);
export const loginUser = (payload) => API.post('/auth/login', payload);
export const fetchCurrentUser = () => API.get('/auth/me');

// Contact CRUD endpoints
export const fetchContacts = () => API.get('/contacts');
export const createContact = (newContact) => API.post('/contacts', newContact);
export const updateContact = (id, updatedContact) => API.put(`/contacts/${id}`, updatedContact);
export const deleteContact = (id) => API.delete(`/contacts/${id}`);

// Duplicate & merge endpoints
export const fetchDuplicateGroups = () => API.get('/contacts/duplicates');
export const mergeContacts = (payload) => API.post('/contacts/merge', payload);

// Import & export endpoints
export const exportContacts = (format = 'csv') =>
    API.get(`/contacts/export`, {
        params: { format },
        responseType: 'blob',
    });

export const importContacts = (payload) => API.post('/contacts/import', payload);

export default API;
