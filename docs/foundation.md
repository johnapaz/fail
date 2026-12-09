# FAIL foundation

## Product brief

Give an individual an appealing place to discover an unfamiliar but realistic opportunity, stop over-preparing, make the ask themselves, and remember the experience. A missing qualification or unclear invitation is a research clue, never an inferred yes. Acceptance, creative completion, finalist status and new connections are valuable without inflating the explicit rejection count.

First end-to-end path: choose one opportunity → read its dated sources and qualification → rate or shortlist → start a bounded preparation plan → make the actual ask outside FAIL → record the observed result → reflect privately. The dashboard emphasizes a next action and shows attempts, acceptances, unanswered requests, other achievements and deadlines.

## Decision record

- **Use a loopback-first, dependency-free web app.** Static HTML, CSS and ES modules with a small Node file server cost nothing to operate. IndexedDB provides a record-level async save path and transactional import; a per-record or per-form draft buffer protects recent edits without serializing the full Atlas while typing. Only five cards render and only expanded interiors construct controls. A heavier framework plus package and build maintenance did not earn its cost here. A server database and login would require public hosting and create more privacy and maintenance obligations, so they are not part of this build. The app starts empty, can load explicitly requested synthetic examples, and is configurable for independent use.
- **Treat Notion as the research source, not runtime storage.** Use validated, versioned JSON export/import with stable IDs and an optional flat CSV research exchange. Local participant assessments may override a mandatory criterion outcome only with explicit corresponding evidence; a score or discretionary label does not remove a formal hard gate. The app stays usable without Notion or any AI.
- **Keep timeboxes human controlled.** Defaults are 15, 30, 120, and 360 minutes; a special project requires an explicit budget, and configurable caps default to three regular asks and one special project. The timer shows when to decide and never extends a plan automatically. Editing, writing or finishing a draft isn't a submission.
- **Keep publication intent private.** Visibility and editorial state describe an intention or a story posted elsewhere. They have no publication side effect. A separately approved future workflow can export a handpicked reflection, minimize metadata and use a reviewed webpage update or established email provider. No site changes are implemented.

## Design

The app feels like a warm editorial notebook with a trailhead, a progression grid and category colors. Text accompanies every status; nothing important relies on color alone. Native fields, keyboard operability, visibly distinct focus, restrained motion, light/dark/system mode and one-column narrow layouts use platform conventions. Keep controls short and the main decision above the fold.

## Privacy and threat boundaries

The local server binds to IPv4 loopback, rejects other Host values and mutation methods, allows only named assets, and sends a same-origin Content Security Policy and no referrer. There is no external network request at app startup, background requests to Notion, or tracking. When someone deliberately follows an official source link, they leave the app. Imported text is rendered as text, and imported external links must be HTTP(S) without embedded credentials. A contract validation error blocks import before persistence.

Private means local to that browser profile, not end-to-end encrypted. Anyone with access to the unlocked profile, its backups or another process on that computer can potentially see the data. Use one tab when editing; there is no multi-tab conflict resolution. Do not share exports. Content is retained in browser storage until cleared. A personal machine and normal browser profile are the supported starting point; hosted deployment or authentication remains a separate decision.

## Scope boundaries and open choices

No public deployment, registration, application sending, Notion token handling, two-way sync, authentication, notifications, external email delivery, licensing decision or infrastructure changes. The private manual export/import path is the intended engineering-to-research handoff. Calendar timezone for date-only eligibility needs a future explicit setting if cross-timezone use warrants it. Timers are manually controlled, may include time away until paused, and are not reminders. Pre-release review should confirm the current visual direction, practical privacy workflow, exact Notion conversion on authorized private fixtures, and independent product acceptance.
