# Pilot measurement

Version 1.2.0 stores optional counts locally. Collection starts off. The participant enables it in the toolbar, reviews the result, and can export JSON voluntarily. There is no remote event endpoint in use, no background upload, and no installation identifier in the export. The website's retired tracking endpoint returns 410.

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
| feedback_opened | The feedback link was requested; not proof of feedback submission |
| repeat_visits / repeat_impressions / repeat_engagements | An additional corresponding visit, impression, or campaign opening for the same service within retained local history, including across release versions |

Every event belongs to a campaign ID and extension version. Repeat counters are subsets of totals, not additional totals to sum. Actions can be initiated directly from the toolbar without an earlier automatic notice; a campaign opening therefore does not prove passive exposure. These are device-local events, not unique people.

## Privacy and retention

Exports contain schema version, the America/Chicago date convention, coarse observation dates, measuredDays, and service/release/event count maps. No full browsing URLs, names, email addresses, message text, unrelated page visits, or precise event timestamps are exported. Local saved signatures and short-lived tab/document tokens remain outside the export. Operational frequency timestamps enforce cooldowns even when counting is off; expired entries are removed when the engine next runs.

Only the latest 30 calendar days are included. Older records are removed on the next engine operation, not by a timer while Chrome is closed. `measuredDays` lists dates with an initialized observation record or recorded activity; it is not a complete browser-active-day log. Missing dates are unknown. `startedAt` changes on reset; `enabledSince` retains the date of the current consent period. Dates do not establish exact observation duration.

Turning collection off deletes counts. Reset clears counts while retaining the selected consent setting. Any files already exported remain under the participant's control. A failed measurement request cannot prevent a campaign action. Local QA used disposable profiles and is not participant activity.

## Weekend analysis

Maintain a separate consented participant record with invitation, installation attempt/result, release, assistance, consent setting, approximate observation interval, and whether an export was supplied. Do not infer an installation or zero exposure from a missing export. Ask participants to browse normally before assigning a guided campaign task; record when the guided portion began because the local counters do not label research phases automatically.

For each known observation window distinguish:

1. No export or counting disabled: unknown exposure; use self-report or observed sessions separately.
2. Counting enabled, no supported-service visit: no measured eligible opportunity in that recorded window, subject to missing-day and running-extension limitations.
3. Eligible visits but no impression: inspect suppression counters and settings; this differs from no opportunity.
4. Impressions with no campaign views: measured exposure without recorded engagement.
5. Campaign views and action requests: engagement, with attempted handoffs and successful clipboard calls kept separate.

Combine participant-level denominators only when a voluntary participant record links the export. Report actual counts, separate assisted from unassisted and natural from guided behavior, and avoid statistical conversion claims for a small convenience sample. Self-reported sends, recipient replies, and verified changes in service access are separate outcomes. The extension cannot prove any of them.
