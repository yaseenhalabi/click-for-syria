export interface OutreachDetails { email: string; sourceUrl: string; reason: string; title: string; cta: string; request: string }
export const outreachDetails: Record<string, OutreachDetails> = {
  "chatgpt": {
    "email": "support@openai.com",
    "sourceUrl": "https://play.google.com/store/apps/details?id=com.openai.chatgpt",
    "reason": "The publisher lists this address for app support or feedback. The draft can be routed to the team responsible for availability.",
    "title": "Did you know people in Syria have reported being blocked from ChatGPT?",
    "cta": "Ask OpenAI to review web and mobile access.",
    "request": "Please review the reported web and Android access failures in Syria and expand access for eligible users."
  },
  "claude": {
    "email": "support+android@anthropic.com",
    "sourceUrl": "https://play.google.com/store/apps/details?id=com.anthropic.claude",
    "reason": "The publisher lists this address for app support or feedback. The draft can be routed to the team responsible for availability.",
    "title": "Did you know people in Syria have reported being unable to use Claude?",
    "cta": "Ask Anthropic to review access to Claude accounts.",
    "request": "Please route this request to the team responsible for Claude availability. Could they review account eligibility in Syria and publish a path to access for eligible users?"
  },
  "gemini": {
    "email": "apps-help@google.com",
    "sourceUrl": "https://play.google.com/store/apps/details?id=com.google.android.apps.bard",
    "reason": "The publisher lists this address for app support or feedback. The draft can be routed to the team responsible for availability.",
    "title": "Did you know people in Syria have reported trouble upgrading Gemini?",
    "cta": "Free chat worked in the cited test. Ask Google to review paid upgrades.",
    "request": "Please review access to paid Gemini plans from Syria and publish which upgrade options are available to eligible users."
  },
  "udemy": {
    "email": "android@udemy.com",
    "sourceUrl": "https://play.google.com/store/apps/details?id=com.udemy.android",
    "reason": "The publisher lists this address for app support or feedback. The draft can be routed to the team responsible for availability.",
    "title": "Did you know learners in Syria have reported being unable to access Udemy courses?",
    "cta": "Ask Udemy to review course access.",
    "request": "Please forward this to the team responsible for regional availability. Could they review the reported restrictions on course access from Syria and restore access wherever possible?"
  },
  "coursera": {
    "email": "coursera-android@coursera.org",
    "sourceUrl": "https://play.google.com/store/apps/details?id=org.coursera.android",
    "reason": "The publisher lists this address for app support or feedback. The draft can be routed to the team responsible for availability.",
    "title": "Did you know learners in Syria have reported being blocked from Coursera?",
    "cta": "Ask Coursera to review access to courses and accounts.",
    "request": "Could you route this to the team handling course availability? Please review the reported restriction page and restore course and account access for eligible learners in Syria."
  },
  "paypal": {
    "email": "app-feedback@paypal.com",
    "sourceUrl": "https://play.google.com/store/apps/details?id=com.paypal.android.p2pmobile",
    "reason": "The publisher lists this address for app support or feedback. The draft can be routed to the team responsible for availability.",
    "title": "Did you know Syria was missing from PayPal’s sign-up country list in a reported test?",
    "cta": "Ask PayPal to review registration eligibility.",
    "request": "Please review registration availability for people living in Syria and explain the eligibility criteria and any planned changes."
  },
  "apple-app-store": {
    "email": "contactus.de@euro.apple.com",
    "sourceUrl": "https://www.apple.com/de/contact/",
    "reason": "Apple lists this regional corporate contact. The draft asks for routing to App Store availability.",
    "title": "Did you know some App Store downloads have been reported restricted in Syria?",
    "cta": "Ask Apple to review download and billing availability.",
    "request": "Please route this request to App Store availability. Could the team review the reported country restriction on some downloads and publish which downloads and payment options work for customers in Syria?"
  },
  "gitlab": {
    "email": "contributors@gitlab.com",
    "sourceUrl": "https://about.gitlab.com/community/contribute/",
    "reason": "GitLab lists this address for its Contributor Success team. The request concerns access for contributors.",
    "title": "Did you know contributors in Syria have reported being blocked from GitLab.com?",
    "cta": "Ask GitLab how contributors in Syria can participate.",
    "request": "Could the Contributor Success team publish how contributors located in Syria can participate today, and route the reported GitLab.com access restriction to the team that reviews service availability?"
  },
  "github": {
    "email": "policy@github.com",
    "sourceUrl": "https://github.com/github/innovationgraph/blob/main/docs/datasheet.md",
    "reason": "GitHub publishes this developer policy team address for inquiries about its developer data. The draft requests routing for a regional policy question.",
    "title": "Did you know developers in Syria have reported restrictions on paid GitHub features?",
    "cta": "Public repositories worked in testing. Ask about paid and private features.",
    "request": "Could the developer policy team clarify access to paid features and private repositories for developers in Syria and review the restrictions described in the linked report?"
  },
  "canva": {
    "email": "android-app@canva.com",
    "sourceUrl": "https://play.google.com/store/apps/details?id=com.canva.editor",
    "reason": "The publisher lists this address for app support or feedback. The draft can be routed to the team responsible for availability.",
    "title": "Which Canva upgrades are available in Syria?",
    "cta": "The Android editor worked in testing. Help clarify paid-plan availability.",
    "request": "Could you publish which paid plans and account upgrades people in Syria can use? The linked report documents use of the Android editor but leaves paid access unclear."
  },
  "zoom": {
    "email": "info@zoom.us",
    "sourceUrl": "https://play.google.com/store/apps/details?id=us.zoom.videomeetings",
    "reason": "The publisher lists this address for app support or feedback. The draft can be routed to the team responsible for availability.",
    "title": "Did you know a user in Syria reported being unable to upgrade Zoom?",
    "cta": "Meetings worked in testing. Ask Zoom to review paid-plan checkout.",
    "request": "Please review the missing Syria option at checkout and publish which Zoom plans eligible residents can purchase."
  },
  "replit": {
    "email": "support@replit.com",
    "sourceUrl": "https://play.google.com/store/apps/details?id=com.replit.app",
    "reason": "The publisher lists this address for app support or feedback. The draft can be routed to the team responsible for availability.",
    "title": "Can people in Syria finish Replit’s web phone verification?",
    "cta": "Core use was reported working. Ask Replit about web verification.",
    "request": "A community test reported successful use of Replit but difficulty completing web phone verification. Could you confirm which sign-up routes work for Syrian numbers and review any remaining verification issue?"
  },
  "google-colab": {
    "email": "colab-eu-support@google.com",
    "sourceUrl": "https://research.google.com/colaboratory/contact_info.html",
    "reason": "Google publishes this regional Colab support address. The draft asks for routing to the Colab team.",
    "title": "Did you know a paid Colab upgrade failed in a test from Syria?",
    "cta": "Ask the Colab team to review the payment step.",
    "request": "Please review the payment error reported when selecting a Colab plan from Syria. Could you fix access for eligible users and publish which plans they can buy?"
  },
  "notebooklm": {
    "email": "notebooklm-user-support@google.com",
    "sourceUrl": "https://play.google.com/store/apps/details?id=com.google.android.apps.labs.language.tailwind",
    "reason": "The publisher lists this address for app support or feedback. The draft can be routed to the team responsible for availability.",
    "title": "Did you know a NotebookLM upgrade failed in a test from Syria?",
    "cta": "Free notebooks worked. Ask Google about the upgrade step.",
    "request": "Please review the reported upgrade failure after NotebookLM redirects to Google One from Syria and publish which paid features eligible users can access."
  },
  "wise": {
    "email": "support@wise.com",
    "sourceUrl": "https://play.google.com/store/apps/details?id=com.transferwise.android",
    "reason": "The publisher lists this address for app support or feedback. The draft can be routed to the team responsible for availability.",
    "title": "Did you know Wise lists Syria as unsupported?",
    "cta": "Ask Wise to clarify what would allow it to expand coverage.",
    "request": "Could you review service availability for residents of Syria and publish any changes to eligibility or timing when possible?"
  },
  "stripe": {
    "email": "androiddashboard@stripe.com",
    "sourceUrl": "https://play.google.com/store/apps/details?id=com.stripe.android.dashboard",
    "reason": "The publisher lists this address for app support or feedback. The draft can be routed to the team responsible for availability.",
    "title": "Did you know Stripe Dashboard access has been reported blocked in Syria?",
    "cta": "Ask Stripe to review dashboard access and merchant eligibility.",
    "request": "Please route this to the Dashboard and availability teams. Could they review the reported access failure and clarify options for eligible businesses based in Syria?"
  },
  "hugging-face": {
    "email": "billing@huggingface.co",
    "sourceUrl": "https://discuss.huggingface.co/t/issue-with-stripe-integration-for-pro-subscription/87412",
    "reason": "Hugging Face directs subscription questions to this billing address.",
    "title": "Which Hugging Face plans can people in Syria purchase?",
    "cta": "Model downloads worked in testing. Help clarify subscription access.",
    "request": "Could you publish which Hugging Face subscriptions and billing options are available to people in Syria? The linked testing documents model access but leaves paid upgrades unconfirmed."
  },
  "vercel": {
    "email": "registration@vercel.com",
    "sourceUrl": "https://community.vercel.com/t/cant-sign-up-for-vercel-sms-verification-not-available-in-sri-lanka/6504",
    "reason": "Vercel’s community support identifies this mailbox for registration difficulties.",
    "title": "Did you know a Syrian number failed Vercel’s SMS verification in a reported test?",
    "cta": "Ask Vercel to review sign-up with Syrian numbers.",
    "request": "Could you review support for Syrian phone numbers during account verification and publish a working registration route for eligible users?"
  },
  "miro": {
    "email": "feedback@miro.com",
    "sourceUrl": "https://play.google.com/store/apps/details?id=com.realtimeboard",
    "reason": "The publisher lists this address for app support or feedback. The draft can be routed to the team responsible for availability.",
    "title": "Did you know people in Syria have reported being blocked from Miro?",
    "cta": "Ask Miro to review its workspace restrictions.",
    "request": "Please review the restriction page reported by users in Syria, restore workspace access for eligible users, and explain any restrictions that remain."
  },
  "adobe-creative-cloud": {
    "email": "contact.de@adobe.com",
    "sourceUrl": "https://www.adobe.com/de/about-adobe/impressum.html",
    "reason": "Adobe publishes this regional corporate contact. The draft requests routing to Creative Cloud availability.",
    "title": "Did you know Adobe’s Creative Cloud page returned “access denied” in a test from Syria?",
    "cta": "Ask Adobe to review access to Creative Cloud.",
    "request": "Please route this to Creative Cloud availability. Could the team review the reported access denial on the Creative Cloud page and clarify eligibility for people in Syria?"
  },
  "google-drive": {
    "email": "apps-help@google.com",
    "sourceUrl": "https://play.google.com/store/apps/details?id=com.google.android.apps.docs",
    "reason": "The publisher lists this address for app support or feedback. The draft can be routed to the team responsible for availability.",
    "title": "Did you know buying extra Google Drive storage failed in a test from Syria?",
    "cta": "File uploads worked. Ask Google to review storage upgrades.",
    "request": "Please review the reported failure when buying additional Drive storage in Syria and clarify which Google One storage plans eligible users can purchase."
  },
  "perplexity": {
    "email": "support@perplexity.ai",
    "sourceUrl": "https://www.perplexity.ai/help-center/en/articles/11187416-which-perplexity-subscription-plan-is-right-for-you",
    "reason": "Perplexity lists this support mailbox for subscription and billing questions.",
    "title": "Did you know a paid Perplexity upgrade failed in a test from Syria?",
    "cta": "Search worked in testing. Ask Perplexity to review checkout.",
    "request": "Could you review paid subscription checkout for users in Syria and clarify the currently available plans and payment routes?"
  }
};
