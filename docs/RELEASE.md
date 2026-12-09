# Release the invited beta

Build both packages from the same extension directory. The manual ZIP contains installation instructions and a dist folder. The store ZIP contains the extension files at its root. Each archive has a SHA-256 checksum. The manual release manifest also records a checksum for every packaged extension file.

## Build and package

For Faris's installed copy, work only in `~/Downloads/click-for-syria` on `beta`. The folder name stays fixed when the version changes. The old `~/Downloads/click-for-syria-1.4.0` path is a compatibility symlink for Chrome’s existing registration; preserve it. Both paths reach the same checkout and `dist/`. Run `npm ci` when dependencies change, edit the source here, and run the build and tests below. Commit source and matching `dist/` together, push with `git push origin beta`, then click Reload for the existing extension in Chrome Profile 10. Refresh already-open supported tabs. Keep `.env.local`, installation backups, and release ZIPs out of Git. Older source folders are retained as archives.

Use the public ingestion configuration in .env.example with the pilot PostHog project, approved survey ID, hosted site URL and pilot environment. Only the configured PostHog region receives host permission. Supply the site URL used in the build to the packaging command.

```sh
npm run build:pilot
node --test tests/*.test.ts tests/*.test.cjs
node --experimental-vm-modules tests/packaged-privacy.cjs
# Commit reviewed source and matching dist before packaging.
python3 scripts/package-release.py --output releases/click-for-syria-1.5.5.zip --site-url https://click-for-syria-pilot-fs4320.vercel.app
```

Upload click-for-syria-1.5.5-store.zip to the unlisted store listing. Provide the public privacy policy URL in the dashboard. Testers using manual installs can update the contents of their existing dist folder from click-for-syria-1.5.5.zip and reload.

## Verify the release

The packager requires a clean Git checkout and an exact match between `dist/` and its committed files. The manual ZIP's `release.json` records the source commit, tree, repository, branch, and runtime checksums. Both ZIPs have adjacent SHA-256 files. Existing ZIPs and checksums cannot be overwritten. Increment the version, rebuild, commit, and use new archive names for changed releases. The old 1.4.2 ZIPs were replaced with different contents and are retained only as historical artifacts; their earlier test report does not certify those replacements.

Extract the new manual ZIP into an ignored temporary directory under `test-results/`. Set `EXTENSION_DIST` to that extracted `dist/`, `PLAYWRIGHT_MODULE` to an installed Playwright module, and `CHROME_EXECUTABLE` to Chrome for Testing. Run `node tests/onboarding.cjs`, `node --test tests/consent-worker.test.cjs`, `node tests/toolbar-menu.cjs`, and `node tests/corner-launcher.cjs`. Run `node --experimental-vm-modules tests/packaged-privacy.cjs "$EXTENSION_DIST"` too. Check the ZIP's SHA-256 and every file against `release.json`, then compare its runtime to the installed `dist/`. These checks must pass on the exact ZIP being delivered.

For an upgrade check, also set `PREVIOUS_EXTENSION_DIST` to the retained preceding runtime. For 1.5.0, also set `PREVIOUS_NOTICE_VERSION=2026-12-08.2`. Then run `node tests/upgrade.cjs`. It uses a disposable profile and a fixed unpacked path to verify that saved preferences, company hiding, consent choices, and the extension ID survive replacement of the runtime. It does not use your Chrome profile.

Test a fresh install and an upgrade from the preceding pilot. Open a supported site and an unrelated site, check dismissal and restoration, and preview an email draft. In automated tests, intercept the Gmail handoff so the test cannot send an email.

Check that analytics stay off on first use and that withdrawal clears queued analytics. Verify passive browsing generates no remote event. Inspect both a consented action and an explicitly submitted feedback request with a controlled receiver. Confirm that the bundled privacy notice opens and that its hosted copy can be read without signing in.

Use [the current measurement contract](MEASUREMENT.md) and [saved dashboard queries](posthog-dashboard.sql) for analytics verification. Ordinary version bumps need no query edits. Confirm the action payload uses the installed manifest version and preserves consent metadata. Live synthetic action tests must use a separate PostHog project: schema-2 summaries and tasks carry a QA label, but tests must still avoid production ingestion. Do not restore the archived 1.3.0 pilot dashboard provisioning or its `environment = 'pilot'` action filter.

Keep the previous ZIP and checksum for comparison. For an urgent issue with the published version, pause beta distribution and use the Chrome Web Store dashboard to manage the affected release.

Run `tests/toolbar-menu.cjs` for the optional local task, including successful preparation, self-report, retry and incomplete paths. Run `tests/measurement.test.ts` for summary sealing, consent, payload and ordinal semantics. Use a separate QA project to read back persisted daily/task events. A successful intercepted test or HTTP acknowledgment does not prove PostHog persistence.

See [public stats compatibility](PUBLIC-STATS-COMPATIBILITY.md). Ordinary builds classify activity as QA; the packager requires explicit pilot build metadata.

## 1.5.2 onboarding

Fresh installations open a welcome tab. The three steps explain CFS, demonstrate its on-page notice and editable draft, and display the existing usage disclosure in full. Sharing is unchecked on first use; the website handoff and all action tools work with sharing off. The primary button opens Figma, while the supported-websites list opens catalog service URLs. The demonstration never records tool actions or sends its draft.

Settings can reopen the guide. Existing consent, notice preferences and company hiding survive updates; the guide does not automatically reopen on an update. The notice version, data collection, permissions and public-stats contract are unchanged from 1.5.1. The existing 1.5.1 store submission is not replaced by building these packages.

`tests/onboarding.cjs` checks automatic opening, the full disclosure, explicit opt-in and opt-out, the real on-page launcher, save/navigation failures and retry, website search, replay, and a narrow layout. `tests/upgrade.cjs` checks that updates keep preferences and do not open a welcome tab. Use an extracted 1.5.1 runtime with `PREVIOUS_NOTICE_VERSION=2026-12-08.2` for this release's upgrade check.

## 1.5.3 optional welcome survey

The guide now has four steps: the issue, how it works, an optional three-question survey, and the expanded usage-sharing choice. The survey has a visible Skip survey button before its fields and its own unchecked consent. It does not enable analytics. The issue explanation distinguishes signup, login and feature restrictions from whether a site loads, and explains that CFS does not unblock sites.

See [survey contract and private dashboard](ONBOARDING-SURVEY.md). Run `node --experimental-vm-modules tests/onboarding-survey-worker.cjs` and `node tests/onboarding-survey-ui.cjs` against the extracted package as well as the existing checks. Both intercept ingestion, and no synthetic responses go to the production PostHog project. Use the retained 1.5.2 package for upgrade verification. The hosted and bundled privacy notices must match before distributing this version. No store submission is changed by building it.

## 1.5.4 issue context and optional survey explanation

The opening now connects access restrictions to education, shared work and getting paid, explains the broad 2025 sanctions changes, and invites a request to restore access where permitted. Something else reveals an optional 300-character explanation; changing the selection clears it. Existing survey choices stay comparable. Dashboard queries accept schema/notice pairs 1/onboarding-1 and 2/onboarding-2; the private response log includes the explanation. The bundled and hosted notice disclose the new field. Separate usage consent and public stats are unchanged.

## 1.5.5 product naming

Survey and feedback explanations, consent labels, success messages and usage disclosures refer to Click for Syria. The privacy notice retains Faris Siddiqui once to identify the operator; existing support/privacy contact addresses remain. Data collection, processors, consent scope, schema versions, delivery semantics and permissions are unchanged. Existing survey/dashboard queries remain compatible.

## 1.5.6 faster public totals

Five-minute action batches use schema 3 and fresh usage consent 2026-12-08.3. Old daily-upload consent is revoked on update; settings and separately authorized surveys/feedback survive. Saved public endpoint v3 and four measurement insights accept the new schema. Historical daily records remain supported. Verify the exact package, the 1.5.5 upgrade with PREVIOUS_NOTICE_VERSION=2026-12-08.2, hosted privacy, public query and visible-only refresh. No store submission is modified by packaging.
