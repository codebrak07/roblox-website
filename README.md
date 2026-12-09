# Roblox Shorts Online

An editorial, motion-driven web studio for creating **Roblox Shorts**: connect your own AI API key (BYOK), generate town-rule story scripts, inspect scene-by-scene production tables, and export `story.json` for the Roblox Shorts render engine.

---

## Visual Aesthetic & Experience

Built with an **Obsidian-first** design system (`theme.css`) paired with **warm ivory** editorial sections, crisp hairline borders, and a single **amber accent** (`hsl(40, 90%, 52%)`):

- **Typography as Structure:** Pairs expressive serif display headlines (`Iowan Old Style` / `Palatino` / `Georgia`) with clean sans-serif body (`Inter`) and `JetBrains Mono` uppercase index labels (`01 / ...`).
- **Motion & Scroll Choreography:** Powered by **Lenis** smooth scrolling and **GSAP + ScrollTrigger** parallax depth layers (`data-depth`), intersection-based `Reveal` transitions, and printed amber tape dividers.
- **High-Contrast Editorial Rhythm:** Alternates between deep obsidian dark beats and warm ivory content sections (such as the Process *"Three steps"* section, the interactive Studio workspace, and the footer), with custom Roblox Shorts poster imagery (`poster-grid-*`, `poster-duo-*`, `poster-park`) and cutout artwork (`brak-cutout.png`).

---

## Features

- **BYOK AI Studio (Browser-Direct):** Visitors connect their own AI API key directly in the browser (`client/src/studio.ts`) — the key never touches the server.
- **Script & Scene Table Generation:**
  - Choose from built-in presets or surprise premises.
  - Generate town-rule story scripts with live word count and estimated runtime (`estSeconds`).
  - Break scripts down into structured scene-by-scene production tables (`scene`, `lines`, `place`, `characters`, `action`, `prop`).
  - Export production-ready `story.json` and Antigravity prompts.
- **Persistent Project Storage:** Save, list, update, and delete projects in SQLite (`app.db`) via Drizzle ORM (`server/src/schema.ts`) and typed `@hatch/space-sdk` actions (`server/src/actions.ts`).

---

## Tech Stack

- **Runtime & Bundler:** [Bun](https://bun.sh) (`bun:sqlite`, `Bun.serve`, `bun build`)
- **Frontend:** React 19, TypeScript, Tailwind CSS v4, TanStack React Query, GSAP, Lenis
- **Backend / Data:** `@hatch/space-sdk`, Drizzle ORM (`drizzle-orm/bun-sqlite`), Zod, SQLite (`app.db`)

---

## Running Locally

1. Install dependencies (if `node_modules/` is not present):
   ```bash
   bun install
   ```
2. Build the server actions bundle and start the local server on port `3000`:
   ```bash
   bun run dev
   ```
3. Open **http://localhost:3000** in your browser.

`local-server.ts` serves the prebuilt client from `client/dist/` (with SPA fallback to `client/dist/index.html`) and dispatches `POST /actions` requests to `server/dist/actions.js` backed by `app.db`.
