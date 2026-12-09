# FAIL

A private, local-first workspace for practicing small, brave asks. An explicit rejection advances the personal challenge; a yes and the good things that happen along the way are worth recording in their own right.

## Run locally

1. Use Node 22 or later. From this checkout, run `npm start`. No package installation or service setup is needed.
2. Open **http://127.0.0.1:4173** in one browser profile. Use that same host and port on later runs, or set `PORT` if necessary. The server listens only on this computer. Do not expose it to the internet.
3. Set your own challenge in Settings. Open the Atlas to add an opportunity, import records, or load 22, 100 or 1,000 synthetic examples. Nothing is loaded, sent or published automatically.
4. Open an opportunity. Review its eligibility, leave a rating, shortlist it, and set a timebox with the smallest viable ask. If you actually make the ask outside FAIL, record it, then capture the result and any reflection.

Run `npm test` for local, dependency-free tests. The optional real-browser check in [verification](docs/verification.md) uses an external browser driver, not an application dependency.

## Keep a backup

Settings offers a **full JSON backup** and a **research-only CSV**. JSON includes private notes and is not encrypted. Store it somewhere you control, and never commit or casually share it. A move to another browser, host or port is a move to another storage origin; export first and import the JSON in **Restore** mode. Confirm the preview and explicitly apply the restore. Clear site data only after checking your backup. Browser private mode and some browser cleanup settings can remove saved data.

**Merge** updates research by stable ID while retaining local review, private annotations and preparation, submissions, and replacement history. It keeps the current workspace profile and settings. **Restore** replaces the workspace as an explicit separate choice. CSV lacks the structure for a lossless backup. Import is validated before any write.

- [Product, technology, privacy and limits](docs/foundation.md)
- [Opportunity exchange schema and research handoff](docs/exchange.md)
- [Verification and operating budgets](docs/verification.md)

Not included: live Notion sync, hosted account/auth, cross-device replication, public journal/blog or newsletter, submission or recipient contact, portfolio/account crawl, explicit software license selection, or spending. The research source can be maintained separately and imported selectively. This initial build is intended for a personal review, not public deployment.
