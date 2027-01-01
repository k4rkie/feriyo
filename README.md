<div align="center">
  <img src="./apps/web/public/feriyo.svg" alt="Feriyo Logo" width="150" height="auto" />
  <p><strong>Feriyo is a place where people buy and sell second-hand stuff.</strong></p>
</div>

## What can you do on Feriyo?

- **Sign up and log in** — make an account with a username, email, and password. Your password gets hashed before it's saved, so nobody can read it from the database. You verify your email with a code we send you.
- **Sell something** — post a listing with photos, title, description, price, category, condition, and location. You can edit or delete it later. Listings start as available and become sold automatically when you accept an offer.
- **Shop around** — browse available items, search by title, filter by category.
- **Look at a listing** — see the photos, price, description, seller info.
- **Save items for later** — bookmark listings you like and find them again in your saved list.
- **Chat with the seller/buyer** — every listing has its own chat between the buyer and seller, where you can chat with the seller/buyer to negotiate.
- **Make offers** — send a price offer inside the chat. Only one offer can be active per chat. The other person can accept or reject it, and the person who made it can cancel it.
- **Accepting an offer sells the item** — the listing becomes sold, other open offers on that listing are rejected, and other chats for that listing see "Item sold to another buyer".
- **Profile** — every user has a public profile with their avatar, location, join date, and listings. You can edit your own username, location, and profile picture.

---

## Built with

| Part | What I used | What it does |
| --- | --- | --- |
| Frontend | React, TypeScript, Tailwind CSS | The pages and making them look decent |
| Server | Node.js, Express, TypeScript | Answers the browser's requests |
| Database | PostgreSQL, Drizzle | Stores everything; Drizzle lets me talk to the database in TypeScript instead of raw SQL |
| Live chat and live updates | Socket.IO | Makes new messages, offers, and sold status show up instantly |
| Staying logged in | JWT (access + refresh tokens) | Proves who you are on each request without logging in again |
| Input checking | Zod | Rejects badly-shaped data before it can reach the database |
| Photo uploads | Multer + Cloudinary | Receives photos from the browser and stores them in Cloudinary |
| Emails | Resend | Sends the verification code email |

This repo is split into three packages with pnpm:

```
feriyo/
├── apps/
│   ├── web/            @feriyo/web   — React (Vite) website
│   └── api/            @feriyo/api   — Express server
├── packages/
│   └── shared/         @feriyo/shared — types and validation shared by web & api
├── pnpm-workspace.yaml
├── docker-compose.yml  — PostgreSQL
└── .env.example        — copy to .env, same for apps/api and apps/web
```

The `shared/` package holds types (like the offer payload) and validation rules used by both the website and the server.

---

## Running it locally (for development)

Need Node.js 18+ and pnpm.

**1. Clone**

```bash
git clone git@github.com:k4rkie/feriyo.git
cd feriyo
```

**2. Env files**

Copy each `.env.example` to `.env` and fill the values:

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
```

- `.env` — Postgres user/password/db for docker-compose
- `apps/api/.env` — PORT, DATABASE_URL, ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET, FRONTEND_URL, CLOUDINARY_URL (required for uploads), RESEND_API_KEY, RESEND_FROM_EMAIL, DEV_EMAIL (for verification emails)
- `apps/web/.env` — VITE_BASE_BACKEND_URL (point to the api, e.g. `http://localhost:8000`)

Generate secrets with:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

**3. Start the database**

```bash
docker compose up -d
```

**4. Install deps**

```bash
pnpm install
```

**5. Create tables**

```bash
pnpm migrate
```

Optional seed:

```bash
pnpm seed
```

**6. Run**

```bash
pnpm dev
```

Web: `http://localhost:3000`
API: `http://localhost:8000`
DrizzleStudio: `http://local.drizzle.studio`
