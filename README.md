# Jira Tools

A React + Vite + TypeScript + Tailwind CSS web app featuring a minimal home page launcher for Jira Cloud tools.

Currently built as a UI-only shell with **6 generic placeholder tool cards** (`Tool 1`–`Tool 6`) and a **simulated Jira Cloud connection modal** (Site URL, Atlassian email, and API token stored in browser `localStorage`).

## Getting Started

```bash
bun install
bun run dev
```

Or with pnpm / npm (requires Node.js):

```bash
pnpm install
pnpm dev
```

## Optional `.env` Defaults

Copy `.env.example` to `.env` if you want the Jira Cloud connection modal to pre-fill defaults:

```env
VITE_JIRA_SITE_URL=your-team.atlassian.net
VITE_JIRA_EMAIL=you@company.com
VITE_JIRA_API_TOKEN=
```

## Scripts

- `bun run dev` — start Vite dev server
- `bun run typecheck` — run `tsc --noEmit`
- `bun run build` — run `tsc -b && vite build`
- `bun run test:bun` — run tests with Bun (`bun test`)
- `bun run test` — run tests with Vitest (Node.js)

## Adding Real Tools Later

Placeholder tool definitions live in `src/data/tools.ts` (`JIRA_TOOLS`). Update entries or wire route targets in `src/components/ToolCard.tsx` when replacing placeholders with live Jira Cloud workflows.
