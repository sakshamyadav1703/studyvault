# StudyVault
Store study notes, links and files, and share the public ones.

## Setup
1. Run `server/db/schema.sql`, `auth-update.sql`, then `ai-search.sql` (needs pgvector).
2. Copy `server/.env.example` to `server/.env` and fill it in.
3. `cd server && npm install && npm run dev`
4. `cd client && npm install && npm run dev`
CLIENT_URL, BREVO_API_KEY and MAIL_FROM are needed for sign-up emails.
