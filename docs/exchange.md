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
