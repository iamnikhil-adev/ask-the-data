<!--
  Ask the Data — project README
  Visuals are maintained in docs/assets/.
-->

<div align="center">

# Ask the Data

### Ask questions in plain English. Get SQL, results, and a chart.

<p>
  <a href="https://ask-the-data-omega.vercel.app"><strong>Live application ↗</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/iamnikhil-adev/ask-the-data">Source code</a>
</p>

<p>
  <img src="https://img.shields.io/badge/Next.js-16-111111?logo=next.js" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/React-19-149eca?logo=react" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript" alt="TypeScript" />
  <img src="https://img.shields.io/badge/DuckDB-WASM-fff000?logo=duckdb&logoColor=111111" alt="DuckDB WASM" />
  <img src="https://img.shields.io/badge/AI-Gemini%20%2B%20Groq-8b5cf6" alt="Gemini and Groq" />
  <a href="https://github.com/iamnikhil-adev/ask-the-data/actions/workflows/ci.yml"><img src="https://github.com/iamnikhil-adev/ask-the-data/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
</p>

<p>
  <em>A browser-first, AI-assisted analytics workspace for exploring structured data without writing SQL by hand.</em>
</p>

</div>

---

## ✦ See it in action

[**Open Ask the Data**](https://ask-the-data-omega.vercel.app) and try one of the suggested questions, or upload a CSV of your own.

![Ask the Data architecture](docs/assets/architecture.svg)

*The model writes the query; DuckDB-WASM executes it in the browser. Your uploaded CSV rows do not need to leave your device.*

## ✦ What is Ask the Data?

Ask the Data turns natural-language questions into executable, schema-aware SQL.

Instead of opening a database client and writing a query yourself, you can ask something like:

> Which 5 countries spent the most on rock music?

The application sends the question and relevant schema context to an AI model. The model returns structured JSON containing SQL, a short explanation, and a chart suggestion. A read-only SQL guard checks the generated query. DuckDB-WASM then executes it locally in your browser, and the application presents the answer as an editable SQL statement, a result table, and—when the data supports it—a chart.

You can also upload a CSV and ask questions about that file. The uploaded rows stay in your browser.

**The key design choice:** AI is responsible for translating intent into SQL; the browser-side analytical engine is responsible for actually running it.

## ✦ Features

| Capability | What it does |
|---|---|
| **Natural-language to SQL** | Turns plain-English questions into DuckDB SQL using the database schema and carefully structured prompts. |
| **Schema-aware generation** | Gives the model table names, column names, data types, row counts, and selected low-cardinality examples. |
| **In-browser SQL execution** | Runs queries with DuckDB-WASM in the browser instead of sending dataset rows to a remote database server. |
| **SQL safety guard** | Allows one read-only `SELECT` or `WITH` query and rejects write/admin statements, multiple statements, and file/network-reading patterns. |
| **Automatic repair** | Sends execution or guard errors back to the model and retries a failed query up to two times. |
| **Editable SQL** | Inspect, copy, edit, and manually run the generated SQL without asking the model again. |
| **Result table** | Displays up to 100 rows at a time, supports internal scrolling, and exports the returned result to CSV. |
| **Charts** | Automatically suggests a bar or line chart when the result contains suitable columns. |
| **Bring your own CSV** | Upload a CSV (up to 20 MB) and query it as the `uploaded` table. |
| **Schema explorer** | Expand the database panel to inspect available tables, columns, and row counts. |
| **Question history** | Keeps the last 10 questions in browser local storage so you can run them again. |
| **Light and dark themes** | Includes a persistent theme switch with an animated circular transition. |
| **Responsive interface** | Designed to work on narrow screens as well as desktop layouts, with reduced-motion support. |
| **Demo mode** | Without an AI key, the app still returns a clearly labelled fixed example so the interface can be explored. |

## ✦ How a question becomes an answer

![Ask the Data query lifecycle](docs/assets/query-lifecycle.svg)

1. **Ask.** Enter a question in everyday language or choose a suggested prompt.
2. **Add context.** The app builds a compact schema description with tables, columns, types, and row counts.
3. **Generate.** Gemini (and then Groq if configured) returns structured JSON containing SQL, an explanation, and a chart suggestion.
4. **Check.** The SQL guard validates the query on the server and again in the browser. Only one read-only `SELECT` or `WITH` statement is accepted.
5. **Execute.** DuckDB-WASM runs the query locally against the loaded Parquet tables or your uploaded CSV.
6. **Understand.** The result appears as a table and, where appropriate, a chart. If execution fails, the error is sent back for up to two repair attempts.

## ✦ Example questions

The built-in Chinook sample database supports questions across customers, music, playlists, employees, and invoices.

| Try asking | What it exercises |
|---|---|
| Which 5 countries spent the most on rock music? | Multi-table joins, filtering, aggregation, sorting |
| Who are the top 10 artists by revenue? | Joins and grouped revenue |
| How has monthly revenue changed over time? | Date functions and a time-series chart |
| Which genre has the longest tracks on average? | Joins and averages |
| Who is the top customer in each country? | Window functions and ranking |
| How many tracks are in each playlist? | Relational joins and counts |

The SQL is not hidden behind the answer: you can inspect it, copy it, change it, and run your own version.

## ✦ Accuracy: measured, not guessed

Ask the Data includes a repeatable evaluation set of **40 questions** with hand-written reference SQL. The evaluation uses the same schema construction, model prompt, provider chain, SQL guard, and repair logic as the application.

<div align="center">

# 82.5%

**First-try execution accuracy · 33 of 40 questions**

</div>

| Difficulty | Questions | First try | After repair |
|---|---:|---:|---:|
| Easy | 12 | **100%** | **100%** |
| Medium | 16 | **75%** | **75%** |
| Hard | 12 | **75%** | **75%** |
| **Overall** | **40** | **82.5%** | **82.5%** |

**Evaluation run:** 2 December 2026 · **Model used:** `gemini-flash-lite-latest` for all 40 questions.

The unchanged score after repair is intentional to report accurately: all seven incorrect answers executed successfully, so the repair loop—which only activates for a guard or execution failure—did not trigger. The misses were mostly result-shape differences (extra columns or combined names), plus a tie-break/order mismatch and a month-label mismatch. This is a small, task-specific benchmark over Chinook, not a claim of general text-to-SQL accuracy.

The detailed per-question results and failure notes are committed in [`eval/results.json`](eval/results.json); the gold questions are in [`eval/questions.json`](eval/questions.json).

## ✦ Data included

The default dataset is **Chinook**, a sample database representing a fictional digital music store. It contains **11 tables and 15,607 rows** in the committed Parquet files.

| Table | Rows | What it contains |
|---|---:|---|
| `track` | 3,503 | Tracks, durations, prices, and genre references |
| `playlist_track` | 8,715 | Playlist-to-track relationships |
| `invoice_line` | 2,240 | Purchased tracks and quantities |
| `invoice` | 412 | Invoice dates, billing locations, and totals |
| `album` | 347 | Album titles and artist references |
| `artist` | 275 | Artist names |
| `customer` | 59 | Customer records |
| `genre` | 25 | Music genres |
| `playlist` | 18 | Playlist names |
| `employee` | 8 | Employee and reporting relationships |
| `media_type` | 5 | Track media formats |

The dataset is pre-converted to Parquet and committed under [`public/data/`](public/data/), so a normal local run does not need to download or rebuild the source database.

Chinook's original data licence is included at [`public/data/LICENSE.txt`](public/data/LICENSE.txt). That licence applies to the sample dataset; it should not be confused with a licence for this application's source code.

## ✦ Privacy and safety

Ask the Data is designed to keep uploaded data local.

- **CSV rows stay in the browser.** The file is read and queried by DuckDB-WASM; the raw CSV contents are not sent to the AI endpoint.
- **Schema is sent instead of rows.** By default, the model receives the uploaded table's column names and data types.
- **Example values are optional.** The checkbox can include up to five distinct example values per eligible text column to improve filtering. Columns that look like personal identifiers—such as names, addresses, phone numbers, email addresses, birth dates, company names, and composers—are excluded by the schema helper.
- **API keys stay server-side.** Gemini and Groq keys are read by the Next.js API route, not exposed in client-side code.
- **Generated SQL is restricted.** The guard rejects non-read-only statements, multiple statements, and known file/network-reading functions or path-like literals. The query is checked before it is returned and before it is executed.

The guard is a defence-in-depth check, not a formal SQL sandbox or a guarantee that an LLM will always produce correct SQL. DuckDB-WASM also runs inside the browser's execution environment. Review generated SQL before using it for anything important.

## ✦ Technology

| Layer | Technologies |
|---|---|
| Application | Next.js 16, React 19, TypeScript |
| Styling | Tailwind CSS 4, custom CSS variables |
| Interaction and motion | Motion, GSAP, ScrollTrigger |
| Charts and icons | Recharts, Lucide React |
| Browser analytics engine | DuckDB-WASM |
| Local evaluation/data tooling | DuckDB Node API |
| Language models | Gemini API, Groq API |
| Data format | Parquet, CSV |
| Tests | Node.js built-in test runner |
| Deployment | Vercel |

## ✦ Project structure

```text
ask-the-data/
├── app/
│   ├── api/sql/route.ts       # Validated AI SQL endpoint
│   ├── globals.css            # Theme tokens and global styles
│   ├── layout.tsx             # Fonts, metadata, pre-paint theme
│   └── page.tsx               # Main page composition
├── components/
│   ├── App.tsx                # Main interactive workspace
│   ├── Accuracy.tsx           # Evaluation results section
│   ├── QueryStory.tsx         # Animated query walkthrough
│   ├── ResultChart.tsx        # Bar and line charts
│   ├── ResultTable.tsx        # Results and CSV export
│   ├── SchemaPanel.tsx        # Database schema explorer
│   ├── SqlBox.tsx             # Editable, highlighted SQL
│   └── CountUp.tsx            # Animated accuracy counter
├── docs/assets/
│   ├── architecture.svg       # System architecture visual
│   └── query-lifecycle.svg    # Query lifecycle visual
├── eval/
│   ├── questions.json         # 40 hand-written benchmark questions
│   └── results.json           # Recorded evaluation output
├── lib/
│   ├── compare.ts             # Result-set comparison for evaluation
│   ├── db.ts                  # Browser DuckDB-WASM and CSV loading
│   ├── guard.ts               # Read-only SQL validation
│   ├── llm.ts                 # Gemini/Groq provider chain
│   ├── prompt.ts               # System prompt and examples
│   └── schema.ts              # Schema context builder
├── public/data/
│   ├── *.parquet               # Chinook tables
│   └── manifest.json          # Table metadata
├── scripts/
│   ├── build-data.ts          # Chinook to Parquet conversion
│   └── eval.ts                # 40-question evaluation runner
├── NOTES.md                   # Implementation decisions
├── PLAN.md                    # Original build plan
└── package.json
```

## ✦ Run it locally

### Requirements

- Node.js **22 or later**
- npm
- Gemini and/or Groq API key for live AI generation (optional for demo mode)

### 1. Clone and install

```bash
git clone https://github.com/iamnikhil-adev/ask-the-data.git
cd ask-the-data
npm install
```

### 2. Configure model access (optional)

Create a `.env.local` file in the project root:

```dotenv
GEMINI_API_KEY=your_gemini_api_key
GROQ_API_KEY=your_groq_api_key

# Optional model overrides
# GEMINI_MODEL=gemini-flash-lite-latest,gemini-flash-latest
# GROQ_MODEL=openai/gpt-oss-120b

# Optional daily request cap (default: 400)
# DAILY_LIMIT=400
```

At least one provider key is needed for live AI-generated queries. If neither key is present, the app uses its fixed demo response. Keep `.env.local` private and never commit API keys.

### 3. Start the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The committed Parquet files are loaded automatically in the browser. You do **not** need to run the data-generation script for a standard development session.

### 4. Run tests

```bash
npm test
```

The test suite covers SQL guard behaviour and result comparison logic.

### 5. Run the evaluation

To verify the 40 reference SQL queries against the local Parquet data without calling an AI provider:

```bash
node scripts/eval.ts --gold
```

To run the full model evaluation and rewrite `eval/results.json`:

```bash
npm run eval
```

The full evaluation makes model API calls (and can consume provider quota). It uses the configured keys and the same provider chain as the app.

### Optional: rebuild the Chinook Parquet files

The `npm run data` script expects the original Chinook SQLite file at `scripts/raw/chinook.sqlite` and the DuckDB SQLite scanner extension at `scripts/raw/sqlite_scanner.duckdb_extension`. The `scripts/raw/` directory is intentionally gitignored; these files are not bundled. Read [`NOTES.md`](NOTES.md) before rebuilding the committed data.

## ✦ Configuration and operational limits

| Setting / behaviour | Current value |
|---|---|
| Question length | 1–500 characters |
| Schema context | Up to 12,000 characters |
| CSV upload size | 20 MB maximum |
| Query result cap | 1,000 rows |
| Rows initially displayed | 100 |
| Chart input | Up to the first 30 result rows |
| Automatic SQL repairs | Up to 2 retries |
| Recent question history | 10 questions, stored locally |
| Provider request timeout | 15 seconds per attempt |
| Per-IP request guard | More than 10 requests per rolling 10 minutes is rate-limited |
| Default daily AI request cap | 400 |
| AI provider order | Configured Gemini models, then Groq |

The request counters are in-memory safeguards. They reset when the server process or serverless instance is replaced; they are not a distributed quota system.

## ✦ Known limitations

- The bundled database is a sample music-store dataset, not a connector to an arbitrary remote SQL database.
- User-provided data is currently supported through CSV upload only.
- Large or complex CSV files may be slower depending on the visitor's device memory and browser.
- Query results are capped at 1,000 rows; the table initially shows 100.
- Charts are limited to bar and line charts and are hidden when the suggested columns are missing or unsuitable.
- The language model can misunderstand ambiguous questions or return a query with the wrong result shape even when the SQL executes successfully.
- The evaluation covers 40 questions on Chinook only; results should not be generalized to other schemas or datasets.
- Rate and daily caps are process-local in-memory controls, not persistent global accounting.

## ✦ CI

Every push to `main` and every pull request targeting `main` runs the GitHub Actions workflow:

1. Install dependencies with `npm ci`.
2. Run `npm test`.
3. Build the production application with `npm run build`.

[View workflow runs](https://github.com/iamnikhil-adev/ask-the-data/actions/workflows/ci.yml).

## ✦ Releases and packages

There is no tagged GitHub release or downloadable application binary published yet. The source of truth is the `main` branch; GitHub's standard source-code archives are available from the [repository page](https://github.com/iamnikhil-adev/ask-the-data).

Ask the Data is a complete Next.js application, not a reusable JavaScript library or SDK. Its `package.json` is marked `private`, so it is not intended to be installed from npm. To run it, clone the repository and follow the local setup steps above.

## ✦ Licensing notes

No project-wide source-code licence is declared at this time. The bundled Chinook dataset carries its own MIT licence in [`public/data/LICENSE.txt`](public/data/LICENSE.txt). The copied CountUp component also retains its upstream React Bits licence notice in [`components/CountUp.tsx`](components/CountUp.tsx). These component and dataset notices are separate from the application's own source-code licensing.

## ✦ Author

**Nikhil Chandwani** — creator and sole author of Ask the Data.

- GitHub: [@iamnikhil-adev](https://github.com/iamnikhil-adev)
- LinkedIn: [Nikhil Chandwani](https://www.linkedin.com/in/nikhil-chandwani/)

---

<div align="center">

**Ask better questions. Understand your data.**

[Launch Ask the Data ↗](https://ask-the-data-omega.vercel.app)

</div>
