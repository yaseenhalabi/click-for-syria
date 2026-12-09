export default function UsageDisclosure({ id }: { id: string }) {
  return <div id={id} className="muted">
    <p>Help Click for Syria improve action preparation. If you agree, PostHog in the US receives daily counts of details and previews opened, draft and report requests, copy attempts and successes, and limited action-failure codes. Optional pilot tasks also report steps, completion, review confirmation and whether you needed help. No company, page, draft, signature or clipboard contents are included.</p>
    <p>A random installation ID links these pseudonymous records across days. Records include the observation date, extension and measurement versions, and consent details. Daily counts are sent after the day closes; delivery reveals network and arrival-time information. These actions can suggest an interest in advocacy for Syria.</p>
    <p>Site encounters, reminders and notice funnels stay local under the separate local-count setting. Pending usage data expires within seven days; PostHog retains received events for one year under the current free plan, unless deleted earlier on request. Withdrawing stops collection and clears pending uploads and the active ID, but does not delete data already received. Faris Siddiqui can review the disclosed counts and task responses to improve the extension. All features work with sharing off. Feedback has separate consent. <a href={chrome.runtime.getURL('privacy.html')} target="_blank" rel="noreferrer">Privacy and deletion requests</a>.</p>
  </div>;
}

