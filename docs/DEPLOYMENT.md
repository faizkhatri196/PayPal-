# Holdfast Protocol 2.0 — Production Deployment Guide

## Architecture Overview
- **Frontend (`apps/web`)**: Vite + React 19 + TypeScript deployed on **Vercel** (HTTPS, SPA rewrites + `/api` proxy).
- **Backend (`apps/server`)**: Node.js + Express + TypeScript + Prisma deployed on **Render** (or Cloud Run).
- **Database**: **PostgreSQL** (`apps/server/prisma/schema.prisma`, migrations in `apps/server/prisma/migrations/`).
- **Cache / Locks**: **Redis** (optional via `REDIS_URL`; falls back to in-memory TTL store if unset).

## Required Production Environment Variables (Backend)
1. `DATABASE_URL`: PostgreSQL connection string.
2. `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`: Strong random 64+ character secrets.
3. `RECEIPT_SECRET` & `RECEIPT_KEY_ID`: HMAC-SHA256 signing key and active key ID (`v2-primary`).
4. `PAYPAL_CLIENT_ID`, `PAYPAL_CLIENT_SECRET`, `PAYPAL_BASE_URL`: PayPal Developer credentials (`https://api-m.sandbox.paypal.com` for Sandbox, `https://api-m.paypal.com` for Live).
5. `PAYPAL_WEBHOOK_ID`: Webhook ID from PayPal Developer Dashboard pointing to `https://<your-api-domain>/api/v1/webhooks/paypal`.
6. `PAYPAL_LIVE_ENABLED`: Set to `true` only after completing Live business verification.
7. `CORS_ORIGIN` & `FRONTEND_URL`: Exact HTTPS origin of your Vercel frontend (e.g. `https://holdfast.vercel.app`).
8. `GEMINI_API_KEY` / `GROQ_API_KEY` / `OPENAI_API_KEY`: At least one AI provider key for Gate 2 adversarial verification.

## Required Production Environment Variables (Frontend / Vercel)
- `VITE_API_URL`: Leave empty if using `vercel.json` `/api/(.*)` rewrite, or set to your HTTPS backend origin.

## Database Migration Command
```bash
npm exec --workspace=@holdfast/server -- prisma migrate deploy
```

## Verification Checklist After Deploy
1. `GET https://<api-domain>/api/v1/health` returns `database.connected: true`.
2. Open `https://<frontend-domain>/` and register a new user + organization.
3. Verify PayPal Sandbox connectivity in `/app/providers`.
4. Create a contract in `/app/workspace`, submit a deliverable, and verify the signed receipt in `/app/evidence`.
