import React from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, test, expect, vi, beforeEach } from 'vitest';
import App from '../App';
import * as api from '../api';

vi.mock('../api', () => ({
    registerUser: vi.fn(),
    loginUser: vi.fn(),
    fetchCurrentUser: vi.fn(),
    fetchContacts: vi.fn(),
    createContact: vi.fn(),
    updateContact: vi.fn(),
    deleteContact: vi.fn(),
    fetchDuplicateGroups: vi.fn(),
    mergeContacts: vi.fn(),
    exportContacts: vi.fn(),
    importContacts: vi.fn(),
}));

describe('Contact Manager Client UI', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
    });

    test('renders Sign In / Create Account screen when unauthenticated and logs in', async () => {
        const user = userEvent.setup();
        api.loginUser.mockResolvedValueOnce({
            data: {
                token: 'jwt-token-123',
                user: { id: 'u1', name: 'Alice Tester', email: 'alice@example.com' },
            },
        });
        api.fetchCurrentUser.mockResolvedValue({
            data: { id: 'u1', name: 'Alice Tester', email: 'alice@example.com' },
        });
        api.fetchContacts.mockResolvedValue({ data: [] });

        render(<App />);

        expect(screen.getByRole('heading', { name: /contact manager/i })).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: /sign in/i })).toBeInTheDocument();

        await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
        await user.type(screen.getByLabelText(/password/i), 'password123');
        await user.click(screen.getByRole('button', { name: /^sign in$/i }));

        await waitFor(() => {
            expect(screen.getByText(/welcome, alice/i)).toBeInTheDocument();
        });
        expect(api.loginUser).toHaveBeenCalledWith({
            email: 'alice@example.com',
            password: 'password123',
        });
    });

    test('edits an existing contact via modal and handles duplicate warning prompt', async () => {
        const user = userEvent.setup();
        localStorage.setItem('token', 'valid-token');
        localStorage.setItem('user', JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com' }));

        const initialContacts = [
            {
                _id: 'c1',
                name: 'Jane Doe',
                email: 'jane@example.com',
                phone: '555-1234',
                message: 'Original note',
            },
        ];

        api.fetchCurrentUser.mockResolvedValue({
            data: { id: 'u1', name: 'Alice', email: 'alice@example.com' },
        });
        api.fetchContacts.mockResolvedValue({ data: initialContacts });
        api.updateContact.mockResolvedValueOnce({
            data: {
                _id: 'c1',
                name: 'Jane Updated',
                email: 'jane@example.com',
                phone: '555-1234',
                message: 'Original note',
            },
        });

        render(<App />);

        await waitFor(() => {
            expect(screen.getByText('Jane Doe')).toBeInTheDocument();
        });

        // Open Edit modal
        await user.click(screen.getByRole('button', { name: /edit jane doe/i }));
        const dialog = screen.getByRole('dialog');
        const nameInput = within(dialog).getByLabelText(/^name$/i);
        await user.clear(nameInput);
        await user.type(nameInput, 'Jane Updated');
        await user.click(screen.getByRole('button', { name: /save changes/i }));

        await waitFor(() => {
            expect(api.updateContact).toHaveBeenCalledWith(
                'c1',
                expect.objectContaining({ name: 'Jane Updated', force: false })
            );
        });

        // Trigger duplicate warning when creating a contact
        api.createContact.mockRejectedValueOnce({
            response: {
                status: 409,
                data: {
                    code: 'DUPLICATE_CONTACT',
                    duplicates: [initialContacts[0]],
                },
            },
        });
        api.mergeContacts.mockResolvedValueOnce({ data: initialContacts[0] });

        await user.type(screen.getByPlaceholderText('Name'), 'Jane Duplicate');
        await user.type(screen.getByPlaceholderText('Phone'), '(555) 1234');
        await user.click(screen.getByRole('button', { name: /add new/i }));

        await waitFor(() => {
            expect(screen.getByText(/possible duplicate contact/i)).toBeInTheDocument();
        });

        await user.click(screen.getByRole('button', { name: /merge with existing/i }));
        await waitFor(() => {
            expect(api.mergeContacts).toHaveBeenCalledWith({
                targetId: 'c1',
                incoming: expect.objectContaining({ name: 'Jane Duplicate', phone: '(555) 1234' }),
            });
        });
    });

    test('opens Import modal and parses dry-run preview', async () => {
        const user = userEvent.setup();
        localStorage.setItem('token', 'valid-token');
        localStorage.setItem('user', JSON.stringify({ id: 'u1', name: 'Alice', email: 'alice@example.com' }));

        api.fetchCurrentUser.mockResolvedValue({
            data: { id: 'u1', name: 'Alice', email: 'alice@example.com' },
        });
        api.fetchContacts.mockResolvedValue({ data: [] });
        api.importContacts.mockResolvedValueOnce({
            data: { dryRun: true, validCount: 1, newCount: 1, duplicates: [], errors: [] },
        });

        render(<App />);

        await waitFor(() => {
            expect(screen.getByRole('button', { name: /import/i })).toBeInTheDocument();
        });

        await user.click(screen.getByRole('button', { name: /import/i }));
        expect(screen.getByRole('heading', { name: /import contacts/i })).toBeInTheDocument();

        const textarea = screen.getByLabelText(/file contents/i);
        await user.type(textarea, 'Name,Phone\nBob,555-9999');
        await user.click(screen.getByRole('button', { name: /validate & preview/i }));

        await waitFor(() => {
            expect(screen.getByText(/1 new/i)).toBeInTheDocument();
        });
    });
});
