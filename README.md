# StudyVault

Store study notes, links and files in folders, share the ones you choose, and ask questions about your own material.

**Live:** https://studyvault-olive.vercel.app

## Features
- Nested folders for notes, links, PDFs and images
- Private by default, with optional public sharing and stars
- Upload several files at once; edit titles, descriptions and tags later
- Report public items; delete your own account
- Keyword search across your library and the community
- AI search by meaning in your own library
- "Ask my notes": answers from your notes and PDFs, with citations
- Email verification, password reset and Google sign-in
- Profile page and admin dashboard

## Tech stack
| Part | Used |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS (Vercel) |
| Backend | Node.js, Express, TypeScript (Render) |
| Database | PostgreSQL with pgvector and pg_trgm |
| Services | Gemini, Cloudinary, Brevo |

## Architecture
```mermaid
flowchart LR
  U[Browser] --> V[React app on Vercel]
  V -->|/api| S[Express API on Render]
  S --> D[(PostgreSQL)]
  S --> C[Cloudinary files]
  S --> G[Gemini]
  S --> B[Brevo email]
```

## Engineering notes
- AI rate limits are counted per logged-in user
- Failed logins are limited by IP and email, so strangers cannot easily lock out an account
- PDF text is split into overlapping chunks and embedded for retrieval
- Public search uses full-text and trigram indexes

## Run locally
1. Run `server/db/schema.sql`, `auth-update.sql`, then `ai-search.sql`.
2. Copy `server/.env.example` to `server/.env` and fill it in.
3. `cd server && npm install && npm run dev`
4. In a second terminal: `cd client && npm install && npm run dev`

## Tests
Use an empty database whose name ends in `_test`:

```bash
cd server && TEST_DATABASE_URL="postgresql://user:pass@localhost:5432/studyvault_test" npm test
```

Client tests need no database:

```bash
cd client && npm test
```
