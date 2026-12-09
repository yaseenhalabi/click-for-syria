-- CFS welcome | Submitted surveys
WITH responses AS (
  SELECT toString(properties.submission_id) AS submission_id,
    min(timestamp) AS submitted_at,
    argMax(toString(properties.extension_version), timestamp) AS release,
    argMax(ifNull(toString(properties.interest), 'Not answered'), timestamp) AS interest,
    argMax(ifNull(toString(properties.prior_action), 'Not answered'), timestamp) AS prior_action,
    argMax(ifNull(toString(properties.barrier), 'Not answered'), timestamp) AS barrier
  FROM events
  WHERE event = 'onboarding_survey_submitted'
    AND properties.app = 'click-for-syria'
    AND properties.environment = 'pilot'
    AND properties.source = 'onboarding'
    AND ((properties.survey_schema = 1 AND properties.survey_notice_version = 'onboarding-1')
      OR (properties.survey_schema = 2 AND properties.survey_notice_version = 'onboarding-2'))
    AND properties.survey_consent = true
    AND isNotNull(properties.submission_id)
    AND toString(properties.submission_id) != ''
    AND timestamp >= now() - INTERVAL 30 DAY
  GROUP BY submission_id
)
SELECT count() AS submitted_surveys FROM responses;

-- CFS welcome | Interest in taking action
WITH responses AS (
  SELECT toString(properties.submission_id) AS submission_id,
    min(timestamp) AS submitted_at,
    argMax(toString(properties.extension_version), timestamp) AS release,
    argMax(ifNull(toString(properties.interest), 'Not answered'), timestamp) AS interest,
    argMax(ifNull(toString(properties.prior_action), 'Not answered'), timestamp) AS prior_action,
    argMax(ifNull(toString(properties.barrier), 'Not answered'), timestamp) AS barrier
  FROM events
  WHERE event = 'onboarding_survey_submitted'
    AND properties.app = 'click-for-syria'
    AND properties.environment = 'pilot'
    AND properties.source = 'onboarding'
    AND ((properties.survey_schema = 1 AND properties.survey_notice_version = 'onboarding-1')
      OR (properties.survey_schema = 2 AND properties.survey_notice_version = 'onboarding-2'))
    AND properties.survey_consent = true
    AND isNotNull(properties.submission_id)
    AND toString(properties.submission_id) != ''
    AND timestamp >= now() - INTERVAL 30 DAY
  GROUP BY submission_id
)
SELECT interest AS answer, count() AS responses FROM responses
WHERE interest != 'Not answered'
GROUP BY answer ORDER BY responses DESC, answer;

-- CFS welcome | Prior action
WITH responses AS (
  SELECT toString(properties.submission_id) AS submission_id,
    min(timestamp) AS submitted_at,
    argMax(toString(properties.extension_version), timestamp) AS release,
    argMax(ifNull(toString(properties.interest), 'Not answered'), timestamp) AS interest,
    argMax(ifNull(toString(properties.prior_action), 'Not answered'), timestamp) AS prior_action,
    argMax(ifNull(toString(properties.barrier), 'Not answered'), timestamp) AS barrier
  FROM events
  WHERE event = 'onboarding_survey_submitted'
    AND properties.app = 'click-for-syria'
    AND properties.environment = 'pilot'
    AND properties.source = 'onboarding'
    AND ((properties.survey_schema = 1 AND properties.survey_notice_version = 'onboarding-1')
      OR (properties.survey_schema = 2 AND properties.survey_notice_version = 'onboarding-2'))
    AND properties.survey_consent = true
    AND isNotNull(properties.submission_id)
    AND toString(properties.submission_id) != ''
    AND timestamp >= now() - INTERVAL 30 DAY
  GROUP BY submission_id
)
SELECT prior_action AS answer, count() AS responses FROM responses
WHERE prior_action != 'Not answered'
GROUP BY answer ORDER BY responses DESC, answer;

-- CFS welcome | Barriers to action
WITH responses AS (
  SELECT toString(properties.submission_id) AS submission_id,
    min(timestamp) AS submitted_at,
    argMax(toString(properties.extension_version), timestamp) AS release,
    argMax(ifNull(toString(properties.interest), 'Not answered'), timestamp) AS interest,
    argMax(ifNull(toString(properties.prior_action), 'Not answered'), timestamp) AS prior_action,
    argMax(ifNull(toString(properties.barrier), 'Not answered'), timestamp) AS barrier
  FROM events
  WHERE event = 'onboarding_survey_submitted'
    AND properties.app = 'click-for-syria'
    AND properties.environment = 'pilot'
    AND properties.source = 'onboarding'
    AND ((properties.survey_schema = 1 AND properties.survey_notice_version = 'onboarding-1')
      OR (properties.survey_schema = 2 AND properties.survey_notice_version = 'onboarding-2'))
    AND properties.survey_consent = true
    AND isNotNull(properties.submission_id)
    AND toString(properties.submission_id) != ''
    AND timestamp >= now() - INTERVAL 30 DAY
  GROUP BY submission_id
)
SELECT barrier AS answer, count() AS responses FROM responses
WHERE barrier != 'Not answered'
GROUP BY answer ORDER BY responses DESC, answer;

-- CFS welcome | Private response log
WITH responses AS (
  SELECT toString(properties.submission_id) AS submission_id,
    min(timestamp) AS submitted_at,
    argMax(toString(properties.extension_version), timestamp) AS release,
    argMax(ifNull(toString(properties.interest), 'Not answered'), timestamp) AS interest,
    argMax(ifNull(toString(properties.prior_action), 'Not answered'), timestamp) AS prior_action,
    argMax(ifNull(toString(properties.barrier), 'Not answered'), timestamp) AS barrier,
    argMax(ifNull(toString(properties.barrier_detail), ''), timestamp) AS barrier_detail
  FROM events
  WHERE event = 'onboarding_survey_submitted'
    AND properties.app = 'click-for-syria'
    AND properties.environment = 'pilot'
    AND properties.source = 'onboarding'
    AND ((properties.survey_schema = 1 AND properties.survey_notice_version = 'onboarding-1')
      OR (properties.survey_schema = 2 AND properties.survey_notice_version = 'onboarding-2'))
    AND properties.survey_consent = true
    AND isNotNull(properties.submission_id)
    AND toString(properties.submission_id) != ''
    AND timestamp >= now() - INTERVAL 30 DAY
  GROUP BY submission_id
)
SELECT submitted_at, submission_id, interest, prior_action, barrier, barrier_detail, release FROM responses ORDER BY submitted_at DESC LIMIT 1000;
