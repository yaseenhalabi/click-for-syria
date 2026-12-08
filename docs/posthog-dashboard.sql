-- Dashboard 2454946, project 789561. Verified 2026-12-08.
-- Run each statement separately in its named insight.
-- Rolling 30-day SQL windows; no release/catalog/consent-version value filters.
-- Explicit QA markers are excluded. Unmarked synthetic action tests must use
-- a separate project; current action payloads intentionally omit environment.

-- 66axLY9w: CFS | Consented email actions (30 days)
SELECT
    countIf(event = 'draft_launch_requested') AS draft_requests,
    countIf(event = 'message_copied') AS successful_copies,
    uniqExact(distinct_id) AS participating_installations
FROM events
WHERE properties.$lib = 'click-for-syria'
    AND event IN ('draft_launch_requested', 'message_copied')
    AND notEmpty(ifNull(toString(properties.consent_version), ''))
    AND properties.consent_at IS NOT NULL
    AND ifNull(properties.environment, '') != 'qa'
    AND ifNull(properties.context, '') != 'internal-qa'
    AND timestamp >= now() - INTERVAL 30 DAY;

-- V1p6bYGE: CFS | Actions by release (30 days)
SELECT
    properties.extension_version AS release,
    countIf(event = 'draft_launch_requested') AS draft_requests,
    countIf(event = 'message_copied') AS successful_copies,
    uniqExact(distinct_id) AS participating_installations,
    max(timestamp) AS latest_received
FROM events
WHERE properties.$lib = 'click-for-syria'
    AND event IN ('draft_launch_requested', 'message_copied')
    AND notEmpty(ifNull(toString(properties.consent_version), ''))
    AND properties.consent_at IS NOT NULL
    AND ifNull(properties.environment, '') != 'qa'
    AND ifNull(properties.context, '') != 'internal-qa'
    AND timestamp >= now() - INTERVAL 30 DAY
GROUP BY release
ORDER BY latest_received DESC;

-- g3rzuDsm: CFS | Repeat email-tool use (30 days)
SELECT
    count() AS participating_installations,
    countIf(actions > 1) AS installations_with_multiple_actions,
    countIf(action_days > 1) AS installations_active_on_multiple_days
FROM (
    SELECT distinct_id, count() AS actions, uniqExact(toDate(timestamp)) AS action_days
    FROM events
    WHERE properties.$lib = 'click-for-syria'
        AND event IN ('draft_launch_requested', 'message_copied')
        AND notEmpty(ifNull(toString(properties.consent_version), ''))
        AND properties.consent_at IS NOT NULL
        AND ifNull(properties.environment, '') != 'qa'
        AND ifNull(properties.context, '') != 'internal-qa'
        AND timestamp >= now() - INTERVAL 30 DAY
    GROUP BY distinct_id
);

-- x84IUmuo: CFS | Feedback submissions (30 days)
SELECT count() AS submitted_responses
FROM events
WHERE event = 'survey sent'
    AND properties.$survey_id = '01a2401e-6acf-0000-7701-72aca99fee54'
    AND ifNull(properties.environment, '') != 'qa'
    AND coalesce(properties.context,
        properties['$survey_response_cc22aaf1-f2a9-5f7e-a20e-0a90d9a95f0d'], '') != 'internal-qa'
    AND timestamp >= now() - INTERVAL 30 DAY;

-- h2fuodQr: CFS | Submitted feedback (30 days)
SELECT
    timestamp,
    properties['$survey_response_206b54d7-14e6-5686-983d-a8e5e3ef02ad'] AS feedback,
    properties['$survey_response_983b1b23-90dd-5072-9f22-fb82854b0cc3'] AS usefulness,
    coalesce(properties.context,
        properties['$survey_response_cc22aaf1-f2a9-5f7e-a20e-0a90d9a95f0d'], 'unknown') AS context,
    properties.source AS source,
    properties.extension_version AS release
FROM events
WHERE event = 'survey sent'
    AND properties.$survey_id = '01a2401e-6acf-0000-7701-72aca99fee54'
    AND ifNull(properties.environment, '') != 'qa'
    AND coalesce(properties.context,
        properties['$survey_response_cc22aaf1-f2a9-5f7e-a20e-0a90d9a95f0d'], '') != 'internal-qa'
    AND timestamp >= now() - INTERVAL 30 DAY
ORDER BY timestamp DESC
LIMIT 100;
