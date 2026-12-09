-- Public endpoint v3: schema-3 action batches, schema-2 daily totals and labeled legacy actions.
-- Keep explicitly labeled legacy actions; deduplicate summaries before summing counts.
WITH actions AS (
    SELECT uuid, distinct_id
    FROM events
    WHERE timestamp >= now() - INTERVAL 30 DAY
      AND timestamp <= now()
      AND properties.environment = 'pilot'
      AND (properties.app = 'click-for-syria' OR properties.$lib = 'click-for-syria')
      AND ifNull(properties.context, 'unknown') != 'internal-qa'
      AND distinct_id != ''
      AND event IN ('draft_launch_requested', 'message_copied', 'report_opened', 'report_link_copied')
), summary_actions AS (
    SELECT uuid, argMax(distinct_id, timestamp) AS supporter_id,
        max(toInt(properties.count_draft_launch_requested)
          + toInt(properties.count_message_copied)
          + toInt(properties.count_report_opened)
          + toInt(properties.count_report_link_copied)) AS action_count
    FROM events
    WHERE timestamp >= now() - INTERVAL 30 DAY
      AND timestamp <= now()
      AND properties.environment = 'pilot'
      AND (properties.app = 'click-for-syria' OR properties.$lib = 'click-for-syria')
      AND ifNull(properties.context, 'unknown') != 'internal-qa'
      AND distinct_id != ''
      AND ((event = 'daily_summary' AND properties.measurement_schema = 2
            AND properties.observation_date < toString(toDate(now())))
        OR (event = 'action_summary' AND properties.measurement_schema = 3
            AND properties.consent_version = '2026-12-08.3'
            AND properties.observation_date <= toString(toDate(now()))))
      AND notEmpty(ifNull(toString(properties.consent_version), ''))
      AND properties.consent_at IS NOT NULL
      AND toInt(properties.count_draft_launch_requested) BETWEEN 0 AND 100000
      AND toInt(properties.count_message_copied) BETWEEN 0 AND 100000
      AND toInt(properties.count_report_opened) BETWEEN 0 AND 100000
      AND toInt(properties.count_report_link_copied) BETWEEN 0 AND 100000
    GROUP BY uuid
), activity AS (
    SELECT uuid, distinct_id, 1 AS action_count FROM actions
    UNION ALL
    SELECT uuid, supporter_id, action_count FROM summary_actions WHERE action_count > 0
), unique_activity AS (
    SELECT uuid, max(distinct_id) AS supporter_id, max(action_count) AS action_count
    FROM activity GROUP BY uuid
), ratings AS (
    SELECT
        toString(properties.$survey_submission_id) AS submission_id,
        argMax(toString(properties['$survey_response_983b1b23-90dd-5072-9f22-fb82854b0cc3']), timestamp) AS rating
    FROM events
    WHERE timestamp >= now() - INTERVAL 30 DAY
      AND timestamp <= now()
      AND event = 'survey sent'
      AND properties.$survey_id = '01a2401e-6acf-0000-7701-72aca99fee54'
      AND properties.environment = 'pilot'
      AND ifNull(properties.context, 'unknown') != 'internal-qa'
      AND ifNull(properties['$survey_response_cc22aaf1-f2a9-5f7e-a20e-0a90d9a95f0d'], 'unknown') != 'internal-qa'
      AND isNotNull(properties.$survey_submission_id)
      AND toString(properties.$survey_submission_id) != ''
      AND toString(properties['$survey_response_983b1b23-90dd-5072-9f22-fb82854b0cc3']) IN ('1', '2', '3', '4', '5')
    GROUP BY submission_id
)
SELECT
    (SELECT uniqExact(supporter_id) FROM unique_activity) AS supporters,
    (SELECT coalesce(sum(action_count), 0) FROM unique_activity) AS actions,
    (SELECT count() FROM ratings WHERE rating IN ('4', '5')) AS helpful,
    (SELECT count() FROM ratings) AS responses,
    now() AS generated_at
