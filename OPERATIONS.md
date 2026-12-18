# Pixora production operations

## Administrator provisioning

There is no public administrator registration endpoint. Public registration accepts only customer/provider roles. Provision the first administrator through a trusted, access-controlled database operator using the existing `User` schema: create a unique email, `fullName`, a bcrypt password hash (bcrypt cost 12 or higher), `role: "admin"`, and the normal account flags. Never store or send a plaintext password through a database console, ticket, or chat. Deliver the initial password through a separate secure channel and require the administrator to change it after first sign-in. Do not expose database credentials to the frontend. Administrators sign in at `/admin/login`; backend admin APIs continue to enforce the authenticated admin role.

## Deployment checklist

1. Deploy the backend using `npm ci`, `npm run build`, then `npm start` from `PixoraBE`.
2. Configure `NODE_ENV`, `PORT`, `MONGO_DB_URL_ONLINE` (or `MONGODB_URI`), `JWT_SECRET`, `SESSION_SECRET`, `FRONTEND_URL`, and the configured email/media variables listed in `DEPLOYMENT.md`. Values belong in the hosting provider's secret manager, never in source control.
3. Keep `PAYSTACK_SECRET_KEY` unset. Secured payment initialization, webhooks, and payout routes return unavailable responses. Do not enable these routes until the future provider/legal arrangements and verified settlement flow are approved.
4. Back up MongoDB and confirm Atlas network rules and indexes before switching traffic. New booking agreement fields are optional for historical bookings; no collection reset or migration is required.
5. Build and deploy the frontend from `PixoraFE` with `VITE_API_BASE_URL` and `VITE_SOCKET_URL`, configure the SPA fallback, then add the final origin to backend CORS settings.
6. Provision administrator records using the controlled process above. Confirm `/admin/login` and the admin API with the provisioned account before granting access.

## Booking accounting

New agreements calculate Pixora commission at 10% and creator expected share at 90% of the agreed booking price. These are agreement and accounting values, not evidence of money movement. Direct payment declarations remain pending until the provider confirms receipt. Pixora does not collect, hold, release, refund, or automatically transfer funds in this phase. Existing booking and payment records remain readable; historical direct bookings with zero commission snapshots are not rewritten automatically.

## Known limitations and future Paystack work

Payment provider integration remains disabled. A future implementation needs approved provider/legal arrangements, verified creator subaccounts, server-side transaction initialization, unique idempotency references, authenticated and idempotent webhook reconciliation, clear partial-payment allocation, and an approved dispute/delayed-release process. No live settlement or payout should be inferred from current records.
