import type { CaptureEvent } from './capture.ts';
import type { Environment } from './measurement.ts';

export const onboardingSurveyVersion = 2;
export const onboardingSurveyNotice = 'onboarding-2';
export const onboardingDetailLimit = 300;
export const onboardingSurveyEvent = 'onboarding_survey_submitted';
export const onboardingQuestions = [
  { key: 'interest', label: 'How interested are you in speaking up for digital access in Syria?', options: ['Very interested', 'Somewhat interested', 'Not very interested', 'Not at all interested', 'Not sure yet', 'Prefer not to say'] },
  { key: 'prior_action', label: 'Before today, had you taken action on this issue?', options: ['Yes', 'No, but I had considered it', 'No, I had not considered it', 'Prefer not to say'] },
  { key: 'barrier', label: 'What is the biggest barrier for you?', options: ['This issue is new to me', 'Not sure how to help', 'Time or effort', 'Unsure it would make a difference', 'Other priorities', 'No barrier right now', 'Something else', 'Prefer not to say'] },
] as const;
export type OnboardingAnswers = Partial<Record<typeof onboardingQuestions[number]['key'] | 'barrier_detail', string>>;
export interface OnboardingSurveyInput { submissionId: string; surveyConsent: true; noticeVersion: string; answers: OnboardingAnswers }
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function validOnboardingAnswers(value: unknown): value is OnboardingAnswers {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value);
  return entries.length > 0 && entries.every(([key, answer]) => {
    if (key === 'barrier_detail') return (value as OnboardingAnswers).barrier === 'Something else' && typeof answer === 'string' && answer.trim().length > 0 && answer.length <= onboardingDetailLimit;
    const question = onboardingQuestions.find(item => item.key === key);
    return question && typeof answer === 'string' && (question.options as readonly string[]).includes(answer);
  });
}
export function validateOnboardingSurvey(input: OnboardingSurveyInput) {
  if (!input || input.surveyConsent !== true || input.noticeVersion !== onboardingSurveyNotice) throw new Error('Review the survey notice and agree before sending.');
  if (!uuid.test(input.submissionId) || !validOnboardingAnswers(input.answers)) throw new Error('Choose at least one listed answer, or skip the survey.');
  if (Object.keys(input).some(key => !['submissionId', 'surveyConsent', 'noticeVersion', 'answers'].includes(key))) throw new Error('Unexpected survey fields. Reopen the guide to try again.');
}
export function createOnboardingSurvey(input: OnboardingSurveyInput, release: string, environment: Environment, now: number): CaptureEvent {
  validateOnboardingSurvey(input);
  return {
    event: onboardingSurveyEvent, uuid: crypto.randomUUID(), distinct_id: `onboarding_${input.submissionId}`,
    timestamp: new Date(now).toISOString(), options: { process_person_profile: false },
    properties: { app: 'click-for-syria', environment, source: 'onboarding', extension_version: release,
      survey_schema: onboardingSurveyVersion, survey_notice_version: onboardingSurveyNotice, survey_consent: true,
      submission_id: input.submissionId, ...input.answers, $geoip_disable: true },
  };
}
export function validOnboardingSurvey(event: CaptureEvent): boolean {
  const p = event.properties;
  const answerKeys = [...onboardingQuestions.map(q => q.key), 'barrier_detail'];
  const answers = Object.fromEntries(answerKeys.filter(key => p[key] !== undefined).map(key => [key, p[key]]));
  const validNotice = (p.survey_schema === 1 && p.survey_notice_version === 'onboarding-1' && p.barrier_detail === undefined) ||
    (p.survey_schema === onboardingSurveyVersion && p.survey_notice_version === onboardingSurveyNotice);
  const allowed = ['app', 'environment', 'source', 'extension_version', 'survey_schema', 'survey_notice_version', 'survey_consent', 'submission_id', '$geoip_disable', 'event_id', ...answerKeys];
  return event.event === onboardingSurveyEvent && uuid.test(event.uuid) && typeof p.submission_id === 'string' && uuid.test(p.submission_id) &&
    event.distinct_id === `onboarding_${p.submission_id}` && event.options.process_person_profile === false &&
    p.app === 'click-for-syria' && ['pilot', 'qa'].includes(String(p.environment)) && p.source === 'onboarding' &&
    validNotice && p.survey_consent === true &&
    p.$geoip_disable === true && typeof p.extension_version === 'string' && /^\d+\.\d+\.\d+$/.test(p.extension_version) &&
    Number.isFinite(Date.parse(event.timestamp)) && (p.event_id === undefined || p.event_id === event.uuid) &&
    Object.keys(p).every(key => allowed.includes(key)) && validOnboardingAnswers(answers);
}
