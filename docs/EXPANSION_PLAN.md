# Expanded pilot implementation and acceptance plan

December 4, 2026. Governing scope: [updated PRD](https://chatgpt.com/space/page_b29408c4a05881919e7d7c2cdfa95927). The former single-campaign limit is superseded. Keep the verified 1.1.1 package intact as rollback. Work remains in isolated existing worktrees; production and external outreach are outside this release operation.

## Ownership and integration

- Campaign agent: reviewed structured service catalog, dated sources, status limitations, recipient verification, Unblock Syria integration assessment, coverage inventory.
- Extension agent: background policy, per-service state, migration, quiet notice and shared campaign/email UI, optional local measurement, focused engine tests.
- Website agent: truthful coverage, installation and privacy guidance, feedback, weekend test protocol, website checks.
- Root: toolbar catalog and controls, readable measurement/export/reset, PRD, integration, independent browser and code review, packaged release, preview and rollback verification.

## Product decisions

Coverage has no numerical cap. An entry needs exact domains, a credible dated source, explicit status uncertainty, and a useful action. A missing outreach contact leads to a report action, not an invented address. Available services may remain in the catalog without proactive notices. Reviewed data ships with the extension; no silent third-party data dependency or partnership claim.

Automatic notices are compact and never take keyboard focus. One service can notify once in 24 hours. Across services, allow at most three automatic notices in a rolling 24 hours, separated by 30 minutes. Persist limits across navigation, tabs, and worker restarts. These are initial interruption limits to evaluate during the weekend, not validated optimal defaults. Manual opening is always available from the toolbar. Hide persists until restored. Disable removes existing UI. Restore is explicit and does not silently enable a globally disabled extension.

Measurement is opt-in and local. Record eligible visits, suppression reason, actual visible notice impressions, dismissals, campaign views, and action requests, with service and release separation and repeat counts. Keep no unrelated URLs, names, message contents, or automatic remote telemetry. Export is voluntary, reset is available, opting out clears counts, and records expire after 30 days. Missing exports and disabled collection are unknown, not zero exposure. A draft request is not a send.

Assess the old LinkedIn and Instagram flows against current verified contacts and accurate content. Preserve dependable email preview, Gmail handoff, full-message copying, and fallback selection. A copied report link provides low-cost sharing without asserting an advocacy outcome. Record concrete reasons for any omitted channel in the coverage/release report.

## Acceptance evidence required

1. Catalog integrity: every enabled domain maps to exactly one reviewed service; source and action links are valid; available, partial, blocked, and uncertain states are qualified; no blanket sanctions claim.
2. Packaged extension: fresh install, migration from 1.1.1, matching and nonmatching domains, toolbar width, full email and report journeys, keyboard and zoom, storage/clipboard/window failure recovery.
3. Browsing policy: visible pages only, reload and cross-tab suppression, per-service/global limits, worker restart persistence, hide/restore and disable/enable, no interference with host inputs/navigation or focus.
4. Measurement: off by default, explicit opt-in, eligible visits versus suppression versus impressions, repeat and release counts, no events for unrelated pages, export field inspection, reset/opt-out/retention, measurement failure isolation. Internal QA stays separate from participant data.
5. Website: catalog agrees with package, responsive layout, download and help links, accurate permission/update instructions and privacy, feedback recovery.
6. Release: identified commits, version 1.2.0 ZIP and checksum, independent test results and screenshots, working preview, retained 1.1.1 rollback, limitations and exact next action.

## Weekend learning

Natural use comes before directed tasks. Record installation/consent/version and observation duration. Ask people to browse normally, then distinguish no eligible service visited, suppressed opportunity, shown notice without engagement, and voluntary engagement. Follow with guided task completion to diagnose usability separately. Ask about distraction, credibility, useful actions, and reasons to decline. Sending is never required. Retest fixes with actual participants; do not turn QA results into user traction.

## Progress

- Current 1.1.1 worktrees inspected and clean before expansion. Existing packages preserved.
- PRD scope, requirements, measurement, delivery plan, and gates updated and read back.
- Parallel research and implementation underway. Completion remains unproven until the acceptance evidence above is inspected.
