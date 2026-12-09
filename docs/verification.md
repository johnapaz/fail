# Local verification

## Quick checks

`npm test` runs the built-in Node test suite without npm dependencies. It checks the frozen v1 schema, 22/100/1,000 synthetic records, eligibility and hard gates, date and URL validation, ID uniqueness, preservation on merge, timer arithmetic and caps, outcome counting, flat CSV roundtrip and spreadsheet-formula protection, and the loopback server's static routes and headers.

To review the working app: start it with `npm start`, open the loopback URL, and load 22 records from Settings. In the Atlas find a card, open its details, add a rating and feedback, shortlist it, and start a 15-minute preparation plan. Pause the timer and record that you made the ask. Set the outcome to Unanswered and check the rejection total is zero; change it to Explicit rejection and check the total is one. Add a reflection, reload, and confirm that the data is still present. Save a backup and restore it into a second browser profile. Use only fictional data during review.

The optional `node scripts/browser-check.mjs` uses an independently installed Playwright and Chromium, not runtime dependencies. Use `FAIL_PLAYWRIGHT` if the driver is not in Node's normal module lookup. Set `FAIL_CHROMIUM` for a separately installed browser and `FAIL_PERF_ENFORCE=1` to enforce the smoke budgets. The script starts its own loopback server, probes responsive layout and uses new browser contexts with synthetic data. In the packaged Chromium validation harness, `FAIL_CHROMIUM_SUPPORT` points to the module supplying that package's sandbox arguments.

## Recorded smoke measurement

Linux validation environment, 9 visible logical CPUs, headless Chromium 158.0.8127.0, Node 24.22.3. A single automated observation per synthetic dataset, including automation and browser scheduling, rounded to milliseconds. Initial atlas reload was measured at 393 CSS px; actions at 1440 CSS px after viewport checks. The persistence number includes the 350 ms feedback debounce and polling for save confirmation. This is a baseline, not a percentile or promised device performance.

| Synthetic rows | Atlas reload | Filter | Expand via keyboard | Set rating | Feedback fill and readback | Feedback persistence |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 22 | 79 ms | 18 ms | 47 ms | 6 ms | 13 ms | 789 ms |
| 100 | 71 ms | 16 ms | 44 ms | 6 ms | 10 ms | 951 ms |
| 1,000 | 123 ms | 14 ms | 40 ms | 5 ms | 9 ms | 790 ms |
| Local smoke budget | 1,500 ms | 180 ms | 180 ms | 240 ms | 240 ms | 1,500 ms |

Only five cards were mounted at a time; unexpanded cards had no feedback fields. Ratings and text survived reload. No page errors, off-origin requests, or horizontal overflow at 320, 393, 768, or 1440 CSS px were observed with reduced motion. The test exercised a native keyboard disclosure. Separate end-to-end smoke covered the manually recorded ask, rejection counter rules, reflection, and private restore. No physical Fold, screen-reader certification, or full browser-throughput benchmark was performed. Visual review, real private Atlas conversion, and additional browser coverage remain separate acceptance checks.
