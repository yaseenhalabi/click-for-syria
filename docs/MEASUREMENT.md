# Five-minute delivery in 1.5.6 (schema 3)

Schema 3 replaces newly collected daily_summary events with action_summary events containing disjoint counts. Each nonempty date/release/environment bucket becomes eligible five minutes after its first action, or at UTC midnight if sooner. Closing removes the bucket before delivery; later actions start a new bucket. UUID/request identity survives retries. Queries deduplicate UUIDs then sum batches, never treat a batch as a person or a day. Observation dates remain coarse UTC dates, but arrivals can reveal approximate tool-use timing. No passive exposure, URLs, companies, message contents, exact action timestamps or extra permissions are added.

The visible feature is aggregate participation totals on clickforsyria.com, with a target of roughly 5–10 minutes while online and running. Actual delivery may be delayed by browser suspension, offline periods, provider ingestion or errors. The pending-data alarm is only armed for nonempty batches or retries; there is no heartbeat. Counts remain bounded per batch. Offline expiry and withdrawal behavior are retained.

This materially changes delivery timing, so notice 2026-12-08.3 requires fresh opt-in. Prior consent, pending buckets and behavior retries are invalidated; separately authorized feedback and user settings survive. Old releases continue daily uploads under their existing agreement. Schema-3 pilot tasks keep task definition prepare-action-1 and the same fields/meaning; queries explicitly accept both schemas. No synthetic telemetry is sent to production.

The Limited Use assessment below continues to apply only to deliberate tool operations. No remote browsing or exposure data is introduced. Chrome policy was rechecked December 8, 2026; this implementation assessment is not store approval.

## Historical schema-2 contract (1.5.0–1.5.5)

# Measurement contract, schemas 2 and 3

Defined before implementation on December 8, 2026. This replaces individual action uploads for newly consenting installations. Historical schema-less actions remain separate.

## Policy assessment

Official sources reviewed: https://developer.chrome.com/docs/webstore/program-policies/limited-use, https://developer.chrome.com/docs/webstore/program-policies/user-data-faq and https://developer.chrome.com/docs/webstore/program-policies/disclosure-requirements.

Limited Use permits necessary operational measurement of the disclosed single purpose. Its browsing restriction also applies to derived/aggregated data. Consent alone is insufficient. We therefore keep eligible encounters, visible notices, suppression, page dismissals and encounter funnels on-device under separate local-count consent. They are not necessary to transmit for the actual notice feature. There is no remote exposure denominator or automatic measure of reminder disruption.

Explicit tool actions without company attribution support reliability and usability of the existing action-preparation feature. Optional pilot tasks measure that same feature when deliberately started. This is our implementation assessment, not a guarantee of store approval. No new permission, autocapture, replay, identify, person profiles, GeoIP enrichment, fingerprint or cross-product identifier is added.

## Metrics

All remote rows require fresh schema-2 usage consent. Feedback retains its separate explicit consent. All dates below are coarse UTC dates. Delivery necessarily exposes network address and arrival time to the processor; disabling GeoIP does not hide transport metadata.

| Metric / decision | Trigger and denominator | Minimum fields / limits |
| --- | --- | --- |
| Action preparation friction | Explicit detail open and preview request; counts of UI operations, not a conversion rate | Daily counts by release, schema, consent metadata and random installation ID; repeat opens included |
| Draft and copy reliability | Draft requests, copy attempts and successful copies; copy successes / copy attempts, with raw counts | Daily totals; requests are not sends; observed window may be partial |
| Report-route reliability | Report-open requests, link-copy attempts and successful copies | Daily totals; cannot verify destination loading or report submission |
| Action failures by release | Only clipboard_unavailable and draft_blocked from corresponding action paths | Daily code counts; no raw error text, stacks or site attribution |
| Repeat action-taking | Installations with draft/copy/report action on multiple observed dates / installations with any such action | Pseudonymous installation ID; not people, install census or overall retention; absent days unknown |
| Independent pilot preparation | First recorded independent task starts under this consent form the denominator, including incomplete/unknown attempts | Task ID, attempt ordinal, mode, revisions, software steps, reviewed confirmation and help-needed enum; no company, browsing details or free text |
| Guided task and retries | Separate started-attempt counts by mode and first/retry status | Never mix into first-independent target; start captured before any outcome |
| Usefulness / disruption | Explicit submitted rating/reason/text with its own survey consent | Separate submission identity; no installation or task identity; ratings are self-reports |
| Exposure / notice funnel | Eligible visible document, actual displayed notice, ordered details/preview/action in the same document | Local counts only, separate direct toolbar path; no histories uploaded |

Software preparation means a preview plus requested draft handoff or successful email copy, or a report destination request/successful report-link copy. The participant separately confirms reviewing the draft or understanding the destination, and reports help as none / some / unsure. The 80% target is first independent started attempts with software preparation, explicit review and self-reported no help. Show this as self-reported independent preparation, not researcher-observed success. Show numerator, denominator, unknown outcomes, retries and exclusions. Fewer than five eligible starts is insufficient evidence. Researcher-observed completion, pre-run installation failures, comprehension, sends, recipient responses and restored access remain outside instrumentation.

## Delivery, consent and retention

Daily buckets are partitioned by UTC observation date and the release at observation time. No partial-day uploads: seal a bucket after its date closes on the next worker wake (a pending-data alarm may wake it, but there is no heartbeat and no exact-time promise). One stable event UUID per sealed bucket; retries preserve event/request identity. No zero-day rows. Drop observations for already sealed dates after clock rollback. Buckets and queued behavior expire after seven days, with bounded release partitions and count limits. A capped summary is explicitly flagged. Late delivery uses the coarse observation date and original release.

Task snapshots are bounded cumulative revisions for one active task. First start is revision zero; outcome updates retain task identity. Queries select the latest revision, never sum revisions. A task can be ended incomplete; an unfinished start older than 24 hours is unknown/incomplete even if the extension never runs again. Local task state expires after 24 hours; task queue has the same seven-day retry limit. No text or browsing detail enters a task snapshot. Starting without consent remains usable locally and can never be backfilled after opt-in.

The old draft/copy event stream is stopped in the new release; newly authorized actions enter daily summaries only. Old consent and local-count consent do not authorize schema 2. Ordinary updates with unchanged notice preserve consent. Material changes bump the consent notice separately from schema and extension versions. Withdrawal clears daily buckets, pending task/behavior uploads and active analytics identity, preserves separately authorized feedback and unrelated settings, and does not claim deletion of received data.

The active account’s Billing / Compare plans confirmed the free plan and one-year event retention on December 8, 2026. Earlier deletion is by operator request, not by client withdrawal. Local expiry is not remote deletion. The free plan allows one project; only the production project is accessible, so separate-project live QA persistence is currently blocked. Developer/synthetic delivery must use a separate QA project. No synthetic records will be injected into participant results.

## Bounds and gaps

A maximum of 32 daily date/release/environment buckets and 100,000 increments per counter bounds storage. Excess buckets are dropped; capped counters are flagged. The queue holds 200 entries, prioritizes deliberate feedback and drops the oldest behavior when full. Offline expiry, capacity drops, absent consent and rejected requests all create unknown observation gaps. No delivery-completeness denominator is claimed. Local counts retain 30 America/Chicago dates; remote summaries use UTC dates. Do not join them as if they were the same windows.

Existing local-count preference remains as set. New funnel and distinct close/hide counts remain disabled until the user agrees to local measurement contract 2. Historic counts are not converted into new funnel stages. Expanded usage consent is 2026-12-08.2, measurement schema is 2, and release starts at 1.5.0; none substitutes for the others. A new release during an active task ends it incomplete under its original version, rather than blending steps across releases. Tasks expire locally after 24 hours; an earlier unfinalized remote start stays unknown.

## Live dashboard and verification

[Consented preparation, tasks and feedback](https://us.posthog.com/project/789561/dashboard/2454946), US project 789561. Canonical query definitions and descriptions are in `posthog-insights.json`; readable SQL is in `posthog-dashboard.sql`. All current metrics require schema 2, consent metadata and environment=pilot; task metrics also require task definition prepare-action-1. They do not filter extension versions. Unknown schemas, task definitions or missing consent/environment metadata appear in the coverage view but cannot enter current metrics. Historical schema-less individual actions remain separate. Old definitions are retained in `posthog-dashboard-legacy.sql` and `MEASUREMENT-1.4.7.md`.

| Insight | Purpose |
| --- | --- |
| 66axLY9w | Daily preparation, copies, report actions and sanitized failures by original release; capped rows visible |
| g3rzuDsm | Installations taking action on more than one observed UTC date, raw numerator/denominator and percentage |
| X4BNUUQj | Latest task revision; first/retry and independent/guided groups; software preparation, self-reported review/help, unknown/incomplete outcomes and 80% target |
| x84IUmuo | Voluntarily submitted usefulness ratings and reminder reasons; raw response counts |
| h2fuodQr | Private feedback text, separate submission identity; no behavioral join |
| rE91ttRi | Compatible and excluded schemas with explicit observation/delivery limitations |
| V1p6bYGE | Legacy individual draft/copy actions by release, including 1.4.7; never merged into schema-2 metrics |

All seven tiles were present after reloading the live dashboard on December 8, 2026. Updated queries ran without SQL errors. No new participant summaries/tasks had been received; the old 1.4.7 and 1.4.4 requests remained visible in the legacy tile. The old timestamp was correctly relabeled action time, not delivery receipt time. Obsolete browsing/onboarding charts remain removed, with historical events untouched.

Read-only SQL fixtures exercised the same task aggregation/filter expressions against inline rows: four final successes plus one unfinalized first independent start produced 4/5 (80%), including one compatible 1.5.1 record; duplicate start/final revisions counted once. Guided and retry groups remained separate. QA and schema 3 did not enter that denominator; the coverage expression flagged schema 3 while accepting 1.5.1/schema 2. A second fixture with four eligible starts displayed 4/4 (100%) and correctly labeled it insufficient evidence. These are query-calculation checks, not evidence of ingested QA data. The reproducible fixture generator is `scripts/dashboard-query-fixtures.py`.

Live QA read-back remains blocked: the authenticated free account permits one project and only the production project is available. No synthetic events were sent there. The exact packaged worker is tested using intercepted HTTP, including serialization across 25 concurrent tabs, consent, day closure, task snapshots and QA attribution. Before relying on participant results, use a separately configured QA project to ingest and read back daily_summary and pilot_task, then run these saved definitions with environment=qa in that project. HTTP acknowledgment alone is insufficient. Do not change production filters or enable extra collection to fill empty charts.

## Release maintenance

Keep production configuration in ignored `.env.local`. The worker reads the manifest version at runtime. Build only in the fixed Downloads checkout. A schema-compatible version bump needs no dashboard change; a material contract change needs a new consent version and compatibility review. A new task definition must be explicitly reviewed before adding it to the task query. Do not rerun archived dashboard provisioning, which restores obsolete browsing metrics. Package only committed source and matching dist, and test the exact ZIP as described in RELEASE.md.

The bundled privacy notice and store disclosure source reflect this contract. Updating these repository files does not publish the externally hosted website or submit store disclosure changes. Confirm the hosted notice matches before broader distribution.

## 1.5.1 metadata correction

The collection/consent contract is unchanged. New summaries/tasks include the explicit app marker, and only explicitly configured pilot distribution builds classify new activity as pilot. Development/ordinary builds use qa; invalid or missing environment disables remote delivery. Original queue/feedback retry classifications remain stable. See [public stats integration](PUBLIC-STATS-COMPATIBILITY.md) for the separate website query adaptation needed to count daily summaries.
