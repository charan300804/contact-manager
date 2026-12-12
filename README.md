# Contact Manager - Full Stack MERN Application

[![JavaScript](https://img.shields.io/badge/JavaScript-ES6%2B-yellow?logo=javascript&style=for-the-badge)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

A full-stack MERN Contact Management Dashboard (MongoDB, Express.js, React/Vite, Node.js) featuring JWT user authentication, per-user contact isolation, full CRUD with edit modal, normalized duplicate detection & merging, and vCard (`.vcf`) / CSV import & export.

## Features

- **JWT Authentication & Isolation**: Register/login with bcrypt-hashed passwords, signed JWT sessions, protected API routes, and per-user contact isolation.
- **Full Contact CRUD**: Create, view, search (name/phone/email), edit via modal, and delete contacts with alphabetical grouping.
- **Duplicate Contact Detection & Merge**: Automatically normalizes phone numbers and emails to detect duplicates on create, edit, and import—offering merge or save-anyway prompts plus an on-demand duplicate scanner.
- **vCard (.vcf) & CSV Import/Export**: RFC 4180 CSV and vCard 3.0 parsing, validation, dry-run preview with duplicate resolution modes (`skip`, `merge`, `create`), and one-click file downloads.
- **Automated Testing & CI**: Jest + Supertest + `mongodb-memory-server` backend integration tests, Vitest + React Testing Library frontend tests, ESLint, and GitHub Actions CI.

## Tech Stack

- **Frontend**: React 19 (Vite), Tailwind CSS, Framer Motion, React Hot Toast, Axios, Vitest, React Testing Library
- **Backend**: Node.js, Express 5, MongoDB & Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, Jest, Supertest

## Setup

### 1. Environment Variables
Copy the placeholder environment files and fill in your local values:
```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```
Required variables in `server/.env`:
- `PORT=5000`
- `MONGO_URI=mongodb://localhost:27017/contact-app`
- `JWT_SECRET=<your-secret-key>`

### 2. Backend
```bash
cd server
npm install
npm run dev
```

### 3. Frontend
```bash
cd client
npm install
npm run dev
```

## Running Tests & Build

```bash
# Backend tests (Jest + Supertest + in-memory MongoDB)
cd server && npm test

# Frontend lint, unit tests, and production build
cd client && npm run lint && npm test && npm run build
```

## API Overview

| Method | Endpoint | Description |
| ------ | -------- | ----------- |
| `POST` | `/api/auth/register` | Register a new user and return JWT |
| `POST` | `/api/auth/login` | Authenticate user and return JWT |
| `GET` | `/api/auth/me` | Get current authenticated user profile |
| `GET` | `/api/contacts` | List authenticated user's contacts |
| `POST` | `/api/contacts` | Create contact (returns `409` on normalized duplicate unless `force: true`) |
| `PUT` / `PATCH` | `/api/contacts/:id` | Update contact with validation and duplicate detection |
| `DELETE` | `/api/contacts/:id` | Delete contact |
| `GET` | `/api/contacts/duplicates` | List duplicate contact groups |
| `POST` | `/api/contacts/merge` | Merge duplicate contacts or incoming fields into a target contact |
| `GET` | `/api/contacts/export?format=csv\|vcf` | Export contacts as CSV or vCard `.vcf` |
| `POST` | `/api/contacts/import` | Parse, validate, preview (`dryRun`), and import CSV or vCard `.vcf` |

## License

This project is open source and available under the [MIT License](LICENSE).
