# Ask the Data

**Live: https://ask-the-data-omega.vercel.app**

Next.js, TypeScript, Tailwind, DuckDB-WASM, free Gemini and Groq models.

Ask a database a question in plain English. An AI writes the SQL, your browser runs it, and you get the SQL, a one-line explanation, a result table and a chart. You can also drop in your own CSV and ask about it.

## How it works

1. You type a question.
2. The server sends the AI the table and column names, row counts and a few example values (never the full data).
3. The AI replies with one SQL query, a one-sentence explanation and a chart suggestion, as JSON.
4. A safety check lets through only a single read-only `SELECT` or `WITH` query. Writes, file readers and web addresses are blocked.
5. DuckDB runs the query inside your browser, on the Chinook sample database (a fictional music store, 11 tables).
6. If the query fails, the error goes back to the AI for up to 2 retries ("auto-fixed" badge). You can also edit the SQL and run it yourself.

The model chain is Gemini Flash-Lite, then Gemini Flash, then Groq. Each is tried once with a 15 second timeout. Everything runs on free tiers, with a per-visitor and a daily limit.

## Accuracy

40 questions about Chinook, each with hand-written correct SQL. A question counts as right when the AI's query returns the same rows as the correct one (column names ignored, numbers rounded to 2 decimals, row order checked only when the correct SQL sorts). Results from one full run, no prompt tuning on these questions:

| Difficulty | Questions | Right first try | Right after auto-fix |
|---|---|---|---|
| Easy | 12 | 100% | 100% |
| Medium | 16 | 75% | 75% |
| Hard | 12 | 75% | 75% |
| **All** | **40** | **82.5%** | **82.5%** |

Auto-fix only repairs queries that fail to run. Every query in this run ran, so it added nothing here. All 7 misses ran fine but returned a different shape than the reference answer, for example:

- "Which artists have more than 10 albums?" also returned the album count as an extra column.
- "How many customers does each sales support agent look after?" joined first and last name into one column instead of two.
- "How many customers are there in each country, most first?" had no tie-break, so equal counts came back in a different order.

The strict comparison counts these as wrong on purpose. Per-question details are in `eval/results.json`.

## Privacy

Uploaded CSV files stay in your browser. The AI only gets column names and types. If you tick "Send example values to the AI", it also gets up to 5 example values per text column.

## Run it yourself

```
npm install
# .env.local with free keys: GEMINI_API_KEY=... and GROQ_API_KEY=...
npm run data    # rebuilds the parquet files (needs the Chinook SQLite file in scripts/raw, see NOTES.md)
npm run dev
npm test
npm run eval    # about 8 minutes, spends free-tier quota
```

Without keys the site runs in demo mode and returns one fixed example.

## Known limits

- The SQL guard is the only barrier for generated SQL. DuckDB's own file lock-down also blocks reading your uploaded CSV, so it is off. The browser sandbox limits the damage.
- Rate limits are kept in memory per server instance, so they reset on a cold start.
- The free models sometimes pick a different column layout than you expect. The SQL is editable for that reason.
- Only Chinook and one uploaded CSV at a time. CSVs up to 20 MB.
- Chinook is a sample database of a fictional music store (MIT licence, see `public/data/LICENSE.txt`).
