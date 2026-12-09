## 1.5.6 delivery update

Fresh notice 2026-12-08.3 consent is required. Schema-3 action counts are sent in five-minute batches while Chrome runs, including the current day, to support aggregate public participation totals. Individual action times remain excluded, but the processor can infer approximate tool-use timing from arrivals. All company, URL, content and passive browsing exclusions remain. Hosted and bundled notices must match. Existing store submissions are not changed by packaging this release.

# Current addition for 1.5.4

The optional welcome survey now allows a 300-character explanation when Something else is selected. It is sent as written only with the separate survey agreement and Send answers. The form asks people to omit names, contact details and private information. Update the voluntary user-provided communications disclosure to include this text. Survey schema 2 uses notice onboarding-2; original choice-only queued submissions keep their old contract. No permission or behavioral-analytics collection changes. The hosted privacy notice includes this addition. Existing store submissions remain untouched.

# Current addition for 1.5.3

The welcome guide includes a separately consented, optional three-question survey (interest, prior action, and barriers). It sends only chosen enumerated answers, a per-submission reference, time, release, schema, notice and environment metadata to PostHog US. It does not use the analytics installation ID, enable usage sharing, or collect names, email, location, browsing information or free text. Answers can reveal advocacy interest. Private results are reviewed by Faris; they do not feed public community stats. Skip sends nothing. The hosted notice includes this addition; permissions are unchanged.

Reviewer walkthrough: Show me how → Continue → answer or Skip survey → review the expanded usage-sharing disclosure → Try it on Figma. The survey checkbox and Send answers are separate from the usage-sharing checkbox. Leave both off to use all action tools. Settings → Show welcome guide reopens the guide; a recent submitted survey shows its receipt instead of asking again.

Carry this voluntary submission into the existing user-provided data/activity disclosures, and mention it in the PostHog host and storage justifications. Review saved store fields before uploading 1.5.3. The earlier 1.5.1 store submission is untouched by this work. The historical handoff below records earlier checks, not current listing status.

---

# Click for Syria BETA 1.5.1

## Publication status, December 8, 2026

The current notice is published at https://www.clickforsyria.com/privacy.html. An unauthenticated request returned the exact bytes of `dist/privacy.html` in release 1.5.1 (SHA-256 `4b99041889897562e5c5079b9fc93bdbfe22618bfdac6f5a29cbdb3e2349aafb`). The old pilot privacy URL serves the same notice.

The inspected Chrome Web Store publisher account had zero items. No dashboard disclosure fields or certifications have been submitted or verified. The text below is a handoff for the listing, not a claim that a store submission is complete.

## Short store description

Click for Syria shows reported access issues on supported services and lets you prepare an email asking a company to review access in Syria. You review and send each message yourself.

## Privacy disclosure for the listing

The extension matches supported sites locally. Optional usage sharing starts off and the expanded 1.5.0 contract requires fresh consent. With consent, PostHog US Cloud receives batched counts with coarse observation dates of deliberate detail/preview opens, draft/report requests, copy attempts/successes and allowlisted action failures. Optional pilot tasks report started attempts, preparation steps, review confirmation and help-needed self-reports. A random installation reference links these pseudonymous records across days; records include observation date, release, schema and consent metadata. No company, URL, domain, page content, recipient, draft, signature, clipboard content or raw error is included. Automatic exposure, reminders, suppression, dismissal and notice funnels remain local under separate permission. Task records contain no free text or browsing details.

No autocapture, replay, identify, person-profile processing, GeoIP enrichment or new permissions. Network and arrival-time metadata remains visible to the processor. Pending usage expires within seven days; the verified PostHog free plan retains received events for one year, with earlier deletion requests to Faris. Withdrawal stops remote collection and clears pending behavioral data and active identity, without claiming to delete received records. All features remain usable without sharing.
Feedback is optional. If you separately agree and send it, Faris can read your answers, selected company and context through PostHog US Cloud. When you choose Open Gmail draft, Google receives the recipient, subject, body and any signature. You choose whether to send the email. Contact faris@siddiqui.md for data requests.

## Privacy practices and permissions

Describe the stored preferences, optional signature and local counts, voluntary feedback, pseudonymous user activity and email handoff in the dashboard using the categories and definitions shown there. Include text people can type into feedback. Use `https://www.clickforsyria.com/privacy.html` as the privacy policy URL. An extension-internal link alone cannot serve reviewers who have not installed it.

- Storage keeps user settings, cooldowns, optional local counts, consent choices, deletion references, and submitted items waiting for delivery.
- Alarms retry queued submissions and wake only when action batches await delivery. The extension requests access to the configured US PostHog endpoint for consented actions and submitted feedback.
- Named service domains allow the extension to recognize supported pages and show campaign notices. The catalog, user interface and executable scripts ship in the package.
- Only make dashboard certifications that match actual operations, including any other tools used to store, export or read participant data.

## Dashboard field handoff

Single purpose: Help people review reported access restrictions affecting Syria and prepare a message or open an access-report route for a supported service. Users review each draft and decide whether to send it.

Privacy policy URL: https://www.clickforsyria.com/privacy.html

Remote code: No. The catalog, interface and executable code ship in the package. The PostHog request sends consented records; it does not download code to execute.

Permission justifications:

| Permission | Justification |
| --- | --- |
| storage | Save notice preferences, optional signatures and local counts, consent choices, deletion references, and pending submissions on the device. |
| alarms | Retry authorized submissions and deliver pending action batches after about five minutes. No browsing heartbeat is sent. |
| Named service hosts | Match supported hostnames locally and display the extension's access notice and action interface on those pages. |
| us.i.posthog.com | Send optional, consented batched action totals and pilot-task records, and separately consented feedback, over HTTPS. |

Data-category review for the dashboard:

| Handling in 1.5.1 | Disclosure to carry into the corresponding dashboard category |
| --- | --- |
| Optional signature, user-entered feedback, installation and submission references | Account for identifying information and persistent identifiers. The installation reference is pseudonymous; do not describe the extension as collecting no user data. A signature stays local unless the user hands a draft to Gmail. |
| Edited advocacy drafts and submitted feedback | Disclose user-provided communications. Gmail receives draft text on the user's handoff; PostHog receives only explicitly submitted feedback text, never advocacy drafts. |
| Supported hostname matching and optional per-service local counts | Disclose local browsing-related handling. No URLs, domains or automatic exposure records enter usage uploads. |
| Batched tool-action totals and optional pilot-task records | Disclose user activity with opt-in consent, coarse dates, release/consent metadata and an installation reference. |
| IP/network metadata received while processing requests | Preserve the notice's explanation. GeoIP enrichment is disabled, but this does not hide the network address from providers. Check the dashboard's current location/IP definition when selecting categories. |

These are mappings from the inspected implementation. Confirm the exact checkbox definitions after a store item exists. Local-only handling still requires disclosure under [Google's user-data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq); the [dashboard guide](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy) requires the listing and policy to agree. The extension does not intentionally collect passwords, authentication cookies, payment details, health data or page contents. Broad host permissions are not evidence that those data are collected. Do not make an account-wide certification without checking actual operations.

## Reviewer walkthrough for 1.5.2

Install the store ZIP. A welcome tab opens automatically: choose Show me how, then Continue. Leave the optional usage-sharing checkbox off and choose Try it on Figma to see the notice or corner launcher. Settings → Show welcome guide reopens the guide. This release changes onboarding only; it retains the 1.5.1 privacy notice and collection contract. Open the toolbar, search for PayPal and review an editable draft. Opening Gmail passes the draft to Gmail. No message needs to be sent. Settings contains both the usage switch and the bundled privacy notice. Feedback has a separate consent choice.

## Before public distribution

1. Enter the published privacy URL in the store dashboard and compare the saved disclosures with this document. Publication and unauthenticated access were verified for 1.5.1; the collection contract remains the one introduced in 1.5.0.
2. Verify who controls the data, who has PostHog access, the active retention settings and IP handling. Verify the applicable processor agreements and transfer arrangements for the regions you enable.
3. Test the access and deletion workflow with a synthetic analytics reference and a feedback reference, including older records and exports. Record the result. Treat emailed data requests independently of whether someone opts out.
4. Confirm the intended tester regions and age range. Linked actions or feedback can suggest political opinions in this context. Obtain jurisdiction-specific legal advice on sensitive data, children and transfers where applicable.

References: [Chrome user data policy](https://developer.chrome.com/docs/webstore/program-policies/limited-use), [Chrome privacy policy requirements](https://developer.chrome.com/docs/webstore/program-policies/privacy), [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng), [PostHog DPA](https://posthog.com/dpa).
