-- Dashboard 2454946, schema-2 daily totals and schema-3 action batches.

-- 66axLY9w: CFS | Action preparation and failures by release (schemas 2 and 3)
SELECT properties.extension_version AS release,
  count() AS received_summary_records,
  uniqExact(distinct_id) AS contributing_installations,
  sum(toInt(properties.count_campaign_opened)) AS details,
  sum(toInt(properties.count_email_previewed)) AS previews,
  sum(toInt(properties.count_draft_launch_requested)) AS draft_requests,
  sum(toInt(properties.count_message_copy_requested)) AS copy_attempts,
  sum(toInt(properties.count_message_copied)) AS successful_copies,
  sum(toInt(properties.count_report_opened)) AS report_requests,
  sum(toInt(properties.count_report_link_copy_requested)) AS report_copy_attempts,
  sum(toInt(properties.count_report_link_copied)) AS report_copies,
  sum(toInt(properties.count_failure_clipboard_unavailable)) AS clipboard_failures,
  sum(toInt(properties.count_failure_draft_blocked)) AS draft_failures,
  countIf(properties.capped = true) AS capped_records,
  max(properties.observation_date) AS latest_observation_date
FROM events
WHERE ((event = 'daily_summary' AND properties.measurement_schema = 2) OR (event = 'action_summary' AND properties.measurement_schema = 3 AND properties.consent_version = '2026-12-08.3'))
  AND (properties.app = 'click-for-syria' OR properties.$lib = 'click-for-syria')
  AND properties.environment = 'pilot'
  AND notEmpty(ifNull(toString(properties.consent_version), ''))
  AND properties.consent_at IS NOT NULL
  AND timestamp >= now() - INTERVAL 30 DAY
GROUP BY release ORDER BY release DESC;

-- g3rzuDsm: CFS | Repeat action-taking on later days (schemas 2 and 3)
SELECT count() AS installations_with_action,
  countIf(action_days > 1) AS installations_on_multiple_days,
  round(100.0 * countIf(action_days > 1) / nullIf(count(), 0), 1) AS repeat_action_percent
FROM (
  SELECT distinct_id, uniqExact(properties.observation_date) AS action_days
  FROM events
  WHERE ((event = 'daily_summary' AND properties.measurement_schema = 2) OR (event = 'action_summary' AND properties.measurement_schema = 3 AND properties.consent_version = '2026-12-08.3'))
  AND (properties.app = 'click-for-syria' OR properties.$lib = 'click-for-syria')
  AND properties.environment = 'pilot'
  AND notEmpty(ifNull(toString(properties.consent_version), ''))
  AND properties.consent_at IS NOT NULL
  AND timestamp >= now() - INTERVAL 30 DAY
    AND (toInt(properties.count_draft_launch_requested) + toInt(properties.count_message_copied)
      + toInt(properties.count_report_opened) + toInt(properties.count_report_link_copied)) > 0
  GROUP BY distinct_id
);

-- V1p6bYGE: CFS | Legacy individual actions by release
SELECT
    properties.extension_version AS release,
    countIf(event = 'draft_launch_requested') AS draft_requests,
    countIf(event = 'message_copied') AS successful_copies,
    uniqExact(distinct_id) AS participating_installations,
    max(timestamp) AS latest_action_time
FROM events
WHERE properties.$lib = 'click-for-syria'
    AND properties.measurement_schema IS NULL
    AND event IN ('draft_launch_requested', 'message_copied')
    AND notEmpty(ifNull(toString(properties.consent_version), ''))
    AND properties.consent_at IS NOT NULL
    AND ifNull(properties.environment, '') != 'qa'
    AND ifNull(properties.context, '') != 'internal-qa'
    AND timestamp >= now() - INTERVAL 30 DAY
GROUP BY release
ORDER BY latest_action_time DESC;

-- x84IUmuo: CFS | Usefulness and reminder feedback
SELECT coalesce(properties['$survey_response_983b1b23-90dd-5072-9f22-fb82854b0cc3'], 'not answered') AS usefulness,
  coalesce(properties['$survey_response_67207408-2491-5607-b58d-106e260c7adc'], 'not answered') AS reason,
  count() AS submitted_responses
FROM events WHERE event = 'survey sent'
  AND properties.$survey_id = '01a2401e-6acf-0000-7701-72aca99fee54'
  AND ifNull(properties.environment, '') != 'qa'
  AND coalesce(properties.context, properties['$survey_response_cc22aaf1-f2a9-5f7e-a20e-0a90d9a95f0d'], '') != 'internal-qa'
  AND timestamp >= now() - INTERVAL 30 DAY
GROUP BY usefulness, reason ORDER BY submitted_responses DESC;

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

-- X4BNUUQj: CFS | Pilot tasks: software steps and self-reported help
SELECT mode, if(attempt = 1, 'first', 'retry') AS attempt_group,
  count() AS started_attempts,
  countIf(action = 1) AS software_prepared,
  countIf(reviewed = 1) AS review_self_reported,
  countIf(help = 'some') AS help_needed,
  countIf(help IN ('unknown', 'unsure')) AS help_unknown,
  countIf(outcome = 'incomplete') AS ended_incomplete,
  countIf(outcome = 'active') AS unfinalized_unknown,
  countIf(outcome = 'finished' AND action = 1 AND reviewed = 1 AND help = 'none') AS prepared_no_help_self_report,
  round(100.0 * countIf(outcome = 'finished' AND action = 1 AND reviewed = 1 AND help = 'none') / nullIf(count(), 0), 1) AS preparation_percent,
  if(mode != 'independent' OR attempt_group != 'first', 'excluded from first-independent target',
    if(count() < 5, 'insufficient evidence',
      if(100.0 * countIf(outcome = 'finished' AND action = 1 AND reviewed = 1 AND help = 'none') / count() >= 80, 'at least 80% self-reported', 'below 80% self-reported'))) AS target_status
FROM (
  SELECT distinct_id, properties.task_id AS task_id,
    argMax(toInt(properties.attempt), toInt(properties.revision)) AS attempt,
    argMax(properties.mode, toInt(properties.revision)) AS mode,
    argMax(toInt(properties.action), toInt(properties.revision)) AS action,
    argMax(toInt(properties.reviewed), toInt(properties.revision)) AS reviewed,
    argMax(properties.help, toInt(properties.revision)) AS help,
    argMax(properties.outcome, toInt(properties.revision)) AS outcome
  FROM events
  WHERE event = 'pilot_task' AND properties.task_definition = 'prepare-action-1' AND (properties.app = 'click-for-syria' OR properties.$lib = 'click-for-syria')
  AND properties.measurement_schema IN (2, 3)
  AND properties.environment = 'pilot'
  AND notEmpty(ifNull(toString(properties.consent_version), ''))
  AND properties.consent_at IS NOT NULL
  AND timestamp >= now() - INTERVAL 30 DAY
  GROUP BY distinct_id, task_id
)
GROUP BY mode, attempt_group ORDER BY mode, attempt_group;

-- rE91ttRi: CFS | Measurement schema and coverage checks
SELECT event, properties.extension_version AS release,
  coalesce(toString(properties.measurement_schema), 'missing') AS schema,
  if(properties.measurement_schema IN (2, 3) AND properties.environment = 'pilot'
    AND (event != 'pilot_task' OR properties.task_definition = 'prepare-action-1')
    AND notEmpty(ifNull(toString(properties.consent_version), ''))
    AND properties.consent_at IS NOT NULL,
    'compatible', 'incompatible or incomplete: excluded') AS compatibility,
  count() AS received_records, max(timestamp) AS latest_observation_date
FROM events
WHERE (properties.app = 'click-for-syria' OR properties.$lib = 'click-for-syria')
  AND event IN ('daily_summary', 'action_summary', 'pilot_task')
  AND ifNull(properties.environment, '') != 'qa'
  AND timestamp >= now() - INTERVAL 30 DAY
GROUP BY event, release, schema, compatibility ORDER BY compatibility, release DESC;
