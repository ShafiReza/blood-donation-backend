# LifeFlow Backend

REST API for **LifeFlow – Blood Donation & Community Platform**: Express 5, TypeScript, MongoDB/Mongoose, Better Auth + JWT, Zod validation, Gemini chatbot, Stripe Checkout payments and ImageBB avatar uploads.

## Features
- Better Auth email/password registration & login (passwords hashed by Better Auth, stored in MongoDB), exchanged for a JWT used on API calls.
- Role-based access (admin / volunteer / donor). Role and status are **always re-read from MongoDB**; clients can never set them (Better Auth fields are `input: false`).
- Blocked users cannot create requests, respond to requests or pay.
- Donation request CRUD, ownership checks, status rules (`pending → inprogress → done | canceled`), atomic "respond" so only one donor can claim a request.
- Donor search with server-side filtering + pagination, Bangladesh districts/upazilas validation.
- Stripe Checkout: real Checkout Session creation, signed webhook (`checkout.session.*`), and a server-side re-check of the session with Stripe (paid status, transaction ID, amount, currency) before a payment is marked successful. Idempotent, with unique session / PaymentIntent IDs so a payment can never be counted twice.
- Gemini chatbot (backend only), health-check endpoint, quota / invalid-key / unavailable handling, never fakes an answer.
- ImageBB avatar upload (2 MB, JPEG/PNG/WebP/GIF, magic-byte check).
- Helmet, CORS allow-list, rate limiting, NoSQL-operator stripping, central error handler.

## Quick start
```bash
cd backend
npm install
cp .env.example .env          # then edit .env
npm run gen:secret            # run twice: paste into BETTER_AUTH_SECRET and JWT_SECRET
npm run seed                  # demo users, requests, demo funding rows
npm run dev                   # http://localhost:5000
```
MongoDB must be running (`mongodb://127.0.0.1:27017/lifeflow` by default) or use an Atlas URI.

### Commands
| Command | Purpose |
|---|---|
| `npm run dev` | Start with auto-reload (tsx) |
| `npm run build` / `npm start` | Compile to `dist/` / run compiled server |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests (authorization, status rules, payment verification, sanitizer, upload signature) |
| `npm run seed` | Idempotent seeding (safe to re-run) |
| `npm run seed:reset` | Wipe LifeFlow collections then seed. Dev only, local DB only, requires typing `RESET` |
| `npm run gen:secret` | Print a 96-char random secret |

## Environment variables
| Variable | Required | Purpose |
|---|---|---|
| `NODE_ENV` | no | `development` (default) or `production` |
| `PORT` | no | API port (5000) |
| `FRONTEND_URL` | no | Comma-separated allowed frontend origins (CORS + Better Auth). First one is used for payment redirects |
| `BACKEND_URL` | no | Public URL of this API (builds default payment callback URLs) |
| `MONGODB_URI` | **yes** (default local) | MongoDB connection string |
| `BETTER_AUTH_SECRET` | **yes** | Better Auth signing secret (≥16 chars) |
| `BETTER_AUTH_URL` | no | Public URL of this API, used by Better Auth |
| `JWT_SECRET` | **yes** | JWT signing secret; must differ from the Better Auth secret in production |
| `JWT_EXPIRES_IN` | no | Token lifetime (`7d`) |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | for chatbot | Key from Google AI Studio; model defaults to `gemini-2.5-flash` |
| `IMGBB_API_KEY` | for avatars | Key from api.imgbb.com |
| `STRIPE_SECRET_KEY` | for payments | Stripe secret key (`sk_test_...` for testing, `sk_live_...` in production) |
| `STRIPE_PUBLISHABLE_KEY` | no | `pk_test_...`; not needed by hosted Checkout, accepted so it can live in `.env` |
| `STRIPE_WEBHOOK_SECRET` | **no** | Optional `whsec_...` for the webhook backup. Payments work without it |
| `STRIPE_CURRENCY` | no | 3-letter currency for contributions and totals (default `usd`) |
| `ALLOW_DEMO_SEED` | no | Allows seeding when `NODE_ENV=production` (never set normally) |
| `ALLOW_REMOTE_RESET` | no | Lets `seed:reset` run against a non-local DB |

The server validates the environment at startup and prints exactly which variables are missing. Missing Gemini / ImageBB / Stripe keys only disable those features (clear 503 messages); they do not stop the API.

## Demo accounts (development only, created by `npm run seed`)
| Role | Email | Password |
|---|---|---|
| Admin | admin@lifeflow.com | Admin@123456 |
| Volunteer | volunteer@lifeflow.com | Volunteer@123456 |
| Donor | donor@lifeflow.com | Donor@123456 |

Also seeded: a second volunteer, 12 more donors, one blocked user (`blocked@lifeflow.com` / `Blocked@123456`), 36 donation requests in all four statuses, and 8 funding rows flagged `isDemo` (shown as "Demo" in the UI and **excluded from every real funding total**). Seeding refuses to run when `NODE_ENV=production`.

## External services
**MongoDB** – local: install MongoDB Community and start `mongod`; Atlas: create a free M0 cluster, add a database user, allow your IP (or 0.0.0.0/0 for testing), copy the `mongodb+srv://` string into `MONGODB_URI`.

**Gemini** – open https://aistudio.google.com/apikey, create a key, set `GEMINI_API_KEY`. Set `GEMINI_MODEL` to a model your key can use (default `gemini-2.5-flash`). Check with `GET /api/chatbot/health`.

**ImageBB** – sign up at https://api.imgbb.com/, copy the API key to `IMGBB_API_KEY`.

**Stripe (test mode)** – create a Stripe account, stay in **Test mode**, and copy the *Secret key* from https://dashboard.stripe.com/test/apikeys into `STRIPE_SECRET_KEY`. Set `STRIPE_CURRENCY` to a currency your account supports (default `usd`).
**No webhook is required.** After Stripe redirects back, the frontend calls `POST /api/payments/confirm` and the backend asks Stripe directly whether the Checkout Session was paid (checking amount, currency and transaction ID). If the user closes the tab before returning, the payment is settled the next time they open **Funding** (`GET /api/funding` re-checks their unfinished payments). The webhook is an optional extra: to enable it, run `stripe listen --forward-to localhost:5000/api/payments/webhook`, copy the `whsec_...` into `STRIPE_WEBHOOK_SECRET` (or, for a deployed API, add a dashboard endpoint for `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`). Without the secret the webhook route simply answers 503.

Payment test checklist:
1. Log in, open **Funding**, click **Give Fund**, enter e.g. 10.
2. On the Stripe Checkout page use the test card `4242 4242 4242 4242`, any future expiry, any CVC and any postal code.
3. You return to the dashboard; a `success` row appears and the verified total increases.
4. Start another payment and click the back arrow on Stripe Checkout → status `canceled`.
5. Pay with the declining test card `4000 0000 0000 0002` → Stripe shows the error and the record stays `pending` until the session expires (then `failed`).
6. Reload the success URL → still exactly one `success` record (idempotent).

## API
Base URL `http://localhost:5000/api`. Responses: `{ success, message, data, meta? }`; errors: `{ success:false, message, errors? }`. Authenticated routes need `Authorization: Bearer <jwt>`.

**Auth (Better Auth, cookie session)** – mounted at `/api/auth/*`: `POST /api/auth/sign-up/email` (`name,email,password,image?,bloodGroup,district,upazila`), `POST /api/auth/sign-in/email`, `POST /api/auth/sign-out`, `GET /api/auth/get-session`.
`POST /api/session/token` – exchanges the session cookie for a JWT → `{ token, user }`.

| Method & path | Access | Notes |
|---|---|---|
| `GET /health` | public | DB + integration status |
| `GET /users/me` | any user | Current profile |
| `PATCH /users/me` | any user | `{name,bloodGroup,district,upazila,image?}`; email read-only |
| `GET /users?page&limit&status&q` | admin | Paginated user list |
| `PATCH /users/:id/status` | admin | `{status: active\|blocked}` (not self) |
| `PATCH /users/:id/role` | admin | `{role: donor\|volunteer\|admin}` (not self) |
| `GET /donors/search?bloodGroup&district&upazila&page&limit` | public | Active donors only |
| `POST /donations` | active user | Create (starts `pending`; requester taken from account) |
| `GET /donations/public?page&limit` | public | Pending requests, limited fields |
| `GET /donations/my?page&limit&status` | any user | Own requests |
| `GET /donations?page&limit&status` | admin, volunteer | All requests |
| `GET /donations/:id` | any user | Full details |
| `PATCH /donations/:id` | admin; owner while pending | Edit |
| `DELETE /donations/:id` | admin or owner | Delete |
| `PATCH /donations/:id/status` | see rules | `{status}` |
| `POST /donations/:id/respond` | active user (not requester) | `pending → inprogress`, stores donor |
| `GET /funding?page&limit` | any user | Staff: all attempts; donors: successes + own |
| `GET /funding/stats` | any user | Verified total (demo excluded) |
| `POST /payments/initiate` | active user | `{amount 1–100000}` → `{gatewayUrl, transactionId}` (Stripe Checkout URL) |
| `POST /payments/confirm` | owner | `{transactionId}`; re-verifies the session with Stripe, returns stored status |
| `POST /payments/cancel` | owner | `{transactionId}`; marks a still-pending payment canceled |
| `GET /payments/status/:tranId` | owner / staff | Stored status |
| `POST /payments/webhook` | Stripe (signature) | Raw-body webhook, verified with `STRIPE_WEBHOOK_SECRET` |
| `POST /chatbot/message` | any user | `{messages:[{role,content}]}` (≤20, last = user) → `{reply}` |
| `GET /chatbot/health` | public | Gemini configuration/reachability |
| `POST /uploads/avatar` | public (rate limited) | multipart field `image` → `{url}` |
| `POST /contact` / `GET /contact` | public / admin | Contact messages |
| `GET /stats/public`, `/stats/me`, `/stats/dashboard` | public / user / admin+volunteer | Statistics |

Status rules: admin may set any status; volunteer may cancel pending or finish/cancel in-progress; requester or assigned donor may finish/cancel in-progress (requester may also cancel pending).

## Deployment (Render / Railway + Atlas)
1. Build command `npm install && npm run build`, start command `npm start`.
2. Set all variables above. `NODE_ENV=production`, `FRONTEND_URL=https://your-app.vercel.app`, `BACKEND_URL` and `BETTER_AUTH_URL` = your API's https URL, `MONGODB_URI` = Atlas URI, strong distinct secrets, Stripe `sk_live_...` key and a live webhook endpoint only when ready.
3. In production, cookies are `SameSite=None; Secure`, so serve the API over HTTPS.
4. Do not run `npm run seed` in production.

## Verification status
The source was authored in an offline sandbox: dependencies were **not installed**, so `tsc`, `npm run build`, the unit tests and every live integration (MongoDB, Better Auth, Gemini, ImageBB, Stripe) have **not been executed**. Files were syntax-checked only. Run `npm install && npm run typecheck && npm test` first; if the compiler reports small type mismatches against newer library versions, they will be localized to the integration points (`config/auth.ts`, `chatbot.service.ts`, `stripe.client.ts`).
