# Pilot measurement

Version 1.3.0 uses PostHog Cloud FREE for optional behavioral events and deliberately submitted feedback. The website has no behavioral tracking or visit-to-install funnel. Its retired `/api/track` returns 410; `/api/feedback` only forwards explicit validated feedback. No custom analytics database is used.

## Account and event contract

Project 789561 is in US Cloud. On December 4, the actual billing UI showed the capped free plan, no credit card, 1 million analytics events and 1,500 survey responses per monthly cycle. Paid add-ons and trials were unavailable without upgrading. Autocapture, heatmaps, web vitals and session replay were disabled during onboarding. Discard client IP data is enabled; each payload also disables GeoIP enrichment and person-profile processing. The extension includes no website analytics SDK.

Behavioral consent starts false, even if a prior version kept local counts. After consent, `installation_recorded` means a newly consented pseudonymous installation identity, not a download or unique person. `first_run_completed` records onboarding for that identity. No pre-consent browsing is backfilled. Turning sharing off clears unsent behavioral events and the installation ID; later consent creates a new identity and may overcount physical installations.

Each event has a stable UUID, random installation ID, event timestamp, extension/catalog version, service/campaign ID and campaign evidence version where relevant, source, and `environment=pilot|qa`. Only supported-service encounters and explicit extension interactions are included. No full URLs, unrelated browsing, page content, names or email text are behavioral properties. Error events use a fixed code allowlist rather than raw error messages or stacks.

## What a count means

| Counter | Definition |
| --- | --- |
| eligible_visit | A supported-service document became visible while counting was enabled; once per document, not every SPA route |
| notice_impression | A notice or minimized launcher was rendered in a visible document; deduplicated per document |
| suppressed_disabled / hidden | An opportunity was suppressed by a user control |
| suppressed_cooldown / global_limit | An automatic notice was suppressed by frequency policy |
| suppressed_inactive | A catalog-only service does not show passive notices |
| campaign_opened | Details were opened explicitly, including toolbar opening |
| email_previewed | The full email preview was requested |
| draft_launch_requested | Gmail opening was attempted, including blocked windows; not proof of loading or sending |
| message_copy_requested / report_link_copy_requested | A clipboard action was attempted |
| message_copied / report_link_copied | The clipboard call succeeded |
| report_opened | A report link action was requested; not proof of page load or report submission |
| dismissed | The participant minimized, closed, or hid a campaign |
| feedback_opened | The feedback form was opened; not proof of feedback submission |
| repeat_visits / repeat_impressions / repeat_engagements | An additional corresponding visit, impression, or campaign opening for the same service within retained local history, including across release versions |

Every event belongs to a campaign ID and extension version. Repeat counters are subsets of totals, not additional totals to sum. Actions can be initiated directly from the toolbar without an earlier automatic notice; a campaign opening therefore does not prove passive exposure. These are device-local events, not unique people.

## Remote delivery and saved feedback

The MV3 worker serializes state changes. It persists a maximum 200 pending events/submissions, with a seven-day expiry; older behavioral events are evicted first when full. A queue containing only feedback rejects another submission rather than silently dropping it. Batches contain at most 20 events. Event and request IDs survive worker/browser restarts and retries. A persisted alarm is armed before fetch; transient/network/quota failures back off, respecting Retry-After. Per-event results handle partial acceptance. No cookies are sent.

Opt-out aborts an in-flight request and clears queued behavioral events. Already accepted or in-flight network data cannot be recalled. Feedback is independently authorized by Send feedback, so its queue remains after behavioral opt-out. Feedback uses a per-submission pseudonym and stable submission UUID, four canonical question UUIDs, source/service/release metadata and explicit natural/guided/internal-QA context. It does not require the usage ID. Accepted means capture acknowledged the event, not proof of persistence; query and survey-response readback establish release acceptance. Queued means local retry pending, and errors preserve copyable answers. Local delivery receipts expire after 30 days.

Additional remote events include evidence_opened, notice_minimized, service_muted/service_restored, notices_enabled/notices_disabled, and product_error. Remote repeats are computed from repeated ordinary events per installation/service; local repeat counters are subsets of local totals. A notice counts only after rendering while the document is visible. A toolbar campaign can be opened without prior passive exposure, so funnel drop-off and direct actions are separate.

## Local data and retention

Local counts remain separately opt-in, with voluntary JSON export and reset. Exports contain version, coarse observation dates, measuredDays, and service/release/event count maps. No installation ID, precise timestamps, names, full URLs or email text is exported. Signatures and operational tab/document/frequency state are excluded. Counts include the latest 30 calendar days; pruning happens on the next engine operation. Missing days are unknown. Clear counts and local opt-out affect only local counts, not remote records.

The verified free plan advertises one-year remote data retention. There is no implemented automatic January deletion job. Research notes have a separate January 3 review/deletion deadline. Do not promise automatic remote deletion or that switching off sharing removes received records. Participant requests can be handled through the support address with sufficient identifying reference; anonymous behavioral IDs cannot reliably be mapped to a person who has reset or removed the extension.

## Private views and interpretation

Dashboard: https://us.posthog.com/project/789561/dashboard/2454946
Survey responses: https://us.posthog.com/project/789561/surveys/01a2401e-6acf-0000-7701-72aca99fee54

Seven outcome views cover consented onboarding, exposure-to-action, service/version, repeat encounters and mute behavior, errors, and feedback. Pilot filters exclude environment=qa and internal-QA feedback. QA readback is a separate verification query. An eighth private response table shows submitted text and references, with QA rows explicitly labeled. Use it when the provider survey detail page incorrectly renders an unnamed draft; the survey list and responses API have been verified. No participant results exist until actual invited use occurs.

Maintain invitation/install attempt, assistance, version, consent choice and approximate observation interval outside the analytics system, with explicit participant consent. Natural browsing precedes directed tasks. Usage events do not automatically distinguish research phases; the feedback context and session notes do. Unconsented users and failed installs are absent from analytics denominators.

Within a known consented observation interval, distinguish no supported-service encounter, suppressed opportunities, visible notices without engagement, and actions. Days without observed events may reflect offline or disabled extension use, eviction or expiry, not zero activity. Report raw counts and denominators for the small convenience sample, separately for assisted and natural use. Draft opening is an attempt, a successful clipboard operation is a copy, and neither is a send. Voluntary self-reported sends, actual recipient replies, and independently verified changes in access are separate outcomes.
