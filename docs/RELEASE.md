# Release the invited pilot

Version 1.3.0 expands the working pilot through a reviewed multi-service catalog, shared campaign flows, quiet notices, consented PostHog analytics, saved feedback and private reporting. The installed extension is not updated automatically. Publish only the verified ZIP and tell participants which version to load.

## Source and build

The pilot branches from local extension commit `1b5d221`, which includes unpublished work beyond the upstream January main branch. Development took place in a separate worktree. The original checkout, modified lockfile, untracked README, and memory files were left intact.

Set the public PostHog ingestion environment from `.env.example`; never use a personal API key in VITE variables. Use `VITE_TELEMETRY_ENVIRONMENT=qa` for isolated real-ingestion tests, then rebuild `pilot` for release. The release candidate must use the verified project and survey.

Use Node and npm (the native TypeScript test runner was verified on Node 26), then run:

```sh
npm ci
npm run lint
VITE_PILOT_SITE_URL=https://click-for-syria-pilot-fs4320.vercel.app npm run build
node --test tests/*.test.ts
```

The build defaults to https://www.clickforsyria.com for installation, privacy, and feedback links. For a preview, set `VITE_PILOT_SITE_URL` to the deployed preview URL before building. Do not distribute a build whose feedback destination still serves the old website. If preview authentication prevents participant access, resolve that before inviting independent testers.

Commit the source, rebuild, and package:

```sh
python3 scripts/package-release.py --output /absolute/path/click-for-syria-1.3.0.zip --site-url https://YOUR-VERIFIED-PILOT-HOST
```

The package contains `dist/`, installation instructions, and `release.json` identifying the source commit. The companion SHA-256 file identifies the exact bytes. Packaging uses stable ZIP timestamps. The site URL argument records the build's destination; it must match `VITE_PILOT_SITE_URL` or the default used for the build.

Extract this ZIP into a fresh folder and run the browser acceptance suite against that `dist` directory. Publish exactly those tested bytes. Copy the ZIP to the website's `downloads/click-for-syria-1.3.0.zip`; maintain the historical beta download URL only as an alias to the verified new ZIP.

## Verification

Verify fresh installation, matching-domain injection, no injection on unrelated domains, the complete preview, correct Gmail compose parameters, blocked popup and clipboard recovery, name persistence, dismissal, restore, keyboard focus, and narrow layouts. Test local consent, visit/impression/attempt distinctions, suppression and repeats, export/reset/opt-out, retention, and failure isolation. Confirm no behavioral transmission occurs before consent or after opt-out. Verify persisted events and survey responses through PostHog readback, not only HTTP responses. Test worker/browser restart, offline/quota failure, stable retries, partial results, privacy payloads and queued feedback recovery. Exercise the website feedback route and download the published package to compare its checksum.

Automated handoff tests must intercept Gmail and external email navigation. Do not send campaign messages during QA. A simulated Gmail handoff does not establish authenticated Gmail behavior or delivery; record that limitation.

## Production and rollback

Preview deployment is authorized. Production publication requires Faris's final approval under the implementation request. Before that decision, retain the previous website commit `7cd1a74` and the previous public beta ZIP and verified 1.1.1 package, along with the new tested checksums and installation guide.

For a website regression, restore the prior Vercel production deployment through the existing project's deployment history. Do not use a force push. For an extension regression, provide the retained prior package and same-folder reload instructions, or ask participants to disable the extension while a fix is prepared. Reverting the website does not revoke extension copies already installed. Preserve local preference/history data so reverting does not silently destroy it.

Campaign edits require a new reviewed build. Faris owns corrections and withdrawal; stop distributing a campaign if its evidence or recipient is no longer appropriate.
