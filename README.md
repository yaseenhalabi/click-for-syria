# Click for Syria

Version 1.1.0 is an invited desktop Chrome pilot for one Figma access campaign. It presents dated evidence, a published contact, and a complete email preview. The participant chooses whether to open Gmail, copy the message, or take no action. It does not bypass regional restrictions or send messages automatically.

## Install the pilot

Download the versioned ZIP, extract it into a permanent folder, then open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select its `dist` folder. Visit https://www.figma.com/ to see the campaign. See [installation and recovery](docs/INSTALL.md).

## Develop

The stack remains React 19, TypeScript, Vite, CRXJS, and Manifest V3. Use `npm ci`, `npm run dev`, `npm run lint`, and `npm run build`. The popup and content script share local preferences. The content UI lives in a Shadow DOM; storage changes update open notices immediately.

The pilot campaign is defined in `src/shared/campaign.ts`. Only Figma HTTPS domains receive the content script. No tabs permission, analytics requests, or new tracking identifiers are used. Legacy source and local beta data are retained for history and rollback but are not active pilot flows.

`VITE_PILOT_SITE_URL` selects the installation, feedback, and privacy destination at build time. Set it to the verified preview URL for preview packages; the default is the production website. Do not distribute a package until that destination serves the pilot.

## Release and research

- [Campaign evidence](docs/CAMPAIGN_EVIDENCE.md)
- [Release, packaging, and rollback](docs/RELEASE.md)
- [Weekend research protocol](docs/PILOT_RESEARCH.md)
- [Development decisions](DEVELOPMENT_LOG.md)

The Friday delivery target is a verified release for invited testing. Human pilot findings, recipient responses, and changes to access must be reported separately. Draft requests and copied messages are not sent-email or impact metrics.

## Original contributors

Faris Siddiqui, Yaseen Halabi, Sumaiya Farook, and Manha Mirza created the original hackathon project. The historical multi-channel implementation is retained in Git history.
