# Click for Syria

Version 1.2.0 is an invited desktop Chrome pilot covering 25 services. Quiet notices connect ordinary browsing to dated access evidence and useful actions. Figma, Slack, and Notion have reviewed email flows; other services link to current reports. The participant chooses whether to open Gmail, copy the message, or take no action. It does not bypass regional restrictions or send messages automatically.

## Install the pilot

Download the versioned ZIP, extract it into a permanent folder, then open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select its `dist` folder. Pin the extension and choose a service from its menu for a guided example. For natural-use testing, browse normally before trying a guided task. See [installation and recovery](docs/INSTALL.md).

## Develop

The stack remains React 19, TypeScript, Vite, CRXJS, and Manifest V3. Use `npm ci`, `npm run dev`, `npm run lint`, and `npm run build`. The popup and content script share local preferences. The content UI lives in a Shadow DOM; storage changes update open notices immediately.

The reviewed catalog is defined in `src/shared/campaigns.ts`; its 30 precise HTTPS domain patterns generate the manifest. `src/background.ts` serializes service controls, persistent notice cooldowns, and optional local usage counts. No tabs permission or remote analytics is used. Counts are off by default and shared only by voluntary export. Legacy source and local beta data are retained for history and rollback but are not active pilot flows.

`VITE_PILOT_SITE_URL` selects the installation, feedback, and privacy destination at build time. Set it to the verified preview URL for preview packages; the default is the production website. Do not distribute a package until that destination serves the pilot.

## Release and research

- [Service coverage and integration assessment](docs/COVERAGE.md)
- [Measurement definitions](docs/MEASUREMENT.md)
- [Original Figma evidence](docs/CAMPAIGN_EVIDENCE.md)
- [Release, packaging, and rollback](docs/RELEASE.md)
- [Weekend research protocol](docs/PILOT_RESEARCH.md)
- [Development decisions](DEVELOPMENT_LOG.md)

The Friday delivery target is a verified release for invited testing. Human pilot findings, recipient responses, and changes to access must be reported separately. Draft requests and copied messages are not sent-email or impact metrics.

## Original contributors

Faris Siddiqui, Yaseen Halabi, Sumaiya Farook, and Manha Mirza created the original hackathon project. The historical multi-channel implementation is retained in Git history.
