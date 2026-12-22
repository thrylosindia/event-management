# Aarambhathon 2.0

**Launch Visions, Shape Destinies.**

Official event management and hackathon platform for **Aarambhathon 2.0** — K.R. Mangalam University's first-year exclusive hackathon (2026 edition).

🌐 **Live Site:** [https://aarambhathon.in](https://aarambhathon.in)

---

## Overview

Aarambhathon 2.0 is a full-stack web platform built to run every stage of a university hackathon from one place: public showcase, team registration, PPT submission, QR-based attendance and food coupon scanning, blind multi-round judging, certificates and results delivery, email campaigns, and live event broadcasting with OBS integration.

## Key Features

### Public Experience
- **Landing Page & Event Info** — Hero countdown, about, themes & problem statements, timeline, prizes & rewards, judges & mentors, coordinators, sponsors, gallery, announcements, FAQs, and contact section.
- **Public Directories & Resources** — Participating teams, finalists, rankings, winners, resource library, and verified certificate lookup.
- **Site Copy Snapshot** — Fast public loading backed by published JSON snapshots with a bundled fallback.

### Participant Portal
- **Team Registration** — Atomic team serial allocation, shared university validation, and confirmation receipts.
- **PPT Submission** — Authenticated credential-based uploads with deadline/idempotency checks and safe retry with in-memory file retention.
- **Team Status & Updates** — Track evaluation status, update team details, and access results via secure result tokens.
- **Certificates** — Digital certificate view, QR verification, and email notifications with reviewed round scores.

### Operations & Dashboards
- **Coordinator Dashboard** — Manage teams, members, attendance slots, food coupons, announcements, feature flags, resources, winners, email lookup, and campaigns.
- **Judging & Presentation Panels** — Blind multi-round evaluation, coordinator-managed corrections, and dedicated presentation manager workflows.
- **Attendance & Refreshments** — QR code scanning for check-in and meal distribution bound to stored member records.
- **Email Campaigns & Notices** — Rate-paced campaign queues, certificate/results mailers, participant lookup backed by delivery audit logs, and dedicated invite flows for judges, evaluators, and volunteers.
- **Live Broadcast & OBS Studio** — WebRTC camera feeds, director control room, `/tv` graphics overlay, and a Python OBS WebSocket helper in [`tools/aarambhathon-obs-helper`](tools/aarambhathon-obs-helper/README.md).

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, Radix UI, Framer Motion, Three.js / OGL
- **State & Data:** TanStack Query, React Hook Form, Zod
- **Backend:** Supabase (PostgreSQL, Auth, Row-Level Security, Edge Functions, Realtime)
- **Schema & Tooling:** Drizzle ORM / Migrations, Vitest, ESLint
- **Broadcast Helper:** Python 3.10+ (OBS WebSocket 5.x)

## Project Structure

```text
├── public/                 # Static assets, PDFs, redirects, and public snapshot
├── scripts/                # Build/maintenance scripts (e.g. public snapshot builder)
├── src/
│   ├── components/         # UI, landing sections, coordinator & broadcast components
│   ├── hooks/              # Custom React hooks
│   ├── integrations/       # Supabase client & generated types
│   ├── lib/                # Utilities, validation, caching, and unit tests
│   └── pages/              # Route-level pages (public, participant, admin, broadcast)
├── Supabase/
│   ├── functions/          # Edge Functions (emails, invites, PPT uploads, file proxy, etc.)
│   └── migrations/         # SQL migrations
├── drizzle/                # Drizzle schema and migration files
├── tests/                  # Security and integration tests
└── tools/
    └── aarambhathon-obs-helper/  # Local OBS WebSocket bridge for live broadcasts
```

## Getting Started

### Prerequisites
- Node.js 18+ (or Bun)
- npm
- (Optional) Python 3.10+ if running the OBS broadcast helper

### Installation

```sh
git clone https://github.com/thrylosindia/event-management.git
cd event-management
npm install
```

### Environment Variables

Create a `.env` file in the project root with your Supabase project credentials:

```env
VITE_SUPABASE_PROJECT_ID="your-project-id"
VITE_SUPABASE_URL="https://your-project-id.supabase.co"
VITE_SUPABASE_PUBLISHABLE_KEY="your-publishable-key"
```

> **Note:** Never commit service-role keys, SMTP/API tokens, or other private secrets into client code or version control.

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local development server on port `8080` |
| `npm run build` | Build the production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run test` | Run the Vitest test suite |
| `npm run lint` | Run ESLint across the repository |

## Live Broadcast Setup

For multi-camera show-day broadcasting with OBS Studio, see:
- [`BROADCAST_WEBRTC_SETUP.md`](BROADCAST_WEBRTC_SETUP.md)
- [`tools/aarambhathon-obs-helper/README.md`](tools/aarambhathon-obs-helper/README.md)

## Security & Architecture Notes

- Registration serial numbers are allocated inside the team insert transaction to prevent duplicates under concurrency.
- Attendance, food coupon, and certificate email actions validate eligibility against stored database records and persist audit outcomes.
- Public homepage totals use aggregate RPC queries (`public_event_counts`) with strict separation from authenticated/private data.
- Uploaded files are served through server-side opaque viewers and validated byte endpoints rather than exposing storage provider IDs.

## License & Credits

© Aarambhathon. All rights reserved.

Crafted by [Utsav Ratan (misterutsav)](https://in.linkedin.com/in/misterutsav) — [https://aarambhathon.in](https://aarambhathon.in)
