# Decisions log

- Scaffolded with create-next-app into a temp folder, moved up, removed the temp folder. Removed `cacheComponents`/`partialPrefetching` from next.config.ts (the scaffold default breaks `export const runtime`). Set TS target to ES2020 and `allowImportingTsExtensions` so the same `lib/*.ts` files run in Next and in Node scripts.
- Chinook licence: MIT (Copyright 2008-2024 Luis Rocha), so redistributing the data as parquet is fine. The licence text is kept at `public/data/LICENSE.txt`.
- This Chinook version has invoices from 2021 to 2025 (older versions: 2009 to 2013). Gold questions 6 and 30 use 2022 and 2024.
- `npm run data` loads the DuckDB sqlite extension from `scripts/raw/sqlite_scanner.duckdb_extension` because `INSTALL sqlite` failed over HTTP in this environment. The extension file is gitignored. Anyone re-running `npm run data` needs to put it there (or switch the line back to `INSTALL sqlite; LOAD sqlite;`).
- Node's TypeScript stripping does not allow constructor parameter properties, so error classes in `lib/llm.ts` use plain fields.
- Browser DB lockdown: `SET enable_external_access = false` blocked reading the uploaded CSV (both `read_csv_auto` and `insertCSVFromPath`). Chose to drop the setting and rely on the SQL guard (plan fallback). The guard rejects file readers and path-like strings; the browser sandbox limits the rest.
- DuckDB start is memoized (`openDb`) because React dev mode runs effects twice.
- Sample values in the prompt skip columns that identify people (names, addresses, phone, email, company, composer).
- Fonts: Instrument Serif (headline), Hanken Grotesk (text), JetBrains Mono (SQL). Palette is green-grey paper with a deep green accent, own look, not DiagramGen's blue.
- Eval run (one full run, no prompt changes after it): 82.5% right first try, 82.5% after auto-fix (33 of 40). The auto-fix loop only repairs queries that fail to run, and none failed, so repair added nothing. The 7 misses all ran but returned a different column shape or order (extra count column, name joined into one column, no tie-break). The strict comparison counts those as wrong on purpose. The plain-English failure reasons in `eval/results.json` were written by hand after reading each SQL; scores are untouched.
- Free model used for the whole run: gemini-flash-lite-latest (first in the chain, never needed a fallback).

## Needs the user

- **Vercel deploy not done.** `npx vercel deploy --prod --yes` was blocked by the permission classifier, so the site is not live yet. Still to do, in order: (1) run `npx vercel deploy --prod --yes` in this folder (or allow that command); (2) add the keys without printing them: `grep '^GEMINI_API_KEY=' .env.local | cut -d= -f2- | tr -d '\r\n' | npx vercel env add GEMINI_API_KEY production --sensitive` (same for `GROQ_API_KEY`); (3) redeploy; (4) replace `LIVE_URL` at the top of README.md with the production URL; (5) test 5 questions, a CSV upload, 375 px width and dark mode on the live URL.
