# StudyVault
Store study notes, links and files, and share the public ones.

## Setup
1. Run `server/db/schema.sql`, `auth-update.sql`, then `ai-search.sql` (needs pgvector).
2. Copy `server/.env.example` to `server/.env` and fill it in (`CLIENT_URL`, `BREVO_API_KEY`, `MAIL_FROM` for emails; `ADMIN_EMAIL` for the admin dashboard).
3. `cd server && npm install && npm run dev`
4. `cd client && npm install && npm run dev`

## Tests
Create a separate empty PostgreSQL database whose name ends in `_test`, then run:
```bash
cd server && TEST_DATABASE_URL="postgresql://user:pass@localhost:5432/studyvault_test" npm test
```

