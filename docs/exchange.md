# Opportunity Atlas exchange v1

The versioned contract is [opportunity-atlas.v1.schema.json](../contracts/opportunity-atlas.v1.schema.json). The smallest snapshot is `{"schemaVersion":1,"opportunities":[]}`. A full backup also retains `profile`, `config` and `journal`. UTF-8 JSON, ISO date or timestamp strings; IDs are stable, opaque strings. See [sample generator](../app/fixtures.mjs) for synthetic examples. No workspace-specific identifiers, names, or private examples belong in this repository.

An opportunity requires `id`, `title`, `organization`, `category`, `ask`, `outcome` (desired outcome, not an observed result), and `availability`. For uncertain data omit the relevant optional field; don't fabricate. Use `sources[].{url,label,verifiedAt,note}` for dated evidence. For formal assessments supply `eligibility:{kind:"formal",criteria:[{id,label,required,status,evidence,sourceUrl}],exceptionReason,rationale}`. Unknown mandatory requirements must remain unknown. A discretionary assessment uses `kind:"discretionary"` and explicitly supported `plausibility`; never generate a numerical score for it. Date fields end in `At` only where the schema says; notably `verifiedAt` is date-only. URL fields allow public HTTP(S) destinations only; evidence links aren't fetched by the app.

## Adapter boundary

Research stewardship owns published facts, sources, requirements, and verification. The participant owns feedback, ratings, bookmarks, disposition, preparation, submissions and private reflections. Use stable research IDs; validate any conversion before import. An import may update facts on exact ID match only. Matching records keep their local review (including an explicit eligibility reassessment in `review.eligibility`), started preparation, submission and history, including user-entered text. Conflicting title, source or URL on different IDs is not treated as permission to match; reconcile it manually. The Notion Atlas remains the research source until independent cutover. There is no live sync, credential requirement, automated transcription or export to GitHub.

| Source column or content | Exchange field |
| --- | --- |
| Opportunity, organization, lane | `title`, `organization`, `category` |
| What I want, desired outcome, why it fits | `ask`, `outcome`, `why` |
| Link, Verified, dated research provenance | `applicationUrl`, `verifiedAt`, `sources[]` |
| Eligibility and caveats, evidence | `requirements`, `eligibility` |
| Availability, deadline | `availability`, `deadline` |
| Interest rating, personal stretch, owner feedback | `review.interest`, `review.stretch`, `review.feedback` |
| Personal cutoff, timebox, minimum viable ask | `preparation.personalCutoff`, `preparation.budgetMinutes`, `preparation.minimum` |
| Submitted date and observed result | `submission.submittedAt`, `submission.outcome` |

Keep original feedback verbatim, including any truncated text. Do not map a tentative review disposition to submission or outcome. Produce exports only for the participant's private use; avoid employer/client links or confidential material. JSON is the lossless backup and restore format. CSV is a flat exchange for opportunity research fields only, not a journal or owner-review backup.

## Additive participant fields — My challenge iteration

The updated v1 reader accepts all previous v1 snapshots unchanged. The optional fields below belong to the participant and are not research imports:

- `review.committedAt`: ISO timestamp of an explicit commitment.
- `review.challengeSlot`: stable positive tile number.
- `config.cardSize`: `small`, `medium`, or `large` (the existing `view: "list"` remains independent).

The full JSON backup preserves these fields. The research CSV intentionally omits them. The merge workflow preserves an existing local review, including its slot, and local view preferences. Do not infer a commitment from a bookmark, shortlist or interest rating. Starting preparation or recording an already-sent ask allocates a tile for older workflows. Older snapshots containing actual preparation or submissions display those records as legacy commitments.

The board starts with the configured ask goal of numbered dotted slots. Adding an ask to My challenge occupies an unused slot without recording a sent ask or response. Existing explicit slot numbers remain fixed; if an import contains duplicate slot numbers, the earliest recorded commitment (ID as a deterministic tie-break) gets the requested number and the others fill free slots. Release an unused commitment to return its square to dotted; keep historical tiles for actual preparation, submissions, and replacements. If commitments exceed the goal, show additional pages of up to 100 slots. Every recorded sent ask advances the participation goal, regardless of observed outcome. Rejection remains a separate outcome count; silence is not rejection. The historical config key `rejectionTarget` is retained for compatibility and is now displayed as Ask goal.

Older strict v1 readers may reject the new optional fields. Do not overwrite a full backup or discard participant state to make it fit an older reader; use the updated application for full restore and the existing research-only CSV/JSON format for stewardship exchange. No data migration or external service is required for existing snapshots.

The optional display configuration also supports `config.view: "carousel"` and `config.gridColumns: 0 | 2 | 3 | 4 | 5` (0 means responsive automatic columns). The synthetic `demo-` ID namespace is reserved for demo records; demo progress is displayed separately from real asks. Loading examples seeds a status board only if the demo collection has no prior preparation or submissions. No changes to existing research CSV columns.
