# Expanded pilot implementation and acceptance plan

December 4, 2026. Governing scope: [updated PRD](https://chatgpt.com/space/page_b29408c4a05881919e7d7c2cdfa95927). The former single-campaign limit is superseded. Keep the verified 1.1.1 package intact as rollback. Work remains in isolated existing worktrees; production and external outreach are outside this release operation.

## Ownership and integration

- Campaign agent: reviewed structured service catalog, dated sources, status limitations, recipient verification, Unblock Syria integration assessment, coverage inventory.
- Extension agent: background policy, per-service state, migration, quiet notice and shared campaign/email UI, PostHog MV3 transport, consent and durable queue, focused engine tests.
- Website agent: truthful coverage, installation and privacy guidance, saved feedback UI and endpoint, weekend test protocol, website checks.
- Root: toolbar catalog and controls, remote consent onboarding, readable delivery status and optional local export/reset, PRD, integration, independent browser and code review, packaged release, preview and rollback verification.

## Product decisions

Coverage has no numerical cap. An entry needs exact domains, a credible dated source, explicit status uncertainty, and a useful action. A missing outreach contact leads to a report action, not an invented address. Available services may remain in the catalog without proactive notices. Reviewed data ships with the extension; no silent third-party data dependency or partnership claim.

Automatic notices are compact and never take keyboard focus. One service can notify once in 24 hours. Across services, allow at most three automatic notices in a rolling 24 hours, separated by 30 minutes. Persist limits across navigation, tabs, and worker restarts. These are initial interruption limits to evaluate during the weekend, not validated optimal defaults. Manual opening is always available from the toolbar. Hide persists until restored. Disable removes existing UI. Restore is explicit and does not silently enable a globally disabled extension.

PostHog Cloud FREE remote analytics and saved feedback are required for 1.3.0, superseding the local-only fallback. Verify the actual account has no card, paid trial/add-on/resources or automatic upgrades. Behavioral measurement starts only after fresh explicit consent. Send random installation/event IDs, supported service/campaign, versions, interaction and timestamps. No full URLs, unrelated browsing, names, message text, autocapture, pageviews or replay. Keep a bounded persistent MV3 queue, stable retry identities, backoff, deduplication, opt-out clearing and failure isolation. Deliberately submitted feedback uses the supported survey response format separately from behavioral consent. Optional local counts remain available for inspection.

HTTP acceptance is insufficient: read back a packaged QA interaction, correct funnel, and saved survey response. Configure private views for consented installation/onboarding, exposure/action, service/version, repeat exposure/muting, errors and feedback. Exclude QA and state denominators. First-run and local count settings cannot silently imply remote consent. Without account access, finish independent code and mocked tests, then request the smallest access step. Do not mark local-only operation complete.

Assess the old LinkedIn and Instagram flows against current verified contacts and accurate content. Preserve dependable email preview, Gmail handoff, full-message copying, and fallback selection. A copied report link provides low-cost sharing without asserting an advocacy outcome. Record concrete reasons for any omitted channel in the coverage/release report.

## Acceptance evidence required

1. Catalog integrity: every enabled domain maps to exactly one reviewed service; source and action links are valid; available, partial, blocked, and uncertain states are qualified; no blanket sanctions claim.
2. Packaged extension: fresh install, migration from 1.1.1, matching and nonmatching domains, toolbar width, full email and report journeys, keyboard and zoom, storage/clipboard/window failure recovery.
3. Browsing policy: visible pages only, reload and cross-tab suppression, per-service/global limits, worker restart persistence, hide/restore and disable/enable, no interference with host inputs/navigation or focus.
4. Measurement and feedback: off by default, fresh consent, visible-tab impressions, all shared interaction events, per-service/version and repeat breakdowns, outgoing payload inspection, worker/browser restart, offline recovery, quota/network/partial response handling, duplicates and opt-out. Prove accepted events and responses through PostHog readback and private views; internal QA stays separate from participants.
5. Website: catalog agrees with package, responsive layout, download and help links, accurate permission/update instructions and privacy, feedback recovery.
6. Release: identified commits, version 1.3.0 ZIP and checksum, independent test results and screenshots, working preview, retained 1.1.1 rollback and 1.2.0 checkpoint, limitations and exact next action.

## Weekend learning

Natural use comes before directed tasks. Record installation/consent/version and observation duration. Ask people to browse normally, then distinguish no eligible service visited, suppressed opportunity, shown notice without engagement, and voluntary engagement. Follow with guided task completion to diagnose usability separately. Ask about distraction, credibility, useful actions, and reasons to decline. Sending is never required. Retest fixes with actual participants; do not turn QA results into user traction.

## Progress

- Current 1.1.1 worktrees inspected and clean before expansion. Existing packages preserved.
- PRD scope, requirements, measurement, delivery plan, and gates updated and read back.
- Parallel research and implementation underway. Completion remains unproven until the acceptance evidence above is inspected.

## December 4 PostHog integration checkpoint

- Expanded 1.2.0 source committed and deterministic package preserved; 25 services, 30 domain patterns, 3 reviewed email actions and 22 report actions passed local and live browser checks.
- 1.3.0 adds consented remote analytics, saved feedback and private reporting. Transport, custom feedback UI, website endpoint and admin/readback scripts are being integrated.
- PostHog account is verified on the capped free no-card plan, and Vercel is on Hobby without a trial. Autocapture/replay are off and IP discard is enabled. A project-restricted one-day setup key was created only after Faris explicitly approved it. Eleven packaged-extension QA events, a four-stage funnel and survey responses were read back from PostHog. QA is excluded from pilot outcome views.
- Source is being frozen for the final 1.3.0 package, preview and in-place Chrome update. Retain immutable 1.1.1 rollback and 1.2.0 checkpoint; production remains untouched.
