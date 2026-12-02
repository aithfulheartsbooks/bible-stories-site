# Core Web Vitals rules for bible-stories-site

Use these rules for any Core Web Vitals, LCP, INP, CLS, or page-experience work on faithfulheartsbooks.com / this repo. Measure first. Do not claim a CWV win, regression, pass, or fail without runtime evidence.

## Do not claim without evidence

- If only source code is available, list likely causes as hypotheses. Do not claim that LCP, INP, or CLS is failing, passing, improved, or worse.
- A green local run is not a field win. CrUX and first-party RUM need a new window of real visits after deploy; do not claim an immediate field improvement.
- Treat missing CrUX data as **unavailable**, never as passing. Localhost, staging, new, and low-traffic routes often have no CrUX record.
- Prefer page-level CrUX for the audited URL. If only origin-level data exists, label it as origin scope; it is context, not proof for that route.
- Keep phone and desktop data separate. Do not combine form factors.
- Do not compare a single local trace to the CrUX p75, or claim the two should match.
- Use metric values as evidence. A Lighthouse score is a diagnostic summary whose weighting can change between versions; it is not the CWV result.
- A `PerformanceObserver` result from one browser session is lab data, not field data.

## Targets (75th percentile)

Google measures at the **75th percentile** — 75% of page visits must meet "Good."

| Metric | Measures | Good | Needs work | Poor |
|--------|----------|------|------------|------|
| **LCP** | Loading (largest visible element) | ≤ 2.5s | 2.5s – 4s | > 4s |
| **INP** | Interactivity | ≤ 200ms | 200ms – 500ms | > 500ms |
| **CLS** | Visual stability | ≤ 0.1 | 0.1 – 0.25 | > 0.25 |

## How to measure

Keep evidence types separate:

| Evidence | What it is | Use it to |
|----------|------------|-----------|
| CrUX field data | Real Chrome users, usually a rolling 28-day window | Decide whether users have a CWV problem |
| First-party RUM | The site's own user sessions | Segment production experience |
| DevTools performance trace | One observed session under stated conditions | Find LCP, INP, CLS, network, and main-thread causes |
| Lighthouse lab run | A controlled synthetic navigation | Reproduce load problems and catch regressions |
| Static code inspection | Inferences from source | Form hypotheses when a page cannot run |

Preferred sequence when a runnable URL is available:

1. Check page-level CrUX p75, with a clearly labeled origin fallback when page data is unavailable.
2. Record a browser performance trace under stated conditions (mobile by default for a public-site audit). With Chrome DevTools MCP, a trace summary may include CrUX next to lab metrics — record whether field scope is URL or origin.
3. Analyze only the insights tied to the failing metric, then inspect the implicated code and resources.
4. Re-run equivalent lab measurements after the fix. Do not claim a field win from that lab re-run.

If Chrome DevTools MCP is unavailable, use the first option that works; do not block the audit on optional setup:

1. Lighthouse CLI against the runnable URL (keep JSON for comparison; do not install a permanent dependency unless the owner wants one).
2. PageSpeed Insights web UI for a public URL (lab diagnostics plus any available CrUX).
3. CrUX Vis for history when the URL or origin is eligible.
4. CrUX API or History API for automation — free, but needs a Google Cloud API key. Do not make a key a prerequisite for an ordinary audit.
5. If nothing can run, label every finding as a hypothesis and name the exact measurement needed to verify it.

For a headline lab metric, run at least three equivalent navigations and report the median plus range. Record conditions with the result: final URL and page state, tool version, viewport or form factor, CPU and network throttling, cold or warm cache, and auth or consent state.

Repo work for this site runs in Cursor cloud agents. Put measurement evidence in the agent report; do not invent rankings or CWV numbers.

## Lab vs field

| Field | Lab | Interpretation |
|-------|-----|----------------|
| Poor | Poor | Reproducible user problem; trace and fix the dominant bottleneck |
| Poor | Good | Local run missed real-user conditions; test representative devices, routes, cache states, and interactions |
| Good | Poor | The synthetic cold/throttled case is fragile; do not claim users are currently failing |
| Unavailable | Any | Use lab data for diagnosis; do not call the field result a pass |

## Audit output

Start with an evidence table:

| Signal | Scope and conditions | Baseline | After | Source |
|--------|----------------------|----------|-------|--------|
| LCP | URL, phone, p75/28 days | … | Pending field window | CrUX |
| LCP | URL, mobile lab, cold cache, median of 3 | … | … | DevTools trace or Lighthouse |

Then separate: measured failures; trace-backed causes; source-code hypotheses; fixes made or recommended; verification status and remaining uncertainty.

Adapted from addyosmani/web-quality-skills/core-web-vitals (skills.sh), MIT. The MIT license text is in `../licenses/web-quality-skills-LICENSE`.
