# Click for Syria weekend pilot test plan

Original plan: Version 1.3.0 • December 4, 2026 • Owner: Faris Siddiqui

## December 8 measurement amendment (1.5.0)

[The schema-2 contract](MEASUREMENT.md) supersedes the analytics and instrumentation assumptions below. The original schedule is historical, not a new recruitment commitment. The optional Home → Pilot task records consented first starts, retries and incomplete/unknown outcomes; it does not observe failed installations before execution. The 80% target uses all first independent starts under the current consent, including unsuccessful and unknown outcomes, with raw counts and an insufficient-evidence label below five eligible starts. Software preparation, participant review/no-help self-report and researcher-observed success remain distinct. Guided attempts and retries are reported separately. Re-consent/reinstallation can reset attempt identity; this is not a person-level census.

Daily deliberate action totals replace individual draft/copy uploads after fresh consent. Browsing-derived exposure, suppression, distinct dismissal and notice funnels remain local; additional local counters require renewed local agreement while preserving the prior preference. There is no remote notice funnel or automatic disruption score. Use optional feedback reasons/ratings and separately consented researcher observation for disruption. No task or installation identity is attached to feedback text. Received PostHog events follow the verified one-year free-plan retention; on-device queued uploads expire within seven days. Use a separate QA project for synthetic live testing; the current one-project account has none available.

The weekend pilot tests whether service-specific notices are useful during ordinary browsing, whether they stay out of the way, and whether people can complete an informed action. A policy change is a longer-term outcome. This plan separates natural behavior from tasks assigned for usability testing.

## Participants and timing

Recruit 10 to 15 reachable supporters who use desktop Chrome, aiming for at least eight completed sessions. Include new users and former beta users. Ask which supported services they normally use before assigning a walkthrough. This is convenience recruitment, not a representative sample of supporters or people in Syria.

| When | Work | Record |
| --- | --- | --- |
| Friday, December 4 | Verify the packaged release; give participants installation instructions and explain optional PostHog analytics, local counts and voluntary saved feedback | Invitation, installation attempt and result, release, planned testing mode |
| Saturday, December 5 | Let a natural-use cohort browse normally; observe three to five separately labeled guided sessions | Exposure, interruptions, comprehension, attempted actions, coaching |
| Sunday, December 6 | Follow up with both cohorts; fix the most consequential failure and retest with at least two people | What changed, version before and after, whether the failure recurred |
| Monday, December 7 | Review findings and choose the next product decision | Actual counts, evidence, limitations, continue/change/pause decision |
| Tuesday, December 8 | Freeze features and prepare a faithful product walkthrough | Verified demo and explanation of decisions, results, and unresolved questions |

Do not send advocacy emails or submit access reports merely to satisfy a test. Participants may decline, stop, or turn off the extension. Analytics opt-in, feedback and sharing a local counts export are all optional. The extension must remain usable with analytics off.

## Natural use comes before a guided task

For the natural-use cohort, provide installation instructions and ask participants to browse as they normally would. Do not tell them to visit a particular service, open a notice, or take an advocacy action. Record whether installation needed help. A guided installation does not make later browsing a guided product task, but the assistance must remain visible in the record.

After a day, ask:

- Which supported services did you actually use, if any?
- Did a notice appear? If not, were notices enabled and was that service hidden?
- If a notice appeared, what were you doing at the time, and what did you choose to do?
- Did it interrupt you? Could you dismiss it and continue your original task?
- Did another notice appear later, and did that change your reaction?
- Was the evidence or action useful enough to pursue voluntarily? Why or why not?

Avoid suggesting that more advocacy is the desired answer. A useful result may be that people want access information but do not want outreach prompts.

## Guided usability session

Run a separate 15 to 20 minute session. If a natural-use participant later joins a guided session, close the natural observation period first and label the new session separately.

1. Ask the participant to explain the landing page before installing. Can they tell what the extension does and whether it sends anything automatically?
2. Let them install from the provided ZIP without narrating the steps. Record the first point where help is needed and any installation failure.
3. Ask them to open a supported service from the extension for the walkthrough. Explicitly opening a campaign bypasses notice cooldowns; this is not evidence of passive exposure.
4. Ask them to explain the service's evidence status, sources, and limitations in their own words. They should distinguish reported restrictions from a live test of their connection.
5. For an email-enabled service, ask them to inspect the recipient and complete message, then open a draft or copy it. Stop before sending. Do not require sign-in to Gmail; the copy route is a valid task outcome.
6. For a service without a verified email recipient, ask them to locate and open the access-report route or copy its link. Stop before submitting a report. Ask what information they would need to contribute responsibly.
7. Ask them to dismiss a notice, hide one service, restore it, and turn all notices off. Check that they can continue their original browser task.
8. Ask them to find the always-available feedback form and inspect its disclosure. A test may stop before sending. When a real response is appropriate, distinguish PostHog acceptance from a locally queued response or error. If they opted into analytics, show how to turn it off. Local counts have separate export/reset controls. Do not pressure anyone to enable collection.
9. Ask what they would keep, change, or remove. Record the feedback before explaining the intended design.

Observe behavior before offering help. Record every intervention. A participant finding the action only after coaching is an assisted completion.

## Interpret exposure before engagement

| Observation | Interpretation |
| --- | --- |
| Installation failed | Onboarding failure; never count as an exposed participant |
| Installed, no supported service visited | No opportunity for natural exposure; not evidence that the notice was ignored |
| Supported visit, no notice shown | Check enabled/hidden state, visible-tab condition, and cooldown suppression before classifying a defect |
| Notice shown, details not opened | Exposure without engagement; ask whether it was missed, irrelevant, or deliberately ignored |
| Details opened, action not started | Investigate trust, relevance, the request, and available action |
| Draft requested or link copied | Action intent only; not a sent email, submitted report, or beneficiary outcome |
| Participant says they sent or submitted | Self-reported completion; keep separate from observable product events |
| No usable analytics/export and uncertain recall | Exposure unknown; do not convert missing data to zero |

The passive policy is at most one notice per service in 24 hours, at most three notices across all services in a rolling 24 hours, and at least 30 minutes between notices. Only visible pages can show a passive notice. Dismissal quiets the service; permanent hiding persists until restored. A manually opened campaign is a separate path and can bypass these limits.

## Measurement and the research record

Local counts are off by default. They remain on the participant's device unless the participant reviews an export and chooses to share it. Disabling collection deletes the counts. Only the latest 30 days are included; older counts are removed when the extension next runs. Local counts are separate from remote analytics. In 1.3.0, users may explicitly enable limited PostHog behavioral events. That consent is off by default and is not required for feedback or product use. Turning remote analytics off stops behavioral collection, deletes its pseudonymous installation ID, and clears queued behavioral events. Deliberately submitted feedback can remain queued because its consent is separate.

Use the private PostHog dashboard only after a configured QA event has been verified in the actual project and spending controls have been checked. Keep environment=qa out of participant results. Remote data covers opted-in installations only; opted-out or offline activity is unknown, not zero. Reinstalling or turning analytics off resets the pseudonymous identity, so devices are not people. Website visit and download counts are not collected; the measured onboarding funnel begins inside the extension. A draft launch or copy event remains intent, never proof of a send.

Saved feedback uses the same four question IDs on the website and in the extension. Record usefulness, free text, optional dismissal reason and natural/guided/internal-qa/unknown context. The after-action usefulness invitation appears at most once per seven days and can be ignored. An extension response marked queued is not delivered; queues expire after seven days and can fail. Website failures require the open page to retry. Never count queued submissions as accepted responses.

When an export is voluntarily shared, read its actual schema rather than assuming an event exists. Counts should be interpreted by service and release: eligible visits, suppressed notices, actual notice impressions, detail views, action requests, dismissals, and repeat encounters. A repeated detail view is not automatically a repeated passive impression. Reset or collection-disabled periods make a zero count incomplete evidence about prior use. Days with recorded data are not a count of all days installed or all browsing days. An absent date is unknown, not proof of no activity. Record the installation date and observation period manually before calculating a denominator.

Maintain one research row per participant/session, using a research code assigned by Faris. Keep contact details separately; do not add a persistent identifier to the extension.

| Field | Meaning |
| --- | --- |
| Participant code and session date | Distinguish sessions without putting names in product exports |
| Mode | Natural browsing, guided walkthrough, assigned independent task, or internal QA |
| Release and service | Attribute behavior to the version and service actually used |
| First or repeat encounter | Record the participant's report and counter evidence separately |
| Installation and coaching | Attempt, result, and help given |
| Collection context | Remote analytics consent, delivery gaps, local counts/reset/export, or not shared |
| Exposure | Verified notice, self-reported notice, eligible-but-suppressed, no eligible visit, or unknown |
| Furthest action | Details, draft request, message copy, report-page open, report-link copy, or no action |
| Outcome and source | Observed completion, self-report, or unknown; never infer sending |
| Feedback and next change | Exact observed problem, participant explanation, and resulting decision |

Internal QA uses separate browser profiles and records. Exclude developers' sessions, fixtures, automated runs, and pre-release trials from participant metrics. Do not merge counts across releases or add overlapping funnel stages as if they were unique people. No public impact counter should be populated from this pilot.

Identifiable research notes follow the pilot deletion date of January 3, 2027. Review PostHog feedback and events at the pilot close; apply the documented account retention/deletion procedure rather than assuming local queue expiry deletes remote records. Never claim automatic remote deletion unless configured and verified. Retain non-identifying findings and aggregate counts only when they preserve the source and limitations.

## Review criteria

Report actual counts with denominators, split by testing mode and service. Useful measures include installation success over attempts; participants with a verified natural notice over natural-use participants with an eligible visit; detail opens among exposed participants; and independently completed action preparation among installed participants assigned that task. Never combine the guided and natural-use rates.

For the guided pilot, target at least 80 percent of independent installed attempts reaching a reviewed draft, successful message copy, or clearly understood report destination without coaching. With fewer than five independent attempts, call the result insufficient. Two independent installation failures warrant an onboarding fix before widening the cohort. A recurring misconception that the product unblocks services or sends automatically requires a copy or interaction fix.

No minimum send count is a success criterion. For natural use, the small sample is most useful for identifying reasons and failures. Do not present a short weekend as evidence of retention, causal campaign impact, or policy change. Seek one substantive review from an affected person or experienced organizer; if unavailable, beneficiary value remains unvalidated.

On Monday, continue if the information and action are credible, the flow is usable, and some participants find it useful without prompting. Change the notice or distribution model if relevant campaigns are repeatedly ignored or disruptive. Pause live advocacy if evidence or recipient credibility fails review.

## Channel decisions

Keep the reviewed email path where there is a verified recipient. Keep message copying as recovery for Gmail or clipboard friction. For other services, offer the verified access-report route and copyable report link so the product has a useful action without inventing a contact.

Defer LinkedIn messaging because the inherited flow greets the first contact regardless of the selected profile and contains outdated blanket sanctions assertions. Named employees and their current remit would also need verification. Defer generated Instagram stories because the inherited template calls every service banned, which misrepresents partial and uncertain access, and counts intent before image generation succeeds. A corrected, dated, service-specific image would need its own accuracy and sharing QA, while image downloads would not establish campaign usefulness. Reconsider either only after pilot feedback identifies a concrete need.
