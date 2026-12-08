import { outreachDetails } from './outreach-details.ts';
import { campaign as figma } from './campaign.ts';

export interface Campaign {
  id: string;
  service: string;
  domains: string[];
  serviceUrl: string;
  title: string;
  summary: string;
  request: string;
  checkedAt: string;
  sources: { label: string; url: string }[];
  limitations: string;
  status: 'blocked' | 'partial' | 'uncertain' | 'available';
  category: string;
  evidenceUpdatedAt: string;
  reportUrl: string;
  proactive?: boolean;
  noticeText?: string;
  alertTitle?: string;
  recipient?: { name: string; email: string; reason: string; sourceUrl: string };
  emailSubject?: string;
  emailBody?: string;
}

const checkedAt = 'December 4, 2026';
const communityCaveat = 'These are community reports, not independent tests by Click for Syria. Access can vary by account, network, device, and feature. Review the linked report for changes.';

type ReportEntry = Pick<Campaign, 'id' | 'service' | 'domains' | 'serviceUrl' | 'status' | 'category' | 'summary' | 'evidenceUpdatedAt'> & {
  slug: string;
  limitations?: string;
  sources?: Campaign['sources'];
  proactive?: boolean;
};

function report(entry: ReportEntry): Campaign {
  const { slug, limitations, sources = [], ...fields } = entry;
  const reportUrl = `https://unblocksyria.com/en/services/${slug}`;
  return {
    ...fields,
    proactive: false,
    checkedAt,
    title: `Review ${entry.service} access`,
    request: 'Read the current feature-level report. If you have firsthand experience, use its correction or report-a-change link to contribute a dated observation. Do not submit a test report or claim an experience you did not have.',
    reportUrl,
    sources: [{ label: `Unblock Syria: ${entry.service} access reports`, url: reportUrl }, ...sources],
    limitations: [limitations, communityCaveat].filter(Boolean).join(' '),
  };
}

function outreach(entry: Campaign, recipient: NonNullable<Campaign['recipient']>, observation: string, request: string, noticeText: string): Campaign {
  return {
    ...entry,
    proactive: true,
    noticeText,
    title: `Ask ${entry.service} to review access in Syria`,
    request,
    recipient,
    sources: [...entry.sources, { label: `${entry.service} published contact`, url: recipient.sourceUrl }],
    emailSubject: `Please review ${entry.service} access in Syria`,
    emailBody: `Hello ${recipient.name},\n\n${request}\n\n${observation} The dated report is here: ${entry.reportUrl}\n\nIf another team handles access decisions, could you forward this to them? A public update would help people in Syria know what to expect.\n\nThank you.`,
  };
}

// Reviewed, attributed summaries. No live API, remote code, or automatic report submission.
const catalog: Campaign[] = [
  { ...figma, status: 'blocked', category: 'Design', evidenceUpdatedAt: '2026-11-26', reportUrl: 'https://unblocksyria.com/en/services/figma' },
  report({
    id: 'chatgpt', service: 'ChatGPT', domains: ['chatgpt.com', 'openai.com'], serviceUrl: 'https://chatgpt.com/', slug: 'chatgpt', status: 'blocked', category: 'AI', evidenceUpdatedAt: '2026-12-03',
    summary: 'Unblock Syria records failed ChatGPT web access on September 16 and Android use on September 29, 2026. Syria is absent from OpenAI’s published supported-country list checked December 4.',
    limitations: 'The OpenAI domain is included to surface this ChatGPT report; it does not mean every public OpenAI page is inaccessible.',
    sources: [{ label: 'OpenAI supported countries', url: 'https://help.openai.com/en/articles/7947663-chatgpt-and-openai-api-supported-countries-and-territories' }],
  }),
  report({
    id: 'claude', service: 'Claude', domains: ['claude.ai', 'claude.com', 'anthropic.com'], serviceUrl: 'https://claude.ai/', slug: 'claude', status: 'blocked', category: 'AI', evidenceUpdatedAt: '2026-12-01',
    summary: 'Unblock Syria records failed Claude use and account access on November 25, 2026. Anthropic’s supported-regions policy, effective November 12, does not list Syria.',
    limitations: 'Anthropic’s company website is included as an entry point to this Claude report; a working marketing page does not establish product access.',
    sources: [{ label: 'Anthropic supported-regions policy', url: 'https://www.anthropic.com/legal/supported-regions' }],
  }),
  report({
    id: 'gemini', service: 'Google Gemini', domains: ['gemini.google.com'], serviceUrl: 'https://gemini.google.com/', slug: 'google-gemini', status: 'partial', category: 'AI', evidenceUpdatedAt: '2026-12-03',
    summary: 'A December 2, 2026 report found Gemini chat, image generation, downloads, and free-tier use working in Syria. Paid-plan access remains reported as restricted.',
    limitations: 'This is a report about particular Gemini features, not a claim that all Google services are blocked.',
  }),
  outreach(report({
    id: 'slack', service: 'Slack', domains: ['slack.com'], serviceUrl: 'https://slack.com/', slug: 'slack', status: 'blocked', category: 'Productivity', evidenceUpdatedAt: '2026-11-26',
    summary: 'Unblock Syria records a location-based block on Slack on September 29, 2026, preventing access to the workspace and account routes.',
  }), {
    name: 'Slack support team', email: 'feedback@slack.com', sourceUrl: 'https://slack.com/intl/de-de/kontakt-impressum',
    reason: 'Slack publishes this contact for non-privacy topics. We are asking for clarification and routing to the appropriate access-review team; delivery and a reply are not guaranteed.',
  }, 'Unblock Syria records a location-based block on September 29, 2026, preventing access to Slack.', 'Could you review the reported location block on Slack? If people in Syria are eligible to use Slack, please restore their ability to create accounts and join workspaces. If a restriction still applies, please explain which features it covers.', 'A location block was reported on Slack. Ask Slack to review access to accounts and workspaces.'),
  report({
    id: 'udemy', service: 'Udemy', domains: ['udemy.com'], serviceUrl: 'https://www.udemy.com/', slug: 'udemy', status: 'blocked', category: 'Education', evidenceUpdatedAt: '2026-11-30',
    summary: 'Unblock Syria records failed site and course access on October 8, 2026. Its November update reports a support reply saying restrictions remain under review, without a change to access.',
  }),
  report({
    id: 'coursera', service: 'Coursera', domains: ['coursera.org'], serviceUrl: 'https://www.coursera.org/', slug: 'coursera', status: 'blocked', category: 'Education', evidenceUpdatedAt: '2026-11-23',
    summary: 'Unblock Syria records course and account access blocked by a restriction page on October 8, 2026. Its later update reports escalation to support, not restored access.',
  }),
  report({
    id: 'paypal', service: 'PayPal', domains: ['paypal.com'], serviceUrl: 'https://www.paypal.com/', slug: 'paypal', status: 'blocked', category: 'Payments', evidenceUpdatedAt: '2026-10-23',
    summary: 'Unblock Syria records a site block on August 31, 2026, and Syria missing from the sign-up residence list on September 7.',
    limitations: 'Payment and payout were not separately tested in that record. This is access information, not financial advice or a way around account requirements.',
  }),
  report({
    id: 'apple-app-store', service: 'Apple App Store', domains: ['apps.apple.com'], serviceUrl: 'https://apps.apple.com/', slug: 'apple-app-store', status: 'partial', category: 'Education', evidenceUpdatedAt: '2026-11-06',
    summary: 'Reports differ by App Store feature: sign-in and some downloads worked on October 18, 2026, while an October 22 download showed a country restriction and payment was reported failing.',
    limitations: 'The matched domain is the App Store’s web entry point. This does not establish the availability of other Apple services or every app.',
  }),
  report({
    id: 'gitlab', service: 'GitLab', domains: ['gitlab.com'], serviceUrl: 'https://gitlab.com/', slug: 'gitlab', status: 'blocked', category: 'Development', evidenceUpdatedAt: '2026-11-26',
    summary: 'Unblock Syria records gitlab.com blocked on Syrian fixed and mobile connections on September 13, 2026, while the public about.gitlab.com page loaded.',
    limitations: 'A working company page is not evidence that repositories or account flows work. Sign-up and sign-in were not separately verified.',
  }),
  outreach(report({
    id: 'notion', service: 'Notion', domains: ['notion.com', 'notion.so'], serviceUrl: 'https://www.notion.com/', slug: 'notion', status: 'blocked', category: 'Productivity', evidenceUpdatedAt: '2026-11-26',
    summary: 'Unblock Syria records blocked Notion site and account access on October 1, 2026, and app.notion.com failing on October 2.',
  }), {
    name: 'Notion team', email: 'team@makenotion.com', sourceUrl: 'https://app.notion.com/terms',
    reason: 'Notion publishes this general questions contact in its terms center. We are asking for current eligibility guidance and routing; delivery and a reply are not guaranteed.',
  }, 'Unblock Syria records failed site and account access on October 1, 2026, and app.notion.com access on October 2.', 'Could you review the reported problems reaching Notion and accessing accounts from Syria? If users there are eligible, please restore access. If a restriction still applies, please publish the current access rules.', 'People in Syria have reported trouble accessing Notion accounts. Ask Notion to review the issue.'),
  report({
    id: 'github', service: 'GitHub', domains: ['github.com'], serviceUrl: 'https://github.com/', slug: 'github', status: 'partial', category: 'Development', evidenceUpdatedAt: '2026-11-08',
    summary: 'Public repository cloning and signed-in use were reported working in February 2026. A release-file download timed out on November 7, and paid/private-feature restrictions were reported earlier.',
    limitations: 'One failed release download does not establish a country-wide cause. This record does not cover every GitHub product, including Copilot.',
  }),
  report({
    id: 'canva', service: 'Canva', domains: ['canva.com'], serviceUrl: 'https://www.canva.com/', slug: 'canva', status: 'uncertain', category: 'Design', evidenceUpdatedAt: '2026-11-04', proactive: false,
    summary: 'A February 16, 2026 report shows the Canva Android design workspace and signed-in tools working. Payment, upgrades, and the web landing page were not checked.',
    limitations: 'Incomplete coverage is not evidence of a block. The report inferred account availability from an existing signed-in account rather than a fresh registration.',
  }),
  report({
    id: 'zoom', service: 'Zoom', domains: ['zoom.us', 'zoom.com'], serviceUrl: 'https://www.zoom.com/', slug: 'zoom', status: 'partial', category: 'Productivity', evidenceUpdatedAt: '2026-11-04',
    summary: 'Zoom meetings and sign-in were reported working on September 29, 2026. A paid upgrade failed with Syria absent from the checkout country list.',
    limitations: 'The report does not establish fresh-account sign-up or availability of every Zoom product.',
  }),
  report({
    id: 'replit', service: 'Replit', domains: ['replit.com'], serviceUrl: 'https://replit.com/', slug: 'replit', status: 'available', category: 'Development', evidenceUpdatedAt: '2026-09-28', proactive: false,
    summary: 'A September 28, 2026 report shows Replit’s agent building a page and an Android-created account working on the web. Web phone verification did not complete.',
    limitations: 'The source labels Replit available, but its payment checks only opened checkout without completing a purchase. The email asks about the earlier web verification problem.',
  }),
  report({
    id: 'google-colab', service: 'Google Colab', domains: ['colab.research.google.com'], serviceUrl: 'https://colab.research.google.com/', slug: 'google-colab', status: 'uncertain', category: 'Education', evidenceUpdatedAt: '2026-11-22', proactive: false,
    summary: 'A November test showed the notebook list loading. A December 2 test from Syria found that selecting a paid plan failed before the payment form appeared.',
    limitations: 'The checkout failure does not establish its cause or whether every payment method fails.',
  }),
  report({
    id: 'notebooklm', service: 'Gemini Notebook (NotebookLM)', domains: ['notebooklm.google.com'], serviceUrl: 'https://notebooklm.google.com/', slug: 'notebooklm', status: 'partial', category: 'Education', evidenceUpdatedAt: '2026-12-02',
    summary: 'Notebook creation, PDF summaries, and quizzes worked in a November 10, 2026 report. A December 2 report found paid upgrades failing after redirection to Google One.',
    limitations: 'Unblock Syria now names this product Gemini Notebook. Payment errors alone do not establish their legal or technical cause.',
  }),
  report({
    id: 'wise', service: 'Wise', domains: ['wise.com'], serviceUrl: 'https://wise.com/', slug: 'wise', status: 'blocked', category: 'Payments', evidenceUpdatedAt: '2026-11-12',
    summary: 'Wise’s help center, checked December 4, 2026, lists Syria as unsupported for registration, sign-in, and sending or receiving money. Unblock Syria also records a site block on October 14.',
    limitations: 'Wise’s legal-requests mailbox is for civil information requests, not general access advocacy; we do not direct messages there. This is not financial advice.',
    sources: [{ label: 'Wise location restrictions', url: 'https://wise.com/help/articles/2978049/where-can-i-use-wise' }],
  }),
  report({
    id: 'stripe', service: 'Stripe', domains: ['stripe.com'], serviceUrl: 'https://stripe.com/', slug: 'stripe', status: 'blocked', category: 'Payments', evidenceUpdatedAt: '2026-10-29',
    summary: 'Unblock Syria records dashboard access failing on October 29, 2026, while Stripe’s public site loaded. Syria is absent from Stripe’s supported-business-country list checked December 4.',
    limitations: 'Merchant eligibility and a customer’s ability to pay an overseas merchant are different questions. This record does not prove all Stripe-hosted payments fail or establish the reason.',
    sources: [{ label: 'Stripe global availability', url: 'https://stripe.com/global' }],
  }),
  report({
    id: 'hugging-face', service: 'Hugging Face', domains: ['huggingface.co'], serviceUrl: 'https://huggingface.co/', slug: 'hugging-face', status: 'uncertain', category: 'AI', evidenceUpdatedAt: '2026-09-16', proactive: false,
    summary: 'A September 15, 2026 report found trying and downloading models working. Existing-account sign-in was reported in August; payment and upgrades were not checked.',
    limitations: 'Incomplete checks do not establish a block. An existing signed-in account does not prove that a new user can finish registration.',
  }),
  report({
    id: 'vercel', service: 'Vercel', domains: ['vercel.com'], serviceUrl: 'https://vercel.com/', slug: 'vercel', status: 'partial', category: 'Development', evidenceUpdatedAt: '2026-09-15',
    summary: 'Deployment and dashboard use were reported working in February 2026. A June 11 report found SMS verification unavailable for a Syrian phone number.',
    limitations: 'Payment and upgrades were not checked. We do not use a privacy or security mailbox for an unrelated access request.',
  }),
  report({
    id: 'miro', service: 'Miro', domains: ['miro.com'], serviceUrl: 'https://miro.com/', slug: 'miro', status: 'blocked', category: 'Design', evidenceUpdatedAt: '2026-10-05',
    summary: 'Unblock Syria records a restriction page on miro.com on October 5, 2026, preventing access to the product and account routes.',
    limitations: 'Retrieved source versions disagree about the latest update date. This summary uses the October 5 observation shared by both versions; we do not infer the current legal basis.',
  }),
  report({
    id: 'adobe-creative-cloud', service: 'Adobe Creative Cloud', domains: ['adobe.com'], serviceUrl: 'https://www.adobe.com/creativecloud.html', slug: 'adobe-creative-cloud', status: 'blocked', category: 'Design', evidenceUpdatedAt: '2026-11-15',
    summary: 'Unblock Syria records the Creative Cloud web page returning access denied on October 16, 2026. Account registration, desktop apps, and purchases were not separately checked.',
    limitations: 'The adobe.com match surfaces this Creative Cloud report; it does not claim that every Adobe product or page is blocked.',
  }),
  report({
    id: 'google-drive', service: 'Google Drive', domains: ['drive.google.com'], serviceUrl: 'https://drive.google.com/', slug: 'google-drive', status: 'partial', category: 'Productivity', evidenceUpdatedAt: '2026-12-01',
    summary: 'Uploads, downloads, file viewing, and account access worked in a November 30, 2026 report. Buying additional storage or a paid plan from Syria was reported failing.',
    limitations: 'An AI feature worked using a plan purchased outside Syria; that does not establish local subscription availability. No privacy-office email is used for this access issue.',
  }),
  report({
    id: 'perplexity', service: 'Perplexity', domains: ['perplexity.ai'], serviceUrl: 'https://www.perplexity.ai/', slug: 'perplexity', status: 'partial', category: 'AI', evidenceUpdatedAt: '2026-09-16',
    summary: 'Signed-in search worked in a February 2026 report, and Android image generation worked in September. A February paid-plan checkout failed to finish loading.',
    limitations: 'The payment observation is older than the AI-feature check and does not establish whether checkout still fails today or why it failed.',
  }),
];

const existingAlerts: Record<string, [string, string]> = {
  [figma.id]: ['Did you know Figma sign-ups have been reported blocked in Syria?', 'Ask Figma to restore account access for eligible users.'],
  slack: ['Did you know Slack has been reported blocked in Syria?', 'Ask Slack to review the location block on accounts and workspaces.'],
  notion: ['Did you know Notion has been reported blocked in Syria?', 'Ask Notion to restore account access for eligible users.'],
};
export const campaigns: Campaign[] = catalog.map(entry => {
  if (entry.recipient) {
    const [alertTitle, noticeText] = existingAlerts[entry.id];
    return { ...entry, alertTitle, noticeText };
  }
  const detail = outreachDetails[entry.id];
  if (!detail) throw new Error(`Missing email campaign for ${entry.id}`);
  const recipient = { name: `${entry.service} team`, email: detail.email, sourceUrl: detail.sourceUrl, reason: detail.reason };
  const campaign = outreach(entry, recipient, entry.summary, detail.request, detail.cta);
  return { ...campaign, alertTitle: detail.title, proactive: entry.status === 'blocked' || entry.status === 'partial' };
});
