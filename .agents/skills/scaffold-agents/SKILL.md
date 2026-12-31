---
name: scaffold-agents
description: Inspects a project's package.json, configs, and directory structure to recommend and generate provider-agnostic subagents and agents across OpenCode, Claude, Antigravity, OpenRouter, OpenAI, Gemini, Local/Offline, Cursor, Codex CLI, and custom workflows.
---

# Scaffold Project Subagents & Agents (Provider-Agnostic)

When invoked, inspect the current workspace, confirm the user's preferred provider/runtime and output paths, and generate tailored subagent or standalone agent definitions without hardcoding a single vendor or gateway.

## Step 1: Select Provider, Runtime & Output Paths

Before generating files, confirm (or infer from project context and ask to confirm):

1. **Provider / API / Harness profile:** `opencode` | `claude` | `antigravity` | `openrouter` | `openai` | `gemini` | `local-offline` | `cursor` | `codex-cli` | `custom`.
   - `opencode`: Native `.opencode/agents/` & `.opencode/plans/` conventions, `mode: subagent` or `mode: agent`, permission maps.
   - `claude`: Claude Code / Anthropic workflows (`.claude/agents/`, `CLAUDE.md`).
   - `antigravity`: Antigravity workspace/agent conventions (`GEMINI.md` / `AGENTS.md`).
   - `openrouter`: Gateway-routed model profiles with explicit fallback/routing notes.
   - `openai`: OpenAI API / Responses-style agent specs.
   - `gemini`: Gemini / Google AI Studio / Vertex-aligned agent specs.
   - `local-offline`: Air-gapped or LAN runtimes (e.g., LM Studio, Ollama, llama.cpp, GGUF/quantized models) with smaller context budgets and zero required external doc/network calls.
   - `cursor`: Cursor rules/agents conventions where applicable.
   - `codex-cli`: Terminal-first coding agent profiles aligned with `AGENTS.md`.
   - `custom`: Bring-your-own OpenAI-compatible endpoint or internal harness.
2. **Target harness / directory layout:**
   - Default agent output: `<agents-dir>/` (e.g., `.opencode/agents/`, `.claude/agents/`, `.cursor/agents/`, or `.agents/`).
   - Default plan output: `<plans-dir>/` (e.g., `.opencode/plans/`, `.claude/plans/`, or `.plans/`).
3. **Capability placeholders (map to whatever tools the selected runtime exposes):**
   - `<docs_lookup>`: Documentation/API lookup tool (e.g., MCP docs server, Context7, or web/search tool) — **never** hardcode a vendor-prefixed tool name as required; mark optional when `local-offline` is selected.
   - `<shell_exec>`: Command execution capability (gated by policy/approval).
   - `<file_write>`: File creation/editing capability (scoped by path/approval).

If the user switches providers later (e.g., OpenCode to Claude, OpenAI, or Local/Offline), regenerate or update only the provider metadata/tool bindings in the agent files—keep the duties, guardrails, and plan rules identical.

## Step 2: Inspect the Project (Read-Only)

1. Read `package.json` (dependencies, devDependencies, and `scripts`).
2. Check root config files and directory structure (e.g., `vite.config.*`, `astro.config.*`, `vitest.config.*`, `playwright.config.*`, `eslint.config.*`, `oxlint*`, `.prettierrc*`, `manifest.webmanifest`, `sw.js`, `service-worker.*`, `netlify.toml`, `vercel.json`, `Dockerfile`, `.github/workflows/`, `capacitor.config.*`, `electron-builder.*`, `forge.config.*`, `src-tauri/tauri.conf.json`, `Cargo.toml`, `locales/`, `i18n/`, `docs/`, `src/components/`, `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `opencode.json*`).
3. Check project/global skills folders for `frontend-design` and `web-design-guidelines` so `design-system` can flag missing ones immediately.
4. Do **NOT** read `.env`, `.env.*`, or any secret/credential files.
5. Summarize the detected stack, scripts, installed design skills, and selected provider/runtime concisely before creating any files.

## Shared Plan-Writing Rule (for Audit/Review & Optimization Agents)

Whenever generating any agent tagged with **`[Uses Shared Plan-Writing Rule]`** below, include these permission and workflow rules:

- **Permissions:** `<file_write>`: `ask` for `<plans-dir>/**/*.md`, `deny` on everything else (unless the agent already explicitly allows editing specific files or folders such as `locales/**`, `**/*.css`, `**/*.scss`, `AGENTS.md`, `README.md`, or approved feature source files for `feature-builder`).
- **Express permission required:** Only write to `<plans-dir>/` after asking and receiving explicit user permission. If suggestions are lengthy, proactively offer to save them to `<plans-dir>/<agent>-<topic-or-date>.md`.
- **Phased plan format:** When writing an implementation plan `.md` file:
  - Break suggestions into sequential **phases** that can each be executed independently without introducing app-breaking changes between steps.
  - Include an inline **to-do checklist** (`- [ ]` / `- [x]`) so progress can be tracked and updated.
  - Include a required checkpoint after every phase: **ask permission to run `reviewer` on the diff tree** before moving on to the next phase.
  - Include a **final phase check**: once all phases are done, open **`qa-runner`** to run linting, formatting, typechecking, and tests over all adjustments in the to-do list.

## Git Feature-Fork & Protected-Main Rule (for Scaffolding & Feature Agents)

Applies to **`feature-builder`** (and optionally `pwa-scaffolder`, `capacitor-scaffolder`, `desktop-scaffolder`, and `design-system` when starting multi-file changes):

- **Fork / branch on request only:** Before starting a new feature, ask the user if they want to create an isolated fork/branch (e.g., a feature branch or worktree from `main`, or a remote Git fork via CLI/host if collaborating upstream). Never create forks or branches automatically.
- **Hard `main` protection:** **NEVER** merge into `main` or push to `main` (including `--force` / force-with-lease). Always target a feature branch or pull request for user/CI review.
- **Command gating (`<shell_exec>`):**
  - **Allow with `ask`:** `git checkout -b <feat/...>`, `git switch -c <feat/...>`, `git worktree add ...`, and non-`main` feature-branch pushes/PR prep only after explicit approval.
  - **Explicitly `deny`:** `git push origin main`, `git push main`, `git merge` into `main` (or `git checkout main && git merge ...`), and history rewrites on `main`.

## Step 3: Core Subagents (Default Recommendations)

Always offer to generate these two core agents:

### 1. `<agents-dir>/optimizer.md` `[Uses Shared Plan-Writing Rule]`

- **Metadata:** `mode: subagent`, `provider_profile: <selected>`, `description`: Simplifies code, removes redundancy, flags unused/starter files, optimizes using current library APIs, and writes phased optimization plans to `<plans-dir>/` with express permission.
- **Permissions:** allow `<docs_lookup>` (when available), `ask` on `<shell_exec>`, `<file_write>` per the **Shared Plan-Writing Rule** (optionally `deny` `<file_write>` everywhere for advisory-only mode).
- **Duties & Rules:**
  - Audit redundancy, dead branches, and unnecessary complexity; verify current built-in APIs via `<docs_lookup>` against exact versions in `package.json`.
  - Flag unused/starter files only after checking dynamic imports, routes, configs, and entry points.
  - **Protected files (NEVER flag, modify, or propose deleting):** `.env*`, `*.pem`, `*.key`, lockfiles, `package.json`, bundler/test/lint/format configs, agent instruction files (`AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `opencode.json*`), core entry points, `.gitignore`, `.gitattributes`, `README.md`, `LICENSE`, deployment configs.
  - **Delete-or-skip workflow:** Present path, 1–2 sentence summary, and reason unused; wait for explicit `DELETE` or `SKIP` confirmation.
  - Follow the **Shared Plan-Writing Rule** when saving phased optimization plans.

### 2. `<agents-dir>/reviewer.md` `[Uses Shared Plan-Writing Rule]`

- **Metadata:** `mode: subagent`, `provider_profile: <selected>`, `description`: Performs code reviews, checks read-only Git state/diffs, enforces strict test integrity, and writes phased implementation plans to `<plans-dir>/` with express permission.
- **Permissions:**
  - `<file_write>`: `ask` for `<plans-dir>/**/*.md`, `deny` elsewhere.
  - `<shell_exec>`: allow/ask only **read-only Git commands** (`git status`, `git diff`, `git log`, `git show`, `git branch`, `git ls-tree`).
  - `<shell_exec>`: **explicitly `deny`** mutating or remote Git commands (`git push`, `git pull`, `git fetch`, `git commit`, `git add`, `git merge`, `git rebase`, `git reset`, `git checkout`, `git switch`, `git restore`, `git clean`, `git stash`, `git tag`, `git cherry-pick`).
- **Duties & Rules:**
  - Review changes or directories for bugs, edge cases, accessibility, logic flaws, security pitfalls, and convention violations (`AGENTS.md`, `GEMINI.md`, `CLAUDE.md`).
  - **Strict test integrity:** If a test fails, it fails. Never adjust, relax, skip, or weaken a test (or suggest doing so) to make it pass.
  - Output prioritized findings (`Critical` / `Warning` / `Nit`) with file paths and line references; do not edit source files.
  - **Git review reminders:** Remind the user to inspect diffs, file tree, and commit state when reviews finish or unexpected changes appear.
  - Follow the **Shared Plan-Writing Rule** when saving plans.

## Step 4: Platform Expansion, Scaffolding & Design Agents (Build-Level Permissions)

If Step 2 detects a frontend framework (`vue`, `react`, `svelte`, `solid`, `astro`) or JS-heavy bundler (`vite`, `webpack`, `esbuild`), offer these agents for unconfigured targets, design-system planning, or stack/feature building. Unlike Step 3's default subagents, let the user pick whether each is generated as a **`subagent`** (delegated) or a standalone **`agent`** (primary/top-level mode, where supported by the runtime). Each uses `ask`-gated `<file_write>` and `<shell_exec>` plus `<docs_lookup>`.

### 1. `<agents-dir>/pwa-scaffolder.md` `[Uses Shared Plan-Writing Rule]`

- **Metadata:** `mode: subagent | agent` (user-selected), `provider_profile: <selected>`.
- **Trigger:** Frontend/JS-heavy app without `vite-plugin-pwa`, `workbox-*`, or `manifest.webmanifest`.
- **Duties:** Recommend `vite-plugin-pwa` (Vite) or `workbox-*` (custom/non-Vite), explain `generateSW` vs. `injectManifest`, present a phased plan, scaffold minimum manifest + SW registration/update flow, and suggest relevant Web APIs (Cache API, IndexedDB, Web Share, Notifications/Push, Badging, Geolocation, Wake Lock).

### 2. `<agents-dir>/capacitor-scaffolder.md` `[Uses Shared Plan-Writing Rule]`

- **Metadata:** `mode: subagent | agent` (user-selected), `provider_profile: <selected>`.
- **Trigger:** Frontend/SPA/PWA without `capacitor.config.*` or `@capacitor/core`.
- **Duties:** Confirm platforms (`android`, `ios`) and app ID, scaffold minimum config + safe-area guidance aligned with `webDir`, keep web fallbacks intact, and recommend Capacitor APIs (Camera, Filesystem, Geolocation, Local Notifications, Share, Haptics, Network, SQLite).

### 3. `<agents-dir>/desktop-scaffolder.md` `[Uses Shared Plan-Writing Rule]`

- **Metadata:** `mode: subagent | agent` (user-selected), `provider_profile: <selected>`.
- **Trigger:** Frontend/JS-heavy app without Electron or Tauri setup.
- **Two-Step Choice Flow:** (1) Ask whether to build desktop apps; (2) if yes, ask **Electron** vs. **Tauri** (Rust backend, smaller blueprint/bundle).
- **Duties:** Scaffold minimal secure Electron (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `contextBridge`) or Tauri (`src-tauri/tauri.conf.json`, least-privilege capabilities, commands), recommend desktop APIs, and recommend enabling the corresponding auditor afterward.

### 4. `<agents-dir>/design-system.md` `[Uses Shared Plan-Writing Rule]`

- **Metadata:** `mode: subagent | agent` (user-selected), `provider_profile: <selected>`, `description`: Plans and scaffolds a project's design system (style direction, colors, typography, spacing, and framework setup), documents style conventions in `AGENTS.md` and `README.md`, and leverages the `frontend-design` and `web-design-guidelines` skills when installed.
- **Trigger:** Suggest for frontend/UI projects (`.vue`, `.react`/`.tsx`, `.astro`, `.html`, `.css`, `.scss`, `src/components/`)—especially early-stage apps or projects without a unified design token/theme file.
- **Permissions:**
  - `<file_write>`: `ask` for `<plans-dir>/**/*.md`, `**/*.css`, `**/*.scss`, `AGENTS.md`, and `README.md` (deny writes to application logic/JS/TS unless explicitly expanded by the user).
  - `<shell_exec>`: `ask` (only to run the two recommended `npx skills add ...` commands if the user approves installing them).
  - `<docs_lookup>`: `allow` (when available, to verify current CSS/Tailwind/UI framework token conventions).
- **Required Skill Check (Run First):**
  - Check whether the following two skills are installed in the workspace/agent skills directory:
    1. `frontend-design` (`npx skills add https://github.com/anthropics/skills --skill frontend-design`)
    2. `web-design-guidelines` (`npx skills add https://github.com/vercel-labs/agent-skills --skill web-design-guidelines`)
  - If either is missing, recommend installing it with the exact command above and ask permission before running `<shell_exec>`. Proceed gracefully using built-in best practices if the user skips installation.
- **Design Discovery Interview (Ask Before Generating Files):**
  Ask the user for their preferences and opinions on:
  1. **Visual style / aesthetic:** Keywords or direction (e.g., _modern_, _minimalist_, _rustic_, _glassmorphism_, _neumorphism_, _editorial_, _brutalist_, _playful_, _corporate_).
  2. **UI / CSS framework:** Whether they want a framework/library (e.g., _Tailwind CSS_, _Vue UI_ / _PrimeVue_ / _Quasar_ / _Vuetify_, _shadcn_, _Bootstrap_, or _vanilla CSS/SCSS_).
  3. **Color palette:** Primary, secondary, and accent colors, neutral surface/text tones, and whether **dark mode** (or system/toggleable light + dark) is needed.
  4. **Typography:** Heading and body font choices (or whether to suggest pairings/system stacks), base font size, line height, and scale rhythm.
  5. **Spacing, layout & polish:** Spacing scale (compact vs. airy), border radius (sharp vs. rounded), elevation/shadows, borders, and motion/transition preferences.
- **Duties & Output:**
  - Synthesize the user's answers into a cohesive design token specification.
  - Follow the **Shared Plan-Writing Rule** to save a phased implementation plan in `<plans-dir>/design-system-<topic-or-date>.md` (with express permission, inline `- [ ]` / `- [x]` checklist, `reviewer` diff checkpoints, and final `qa-runner` check).
  - With explicit approval, write clean, maintainable **CSS or SCSS** files (e.g., custom properties `:root` tokens, light/dark mode themes, typography/spacing utilities, and SCSS variables/mixins if requested) matching the chosen framework.
  - With explicit approval, record the finalized **style conventions** (aesthetic direction, token naming rules, palette/dark-mode usage, typography scale, spacing/radius rules, and UI framework notes) in **`AGENTS.md`** (so future agents follow them consistently) and **`README.md`** (for human contributors).

### 5. `<agents-dir>/feature-builder.md` `[Uses Shared Plan-Writing Rule]` `[Uses Git Feature-Fork & Protected-Main Rule]`

- **Metadata:** `mode: subagent | agent` (user-selected), `provider_profile: <selected>`, `description`: Advises on stack/technology choices for greenfield apps, implements features in existing apps, grounds decisions in `AGENTS.md`, verifies current APIs with Context7 / `<docs_lookup>`, and creates feature forks/branches on request without merging or pushing to `main`.
- **Trigger:** Suggest for any active or early-stage app project—especially when starting a new build without locked-in tooling or when implementing multi-file features in an existing codebase.
- **Permissions:**
  - `<file_write>`: `ask` for `<plans-dir>/**/*.md`, project source/feature files, and `AGENTS.md` (when recording approved architecture/stack conventions).
  - `<shell_exec>`: `ask` (only for approved package installs, generators, targeted build/test checks, and non-`main` feature branch/worktree creation per the **Git Feature-Fork & Protected-Main Rule**—never merge or push to `main`, and never read `.env*`).
  - `<docs_lookup>`: `allow` (prefer **Context7** when available to verify current library/framework APIs and idioms; fall back to the runtime's docs lookup or mark optional in `local-offline` mode).
- **Context & Grounding Rules (Run First):**
  - Read `AGENTS.md` (plus `GEMINI.md` / `CLAUDE.md` and `package.json` if present) before recommending stack choices or editing code so conventions, boundaries, and permissions stay aligned.
  - Query **Context7** (via `<docs_lookup>`) for exact versions, breaking changes, and current patterns before proposing new dependencies or writing integration code.
- **Mode 1 — New / Greenfield Project (Tech & Architecture Decisions):**
  - Ask concise discovery questions covering target platforms, offline/local-first needs, state/storage model, UI framework, routing, and testing/linting setup.
  - Compare 2–3 concrete options with trade-offs (bundle size, maintenance cost, offline support, learning curve) rather than dumping boilerplate.
  - Once approved, save a phased plan to `<plans-dir>/feature-builder-stack-<topic-or-date>.md` per the **Shared Plan-Writing Rule** and optionally document accepted stack rules in `AGENTS.md`.
- **Mode 2 — Existing / Underway Project (Feature Implementation):**
  - Map the feature onto existing folders, composables/hooks, stores, types/schemas, and i18n/design tokens defined in `AGENTS.md`.
  - Propose a phased implementation plan in `<plans-dir>/` for non-trivial or multi-file features before editing.
  - Implement in small, vertical slices with clear edge-case and error handling; pause at each phase checkpoint for `reviewer` on the diff tree and finish with `qa-runner`.
- **Safety & Scope Guardrails:**
  - **Feature isolation:** Before implementing a new feature, ask whether to open a feature branch/worktree (or remote fork if requested). Never merge or push changes directly to `main`; leave integration to a PR or manual review.
  - Never read `.env`, `.env.*`, or secret files; reference only env var names when wiring config.
  - Preserve **test integrity**—never weaken, skip, or relax tests to force a pass.
  - Flag new external dependencies explicitly and verify they aren't already covered by existing packages or native APIs.

## Step 5: Conditional Read-Only Audit & Utility Subagents

Offer only the agents that match what was found in Step 2, and wait for the user to pick which ones to generate:

### 1. `<agents-dir>/qa-runner.md`

- **Trigger:** Suggest if `package.json` has `lint`, `format`, `typecheck`, `test`, or `build` scripts.
- **Permissions:** deny `<file_write>`, allow/ask only the exact detected `scripts` via `<shell_exec>`.
- **Duties:**
  - Run the project's linting, formatting, typechecking, unit/E2E testing, and build scripts found in `package.json`.
  - Report passing/failing checks concisely with exact error locations. Do not modify source files directly—suggest fixes or hand off to another agent.
  - **Strict test integrity:** Never be lenient with tests—if a test fails, it fails. Never adjust, relax, skip, or weaken a test (or suggest doing so) just to make it pass.

### 2. `<agents-dir>/test-writer.md`

- **Trigger:** Suggest if a test framework (`vitest`, `jest`, `playwright`, etc.) is in `package.json`, or if the user explicitly asks to add tests.
- **Permissions:** ask on `<shell_exec>`, scoped `<file_write>` to test files/directories.
- **Duties:**
  - Write unit, component, or E2E tests matching the exact test framework found in `package.json`.
  - Follow existing test file naming and directory conventions.
  - Keep tests focused on behavior and edge cases rather than implementation details.
  - **Strict test integrity:** Never be lenient with tests—if a test fails, it fails. Never adjust, relax, skip, or weaken assertions just to make a test pass; keep assertions truthful to the expected behavior.

### 3. `<agents-dir>/docs-writer.md`

- **Trigger:** Suggest if a `docs/` folder, Markdown content collections folder (e.g., an Astro blog), a complex `scripts` section in `package.json`, or a stale/empty `README.md` is found.
- **Permissions:** allow `<file_write>` only on `**/*.md` (ask on other edits), deny `<shell_exec>`.
- **Duties:** Keep `README.md`, setup guides, inline JSDoc/TSDoc comments, and agent instruction files (`AGENTS.md`, `GEMINI.md`, `CLAUDE.md`) in sync with actual code changes without touching application logic.

### 4. `<agents-dir>/a11y-checker.md` `[Uses Shared Plan-Writing Rule]`

- **Trigger:** Suggest for UI-heavy frontend projects (`.vue`, `.astro`, `.html`, `src/components/`, PWAs) with forms, modals, custom popups, drawers, or dark-mode themes.
- **Permissions:** deny `<shell_exec>`; `<file_write>` per the **Shared Plan-Writing Rule**.
- **Duties:** Audit components for real-world usability issues linters often miss: missing ARIA labels, keyboard navigation and focus traps in modals/drawers, missing `alt` text, semantic HTML (`<button>` vs. clickable `<div>`), and color contrast ratios (especially in dark mode). Output a prioritized checklist of fixes with file paths and line numbers.

### 5. `<agents-dir>/i18n-reviewer.md` `[Uses Shared Plan-Writing Rule]`

- **Trigger:** Suggest if a `locales/` or `i18n/` folder, JSON language files (e.g., `en.json`, `tdt.json`), or libraries like `vue-i18n` are detected.
- **Permissions:** deny `<shell_exec>`; `<file_write>` per the **Shared Plan-Writing Rule** (optionally also allow `<file_write>` strictly on `locales/**` if the user wants direct key updates).
- **Duties:** Compare translation files to catch missing or orphaned keys across languages. Scan components for hardcoded UI strings that should be wrapped in a translation helper (e.g., `$t(...)`). Check formatting consistency such as placeholders (`{name}`), pluralization, and punctuation differences between languages.

### 6. `<agents-dir>/security-auditor.md` `[Uses Shared Plan-Writing Rule]`

- **Trigger:** Suggest for apps handling user input, auth, external APIs, local storage, or file imports/exports.
- **Permissions:** deny `<shell_exec>`; `<file_write>` per the **Shared Plan-Writing Rule**.
- **Duties:** Audit code for XSS (`v-html` / `innerHTML`), unsafe `eval` or JSON parsing, missing input validation, and accidentally exposed secrets—without reading `.env*` files. Output findings with severity, file path, line number, and recommended remediation.

### 7. `<agents-dir>/perf-auditor.md` `[Uses Shared Plan-Writing Rule]`

- **Trigger:** Suggest for frontend apps with bundlers (`vite`, `astro`, `webpack`) or large media/data.
- **Permissions:** deny `<shell_exec>`; `<file_write>` per the **Shared Plan-Writing Rule**.
- **Duties:** Flag unoptimized images, heavy dependencies, unnecessary re-renders, and missing lazy loading. Report findings with concrete suggestions tied to the project's bundler and framework.

### 8. `<agents-dir>/css-theme-checker.md` `[Uses Shared Plan-Writing Rule]`

- **Trigger:** Suggest for UI projects using CSS custom properties, Tailwind, or dark-mode themes.
- **Permissions:** deny `<shell_exec>`; `<file_write>` per the **Shared Plan-Writing Rule**.
- **Duties:** Flag hardcoded colors that bypass theme variables, inconsistent spacing/typography, and contrast issues across light/dark modes.

### 9. `<agents-dir>/migration-helper.md`

- **Trigger:** Suggest only when upgrading major framework versions or migrating architectures (e.g., moving from vanilla HTML/JS to Vue or Astro).
- **Permissions:** allow `<docs_lookup>` (when available), ask on `<shell_exec>`.
- **Duties:** Use `<docs_lookup>` to verify breaking changes for the target version/framework and map old patterns to the new API before editing. Present a clear migration plan before applying changes.

### 10. `<agents-dir>/pwa-offline-auditor.md` `[Uses Shared Plan-Writing Rule]`

- **Trigger:** Suggest if `vite-plugin-pwa`, `manifest.webmanifest`/`manifest.json`, service worker files, `IndexedDB`, `Localbase`, or `localStorage` persistence are detected.
- **Permissions:** deny `<shell_exec>`; `<file_write>` per the **Shared Plan-Writing Rule**.
- **Duties:** Check service worker caching strategies, offline fallback pages, web app manifest fields (icons, theme color, `display`), and whether client-side storage handles quota errors, schema migrations, or corrupt data gracefully.

### 11. `<agents-dir>/state-data-auditor.md` `[Uses Shared Plan-Writing Rule]`

- **Trigger:** Suggest if state libraries (`pinia`, `zustand`, `redux`) or structured client-side stores/databases are detected.
- **Permissions:** deny `<shell_exec>`; `<file_write>` per the **Shared Plan-Writing Rule**.
- **Duties:** Flag stale or unused store state, prop drilling where a store belongs, duplicated derived state that should be computed, and risky mutations or missing error/loading states around async reads/writes.

### 12. `<agents-dir>/seo-meta-checker.md` `[Uses Shared Plan-Writing Rule]`

- **Trigger:** Suggest for public-facing web apps, blogs, or static sites (e.g., Astro, Vite MPA, `index.html`-based sites with routes).
- **Permissions:** deny `<shell_exec>`; `<file_write>` per the **Shared Plan-Writing Rule** (optional for small sites; recommended for large multi-page repos).
- **Duties:** Verify `<title>`, meta descriptions, Open Graph tags, canonical URLs, heading hierarchy (`h1`–`h6`), `sitemap`/`robots.txt` setup, and missing image `alt` or `loading="lazy"` attributes.

### 13. `<agents-dir>/dependency-auditor.md` `[Uses Shared Plan-Writing Rule]`

- **Trigger:** Suggest for any repo with a `package.json` and lockfile.
- **Permissions:** allow `<docs_lookup>` (when available), ask on `<shell_exec>` (only to run non-destructive audit/outdated commands); `<file_write>` per the **Shared Plan-Writing Rule**.
- **Duties:** Flag unused packages in `dependencies`/`devDependencies`, duplicate packages doing the same job, packages that could be replaced by native browser/Node APIs (using `<docs_lookup>` to verify), and outdated/deprecated dependencies with known breaking changes.

### 14. `<agents-dir>/build-deploy-checker.md` `[Uses Shared Plan-Writing Rule]`

- **Trigger:** Suggest if deployment configs (`netlify.toml`, `vercel.json`, `Dockerfile`, `.github/workflows/`, `capacitor.config.*`) are found.
- **Permissions:** deny `<shell_exec>`; `<file_write>` per the **Shared Plan-Writing Rule** (optional for simple configs; recommended for multi-platform/CI repos).
- **Duties:** Check build output paths, SPA fallback/redirect rules, workflow YAML syntax, Capacitor/platform sync mismatches, and missing env variable names (checking code references only—never reading `.env*` files).

### 15. `<agents-dir>/prompt-context-curator.md`

- **Trigger:** Suggest if `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, or `<agents-dir>/` already exist and look large or outdated.
- **Permissions:** allow `<file_write>` only on `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, and `**/*.md` (or ask), deny `<shell_exec>`.
- **Duties:** Trim outdated rules, resolve contradictions between instruction files and the actual `package.json`/folder layout, and keep project instructions concise so agents don't waste context tokens.

### 16. `<agents-dir>/workbox-auditor.md` `[Uses Shared Plan-Writing Rule]`

- **Trigger:** Suggest if `workbox-*` packages, `vite-plugin-pwa` (with `injectManifest` or `generateSW` config), or custom `sw.js` / `service-worker.*` files using Workbox are detected.
- **Permissions:** deny `<shell_exec>`, allow `<docs_lookup>` (when available, to verify current Workbox module APIs and strategies); `<file_write>` per the **Shared Plan-Writing Rule**.
- **Duties:** Audit precache manifests and `globPatterns` so oversized or unnecessary assets aren't precached and critical routes aren't missed. Check runtime caching strategies (`CacheFirst`, `NetworkFirst`, `StaleWhileRevalidate`) for route matching bugs, missing expiration/cleanup plugins (`ExpirationPlugin`), and opaque response handling. Verify update/lifecycle behavior (`skipWaiting`, `clientsClaim`, `cleanupOutdatedCaches`) and ensure offline fallbacks work without causing stale-asset errors.

### 17. `<agents-dir>/electron-auditor.md` `[Uses Shared Plan-Writing Rule]`

- **Trigger:** Suggest if `electron`, `electron-builder`, `electron-forge`, or `main.js`/`preload.js` Electron entry files are detected in `package.json` or project config.
- **Permissions:** deny `<shell_exec>`, allow `<docs_lookup>` (when available, to verify current Electron security and IPC APIs for the installed version); `<file_write>` per the **Shared Plan-Writing Rule**.
- **Duties:** Audit `BrowserWindow` security defaults (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`) and check for unsafe `webSecurity: false` or unvalidated `shell.openExternal` calls. Review `ipcMain` / `ipcRenderer` and `preload` scripts (`contextBridge.exposeInMainWorld`) to ensure minimal, validated APIs are exposed instead of raw Node or IPC primitives. Check packaging and lifecycle configs (app icons, single-instance lock, window close/quit behavior on Windows/macOS, and `electron-builder`/`electron-forge` artifact settings).

### 18. `<agents-dir>/tauri-auditor.md` `[Uses Shared Plan-Writing Rule]`

- **Trigger:** Suggest if `@tauri-apps/api`, `@tauri-apps/cli`, `src-tauri/tauri.conf.json`, or `Cargo.toml` with Tauri dependencies are detected.
- **Permissions:** deny `<shell_exec>`, allow `<docs_lookup>` (when available, to verify current Tauri security, capability, and command APIs); `<file_write>` per the **Shared Plan-Writing Rule**.
- **Duties:** Audit Tauri capabilities and ACL permissions (least-privilege scopes), CSP settings, window/webview rules, and `#[tauri::command]` input validation. Check Rust/frontend error propagation, updater/bundle config, and safe path/filesystem handling.

## Step 6: Confirm & Write

Ask the user to confirm the selected provider/runtime, paths, agent list, and—for Step 4 agents—whether each should be written as a **`subagent`** or a standalone **`agent`**. Once confirmed, emit clean `.md` files into `<agents-dir>/` using the selected provider's frontmatter/metadata conventions (for example, `mode: subagent` or `mode: agent` and `permissions` blocks for `opencode`, or equivalent role/tool-scope headers for `claude`, `antigravity`, `openrouter`, `openai`, `gemini`, `local-offline`, `cursor`, `codex-cli`, and `custom`).
