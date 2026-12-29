# StudyVault
Students create folders, store files/links/notes, and mark each item private or public.
Public items are searchable by name, downloadable, and can be starred. More stars rank first.

## Stack
React + Vite + TypeScript + Tailwind | Express + TypeScript | PostgreSQL (pg, raw SQL) | Cloudinary | JWT auth

## Rules
- Visibility is per item (private/public); a folder toggle applies to its items
- Backend must check the owner on every private item route
- Pagination on all lists, validation with Zod, files max 10 MB (PDF/image; the admin can upload any type)
- One star per user per item

## Tables
users, folders (nested), items, tags, item_tags, stars
