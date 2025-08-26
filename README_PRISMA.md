

Additional setup:
- REDIS_URL for rate-limiting
- SENDGRID_API_KEY or AWS credentials or POSTMARK_SERVER_TOKEN to enable email sending
- BASE_URL env variable for links in emails

Local development (Postgres + Redis):

1) Start services

```bash
docker-compose up -d
```

This runs Postgres on 5432 and Redis on 6379.

2) Set env vars in `.env`

```env
DATABASE_URL=postgresql://orbitex:orbitex@localhost:5432/orbitex
REDIS_URL=redis://127.0.0.1:6379
ORBITEX_JWT_SECRET=change_me
BASE_URL=http://localhost:3000

# Choose one email provider:
SENDGRID_API_KEY=...
SENDGRID_FROM=no-reply@orbitex.local

# or Postmark
POSTMARK_SERVER_TOKEN=...
POSTMARK_FROM=no-reply@orbitex.local

# or SES
AWS_ACCESS_KEY_ID=...
AWS_SECRET_ACCESS_KEY=...
AWS_REGION=us-east-1
SES_FROM=no-reply@orbitex.local
```

3) Migrate and generate Prisma client

```bash
npm run prisma:generate
npx prisma migrate dev
```

4) Seed admin (optional)

```bash
npm run db:seed-admin
```

5) Run the app

```bash
npm run dev
```
