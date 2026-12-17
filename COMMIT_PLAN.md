# Backend commit plan (12+ meaningful commits)

Make these as you actually work through/extend the project (do not backdate). Example flow:

```bash
git init && git branch -M main
git add package.json tsconfig.json .gitignore .env.example && git commit -m "chore: scaffold Express + TypeScript project"
git add src/config/env.ts src/utils && git commit -m "feat(config): validated environment and shared utilities"
git add src/config/db.ts src/models && git commit -m "feat(db): Mongoose models and indexes"
git add src/config/auth.ts src/modules/auth && git commit -m "feat(auth): Better Auth setup and JWT token exchange"
git add src/middlewares && git commit -m "feat(security): auth, role, validation, rate limit, sanitize, error handling"
git add src/modules/users && git commit -m "feat(users): profile, admin user management, donor search"
git add src/modules/donations && git commit -m "feat(donations): request CRUD, ownership and status rules"
git add src/modules/stats src/modules/funding && git commit -m "feat(stats): dashboard and funding statistics"
git add src/modules/payments && git commit -m "feat(payments): Stripe Checkout, webhook and verification"
git add src/modules/chatbot && git commit -m "feat(chatbot): Gemini assistant with health check"
git add src/modules/uploads src/modules/contact && git commit -m "feat(uploads): ImageBB avatars and contact messages"
git add src/routes src/app.ts src/server.ts && git commit -m "feat(app): wire routes, CORS, helmet and server bootstrap"
git add src/seed && git commit -m "feat(seed): idempotent demo data and reset command"
git add tests vitest.config.ts && git commit -m "test: authorization, status rules and payment verification"
git add README.md COMMIT_PLAN.md && git commit -m "docs: README and API documentation"
```
