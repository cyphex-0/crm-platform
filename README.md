# BizPilot — Multi-Tenant B2B CRM & Sales Pipeline Platform

BizPilot is a production-grade multi-tenant B2B CRM and Sales Pipeline Management platform built as a TypeScript monorepo (`pnpm` + `Turborepo`).

## Prerequisites

- **Node.js:** `>= 20.0.0`
- **pnpm:** `9.x` (managed via Corepack: `corepack enable`)
- **Docker & Docker Compose:** For local PostgreSQL 16, Redis 7, MinIO (S3), and Mailpit

## Workspace Topology

```text
bizpilot/
├── apps/                  # Application runtimes (Phase 0B+)
│   ├── api/               # Express + Apollo Server v4 + Socket.IO + node-cron
│   └── web/               # Next.js App Router + Apollo Client + Socket.IO client
├── packages/
│   ├── tsconfig/          # @bizpilot/tsconfig — shared strict TS presets
│   ├── shared/            # @bizpilot/shared — errors, RBAC, Decimal money, normalizers, security
│   └── database/          # @bizpilot/database — Prisma client, locks, sequences, bootstrap defaults
└── docs/
    ├── adr/               # Architecture Decision Records
    ├── architecture/      # System architecture notes
    └── operations/        # Deployment, backup & DR runbooks
```

## Local Setup

1. **Copy environment template:**

   ```bash
   cp .env.example .env
   ```

   _(On Windows PowerShell: `Copy-Item .env.example .env`)_

2. **Start local infrastructure:**

   ```bash
   docker compose up -d
   ```

3. **Install dependencies and generate Prisma client:**
   ```bash
   pnpm install
   pnpm db:generate
   pnpm db:deploy
   ```

## Root Commands

| Command                             | Purpose                                           |
| :---------------------------------- | :------------------------------------------------ |
| `pnpm dev`                          | Run workspace dev servers via Turborepo           |
| `pnpm build`                        | Build all packages and apps                       |
| `pnpm lint`                         | Run ESLint across all workspaces                  |
| `pnpm typecheck`                    | Run TypeScript typechecking across all workspaces |
| `pnpm format` / `pnpm format:check` | Format or verify formatting with Prettier         |
| `pnpm test`                         | Run unit tests across workspaces                  |
| `pnpm test:integration`             | Run live-service integration tests                |
| `pnpm test:e2e`                     | Run Playwright end-to-end tests                   |
| `pnpm db:generate`                  | Generate Prisma Client                            |
| `pnpm db:migrate`                   | Create/apply development Prisma migrations        |
| `pnpm db:deploy`                    | Apply pending Prisma migrations                   |
| `pnpm db:seed`                      | Run idempotent database seed entrypoint           |
