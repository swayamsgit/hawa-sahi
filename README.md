# Hawa Sahi (हवा सही)

PromptWars Challenge 06, Urban Air Quality Assistant.

Live app (no login): https://hawa-sahi.pages.dev/

A family types its actual day in English or Hinglish. Hawa Sahi hands the same day back, rebuilt around today's air quality band, with a one-line reason and a source for every change.

## What it does

- Reads a plain-words routine into timed activities, for example "shaam 5 baje kids ka cricket park mein". A built-in reader always works. Optional Gemini reading is available when the server has a key.
- Takes today's National AQI band from the user (a band, plus optionally the number, source and time). The app shows it as the user's own entry and says Hawa Sahi has not verified it. The sample day is labelled "Illustrative sample. Not a live reading."
- Replans the day: MOVED, SWAPPED, TRIMMED, KEPT or LOCKED, each with a reason and a source tag (S1 to S3).
- "I can't change this" locks an activity. The plan rebuilds around it and keeps your edits.
- Household constraints are set up front: vulnerable members, work from home possible, metro or bus available, cooking on wood, coal, dung or kerosene. These stop it from suggesting something the family cannot do.
- Keeps **exposure** (what the family breathes) separate from **emissions** (what the family puts out). The summary counts them separately and says staying indoors changes exposure, not the city's pollution.
- Shows indoor-air advice taken from the advisories.

## What it does not do

- The plan's band is always chosen by the user (from CPCB or any source they trust). The app never sets it for them.
- The Now page separately fetches a modelled US AQI for a place (Open-Meteo, Copernicus CAMS model, grid cell, US EPA scale), with the data's own timestamp. This is not a CPCB station reading and is not India's National AQI. It is never converted and never changes the plan's band.
- It gives no health score. The plan summary shows counts of choices only.
- It is general guidance, not medical advice.
- The Hinglish keyword reader is not exhaustive. The user can fix anything it gets wrong in the "How I read your day" rows.

## Sources

- S1: Delhi AQI health advisory, https://aqi.delhi.gov.in/health
- S2: NCDC advisory on air pollution and health, https://ncdc.mohfw.gov.in/uploads/pdf/air6.pdf
- S3: WHO, household air pollution and health, https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health

The rules in `src/planner/replan.ts` are written from these: category advice, avoiding morning and late-evening hours, ventilating between 12 and 4, wet mopping, no incense or coils in closed rooms, N95 or N99 masks as optional and fit-dependent, clean cooking fuels.

## How the GenAI layer works

- Gemini only reads and rewords. It never chooses the band, writes numbers or decides what to change. The advisory rules do that.
- Two jobs: (1) turn the routine text into timed activities, (2) reword each explanation in the family's own voice.
- The browser calls same-origin `/api/status`, `/api/read` and `/api/explain`. The key lives only on the server as the `GEMINI_API_KEY` secret. No key is typed into or stored by the page.
- The server uses fixed prompts, treats the routine as data, caps the request body at 8 KB, requires a JSON content type, checks that the request Origin matches the host (a malformed Origin is refused), validates every field against a fixed schema, repeats are dropped only when the minute and label are identical, and rejects any rewrite that changes a digit.
- Soft in-memory rate limits: 8 requests per IP per 10 minutes and 150 per day per server instance. These are not a hard global cap.
- If the key is missing, the quota is used up or a call fails, the app falls back to the built-in reader and says so.
- Model: `gemini-3.5-flash-lite`. The Gemini API free tier may use submitted text to improve Google's products, and the page says this next to the toggle. The deployment uses a key on a project with no billing account.

## Prompt design (real prompts, `worker/handler.mjs`)

Two fixed prompts, both asking for JSON only and treating user text as data.

1. Read the routine. Example input: `shaam 5 baje kids ka cricket park mein`. The prompt gives the allowed categories and travel modes, says "Do not invent activities, times or numbers", and wraps the routine between `<<<ROUTINE` and `ROUTINE>>>` markers. Expected output: `[{"time":"17:00","text":"kids ka cricket park mein","cat":"outdoor","mode":"none","locked":false}]`. The server validates every field against a fixed schema.
2. Reword explanations. The prompt asks for a calm-neighbour tone in the language style of a short family sample, "Do not add facts, numbers, medical claims or guarantees", and returns `{"id","why"}` per item. The server rejects a rewrite that changes a digit.

The advisory rules, not the model, decide what moves.

## Location

On open, the app asks the browser for the device location (the browser's own permission prompt; the browser may use its location service). If allowed, the Now page loads that spot, labelled with rounded coordinates (about 1 km). If denied, unavailable or timed out, it uses the last city saved on the device, or asks the user to type a city. Coordinates are sent only to Open-Meteo to get the data and are not stored.

## Run it

Needs Node 20 or newer.

```
npm install
npm run build        # writes dist/
GEMINI_API_KEY=your_key npm start   # local server on http://localhost:8788; omit the key to run with AI off
```

## Tests and checks

```
npm test            # 109 tests, no network, about a second
npm run typecheck   # tsc --noEmit, strict plus noUnusedLocals, noUnusedParameters, noImplicitReturns
npm run format:check  # Prettier (npm run format fixes)
npm run check       # typecheck, format check, tests and a production build
npm run coverage    # same tests with Node's built-in coverage
```

- `test/engine.test.mjs`: the rules engine. Every AQI band edge, the Hinglish reader (am/pm, day words, splitting, guessed times), every activity category at every band, vulnerable and biomass households, locks never moving, batching of errands, and invariants checked over all 6 bands and 4 household types (every row has a reason and a known source, input is never mutated).
- `test/worker.test.mjs`: the Gemini proxy with the model call stubbed. Origin and content-type checks, body size caps, rate limits and their reset, rejection of rewrites that change a digit, bad or empty model output returning a clean 502, the key only ever in a header, and the 404, 405, 413, 415, 429, 503 paths.
- `test/ai.test.mjs`: the browser client for the proxy, with `fetch` stubbed. Availability check, id and sort handling, and readable messages for server errors.
- `test/openMeteo.test.mjs`: shaping of the Open-Meteo air and weather responses (current hour window, missing values) and the two fetchers, with `fetch` stubbed.
- `test/storage.test.mjs`: the localStorage wrappers, including blocked or missing storage.
- `test/util.test.mjs`: time helpers, US AQI labels, the shared plan text and the .ics export (escaping, reminders, unique ids).
- `test/app.test.mjs`: server-renders the interface and checks the landmarks, skip link, labels, hidden decorative icons and safe external links.

Measured with `npm run coverage` on the engine, helpers, API client, Open-Meteo, storage and worker modules: 100% of lines and functions, about 95% of branches. The React components in `src/components`, `src/screens` and `src/hooks` are checked only by the render test above, not by browser tests, so interaction flows were checked by hand in a real browser.

## Deploy (Cloudflare Pages, free)

`dist/` is a Pages "advanced mode" bundle: `_worker.js` (bundled from `worker/handler.mjs` by `npm run build`) serves `/api/*` and static files. Upload the contents of `dist/` (direct upload or a zipped `dist`) to a Pages project, then add `GEMINI_API_KEY` as an encrypted secret and redeploy. Without the secret, `/api/status` returns `{"enabled":false}` and the app runs on the built-in reader.

## Layout

- `src/planner/`: the engine. No network, deterministic. `parse.ts` reads the routine, `classify.ts` guesses the activity type, `replan.ts` holds one rule per activity category, `advice.ts` has the home tips and plan summary, `bands.ts` has the CPCB bands and sources. `src/engine.ts` re-exports them as the one public entry point.
- `src/App.tsx`: wires the hooks to the screens. No logic of its own beyond routing between them.
- `src/screens/`: one component per page (Day, Now, Air, Plan, Home, Bands, Diary, About).
- `src/components/`: shared pieces (sidebar, ring, timeline, plan row, activity editor, plan actions, icons).
- `src/hooks/`: state with a single job each: `useDay` (routine, band, household, saved on device), `usePlanner` (activities, plan, AI rewrite), `useLiveAir` (city search and device location), `useDiary`, `useBandEntry`, `useNavigation`, `useAiAvailable`.
- `src/openMeteo.ts`, `src/ai.ts`, `src/storage.ts`, `src/browser.ts`: the outside world (network, localStorage, clipboard and downloads), each behind a small typed module.
- `src/constants.ts`, `src/types.ts`, `src/util.ts`, `src/cssVars.ts`: shared data, types and pure helpers. `src/style.css`: styles.
- `_worker.js`: Pages worker entry. `worker/handler.mjs`: the Gemini proxy, validation and rate limits as testable functions.
- `security-headers.mjs`: Content Security Policy and other response headers written to `dist/_headers` and mirrored by `serve.mjs`.
- `build.mjs`, `serve.mjs`, `index.html`: build and local server.
- `test/`: tests, one file per module group (see above).
- `.prettierrc.json`, `.editorconfig`, `tsconfig.json`, `.github/workflows/ci.yml`: formatting, type checking and CI settings.
- `src/fonts/`: Noto Serif Display and Noto Sans, self-hosted under the SIL Open Font License 1.1. License texts and copyright notices are in `src/fonts/OFL-NotoSans.txt` and `src/fonts/OFL-NotoSerifDisplay.txt`; see `src/fonts/FONTS.md`. The license covers the font files only.

## v6 additions

- **Now** page: live temperature, weather and a modelled air quality estimate for any city (Open-Meteo, CC BY 4.0, air quality from Copernicus CAMS). It is shown on the US AQI scale and is clearly marked as not India's CPCB National AQI. It is never used to set the plan's band.
- **Bands**, **Diary** (plans saved on-device) and **About** pages.
- Add the plan to a calendar (.ics with 10 minute reminders), share on WhatsApp, two more sample days.
- New body font (Atkinson Hyperlegible), small wind loading animation, sticky sidebar fix.

## Security and accessibility notes

- Static files are served with a Content Security Policy (scripts from the site only, connections only to the site and the three Open-Meteo hosts, no framing, no plugins), `nosniff`, no referrer, `X-Frame-Options: DENY` and a Permissions-Policy that allows only the geolocation prompt. API responses are uncached and `nosniff`. Upstream errors are never passed to the browser.
- The page has a skip link, a `main` landmark, a focus move to the page heading and a page title that change with each section, visible focus rings, contextual labels on the edit rows, hidden decorative icons, Escape to close the More sheet, and reduced-motion and forced-colors styles.
- Limits: the rate limits are per server instance, the Hinglish reader is keyword based, and the modelled US AQI is not India's National AQI.
