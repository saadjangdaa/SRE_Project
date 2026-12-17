# Trimly AI

Barber appointment platform ("Uber for barbers"). Customers find barbers near them, request a slot, and barbers accept or reject in their own dashboard. Includes an AI Style Assistant and AI Chat Booking.

**DHA Suffa University · Software Requirement Engineering · Instructor: Sir Arsal Ahmed**
Members: Saad (SE241047), Uqbah (SE241027), Vishaal (SE241022)

## Stack
Next.js (App Router, TypeScript) · Tailwind CSS · Supabase (Postgres, Auth, Realtime, RLS, PostGIS) · Leaflet/OpenStreetMap · Claude API (server-side only)

## Roles
- **Customer**: search nearby barbers (radius, rating, price, service), map, book, cancel, review, AI tools
- **Barber**: create shop, services, working hours, accept/reject requests, mark completed / no-show
- **Admin**: approve shops, suspend users, remove reported reviews, dashboard counts

## Business rules (enforced in the database)
- Pending requests expire after 2 hours (pg_cron every 5 min)
- Customers cancel up to 2 hours before; max 3 pending requests per customer
- 15-minute slots; accepted appointments can never overlap (exclusion constraint); accepting one auto-rejects overlapping pending requests
- Reviews only after a completed appointment, one per appointment
- AI never books by itself: the customer confirms on the booking screen. Style photos are not stored.

## Run locally
```bash
npm install
cp .env.example .env.local   # add ANTHROPIC_API_KEY for the AI features
npm run dev
```
The Supabase URL and publishable key in `.env.example` are public by design. Never put the `service_role` key or the AI key in the repo.

The database schema is in `supabase/migrations/` (already applied to the `trimly-ai` project).

## Make an admin
Sign up normally, then in the Supabase SQL editor: `update public.profiles set role = 'admin' where id = '<user id>';`

## Documents
SRS, BRD, Feasibility Study, Scope document and the use case, activity and class diagrams are delivered separately.
