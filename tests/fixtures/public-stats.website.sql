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
    (SELECT uniqExact(distinct_id) FROM actions) AS supporters,
    (SELECT uniqExact(uuid) FROM actions) AS actions,
    (SELECT count() FROM ratings WHERE rating IN ('4', '5')) AS helpful,
    (SELECT count() FROM ratings) AS responses,
    now() AS generated_at
