# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Purpose

"Who's Got The Ball?" is a social-emotional wellness tool that helps couples get clear on shared responsibilities. It prompts discussion, not scorekeeping: avoid scores, tallies or competitive framing in copy and UI.

## Current state: one-device MVP rebuild

The app is being rebuilt from scratch, feature by feature, as a **one-device** experience: two partners take turns on the same device, each privately answers who holds the ball (Who / Why / Expectation), then both see their answers side by side and talk it through.

- Guests need no account: session state lives in the browser. Accounts are optional (Google sign-in through Supabase) and are needed to save a session, name an owner and plan check-ins.
- All quiz content (categories, scenarios, answer options) lives in `lib/content.ts`, shaped like the old `categories` / `scenarios` tables so it can move back into a database later.
- "Who" answers use the two partners' names (`player_a` / `player_b` keys), so answers compare directly.
- Direction and decisions: the "Who's Got The Ball: direction from the Jan 1 product call" doc in the project. After the reveal, the couple names one owner; signed-in couples also set a weekly or every-two-weeks check-in and see how each ball has moved.

The previous two-account app is preserved on the `archive/v1-two-account` branch. Its tables (`profiles`, `sessions`, `session_responses`, `session_actions`, `check_ins`, `categories`, `scenarios`) still sit in the database but are unused: build only on the new tables.

## Accounts and database (Supabase)

- One sign-in can hold several pairs ("teams" in the UI, one per relationship), switched on the teams screen; the pair in use is remembered per device (`lib/account.ts`). A `team` has two `partners` (slot 0 = `player_a`, slot 1 = `player_b`), and `team_users` says which sign-ins can open it. Partner records are kept apart from sign-ins so each partner can link their own account later.
- Schema lives in `supabase/migrations/`. Apply new migrations to the dev database with the Supabase MCP (`apply_migration`), commit the same SQL with the version it was given, and regenerate `lib/supabase/database.types.ts`. Every table has row level security limited to team members; keep it that way.
- The Supabase project `oaqbghxdopbfsmbzltxi` is the **dev** database (test data only). A separate live project gets created at launch.
- `lib/supabase/client.ts` (client components), `lib/supabase/server.ts` (server), `lib/supabase/auth.ts` (`signInWithGoogle`, `signOut`), `lib/supabase/teams.ts` (team helpers). `proxy.ts` refreshes the sign-in cookie; `app/auth/callback` finishes Google sign-in.
- Env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Without them accounts switch off and the guest flow still works.

## Key files

- `components/session-app.tsx`: the whole session runs on one page with `useReducer`. Steps are in-memory state, not routes, so the browser back button can't step into the other person's answers.
- `lib/session.ts`: the session state machine (`sessionReducer`). Guards live here, e.g. "next" needs an answer and "back" never crosses into the previous person's turn.
- `components/screens/`: one component per step (start, names, topic, pass, turn, reveal, save, owner/ball, home, teams).
- `lib/persist.ts`: keeps the session in `sessionStorage`, so a refresh or the trip to Google sign-in and back resumes where it was.
- `lib/account.ts` (`useAccount`) and `lib/supabase/saved.ts`: the signed-in couple, and saving conversations, balls, check-in plans and check-ins.
- `components/ui.tsx`: shared Dusk primitives (buttons, option rows, tags, the two-column `Screen`).
- `lib/content.ts`: categories, scenarios, questions and answer options.

## Commands

```bash
npm run dev      # Start dev server (localhost:3000)
npm run build    # Production build
npm start        # Start production server
npm run lint     # ESLint check
```

No test framework is configured yet.

## Stack

Next.js 16 (App Router) + React 19 + Tailwind CSS 4 + TypeScript. Dependency versions are pinned exactly in `package.json`.

## Design

Visual direction is **Dusk**: deep plum background with a soft coral accent. Tokens are defined in `app/globals.css` under `@theme` (`bg`, `surface`, `line`, `ink`, `muted`, `accent`, `on-accent`, `common`), so use classes like `bg-surface`, `text-muted`, `border-line`, `bg-accent`.

- Type: Barlow Condensed for uppercase display headlines (`font-display`), Barlow for body (`font-sans`), IBM Plex Mono for small uppercase labels (`font-mono`). Loaded with `next/font` in `app/layout.tsx`.
- Every screen must work on a desktop browser and on a phone held upright.
- Copy is device-neutral: people may be on a phone, tablet or computer, so never say "phone", "tap" or "swipe" in the UI. Say "device", "hand it over", "choose" instead.
- No decorative eyebrow labels (small mono text above a title, like "STEP 1 · …" or "YOU PICKED: …"). Use `Kicker` only when it carries information the title needs, e.g. the topic a question refers to.
- Hairline borders (`border-line`), 6px radius (`rounded-md`), no gradients or shadows.
- Per-screen layout, components and copy follow the Dusk design handoff ("Dusk design handoff (one-phone MVP)" in the project files, with a playable reference of every screen).

## Conventions

- Path alias: `@/*` maps to the project root.
- Use `await connection()` from `next/server` to mark pages dynamic (not `export const dynamic`).

## Deployment

Hosted on Vercel, connected to the GitHub repo. `main` deploys the live site; the `dev` branch is the dev site (who-got-the-ball-git-dev-jimmy-blains-projects.vercel.app). New work goes into `dev` first and moves to `main` once approved. Pull requests get preview deployments.
