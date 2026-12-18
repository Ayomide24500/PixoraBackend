# PixoraBE deployment

## Render web service

Create a Web Service with the repository root set to `PixoraBE` and runtime set to Node.js 22.

- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Health check path: `/pixora/api/health`

Set the following in the Render environment dashboard. Do not commit real values:

- `NODE_ENV=production`
- `PORT` (Render provides this)
- `MONGO_DB_URL_ONLINE` or `MONGODB_URI` pointing to MongoDB Atlas
- `JWT_SECRET` and `SESSION_SECRET` as separate strong random secrets
- `FRONTEND_URL` set to the exact production frontend origin
- Optional additional allowed origins: `APP_URL_DEPLOY`, `APP_URL_DEPLOY2`
- Email delivery: `EMAIL_FROM` and either `RESEND_API_KEY` or the `SMTP_*` values
- Media uploads: `CLOUD_NAME`, `API_KEY`, and `API_SECRET_KEY`

Keep Paystack credentials unset. PIXORA currently supports direct customer-to-provider payment records only; secured payment processing, custody, refunds, and payouts are disabled pending approved arrangements.

Confirm Atlas network access, backups, and production indexes before launch. If Render is behind additional proxies, verify the Express `trust proxy` setting against that topology.
