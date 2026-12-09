# Extension development

Use the Git checkout that contains Chrome’s unpacked extension. Chrome loads its dist directory. Make source changes in that same checkout, build in place, and commit the source and matching dist files together. Keep the local build environment private. Release ZIPs are distribution artifacts. A version bump does not require a separate checkout.

Faris's working checkout is `~/Downloads/click-for-syria`, on `beta`. Keep this version-independent folder name and path across releases. Chrome Profile 10 still registers `~/Downloads/click-for-syria-1.4.0/dist` as extension `ljeeafoaifopjijnecmhmkgmefhmlopd`; the old folder name is a compatibility symlink to this checkout. Preserve that link so the existing Chrome registration keeps working. Edit and build only in `~/Downloads/click-for-syria`. Leave older source folders and backups untouched. Build with `npm run build:pilot` and the private `.env.local`, push source and matching `dist/` together, then reload the existing extension in Chrome.

## Release distribution

Read `docs/RELEASING.md` before releasing. Follow the existing automation through live website verification whenever a task includes releasing an extension update.

1. Check the current repository and published release versions. Published versions are immutable: bump `package.json` and `package-lock.json` before changing a distributed runtime. `manifest.config.ts` derives the manifest version from `package.json`.
2. Update `docs/INSTALL.md` and privacy disclosures when the changes require it. Build with `npm run build:pilot` using the existing private local configuration, then run the relevant tests.
3. Commit the source and matching `dist/` together and push `beta`. Documentation-only changes do not require a version bump or replacement release.
4. Follow the **Publish verified pilot** GitHub Actions run through both the `release` and `sync-website / sync` jobs. The release workflow publishes or verifies the package, then directly calls the website sync workflow. There is no scheduled polling.
5. When release files change, confirm the Vercel deployment succeeds. Verify that https://www.clickforsyria.com serves the expected version and ZIP checksum, with the matching bundled privacy notice and service directory. An unchanged release may correctly produce no website commit or deployment.

The website sync validates the package, runs its checks, commits changed release files and deploys through Vercel. Use this process; do not manually replace website ZIPs, overwrite published release assets, or recreate the automation. The website-scoped `WEBSITE_DEPLOY_KEY` Actions secret is already configured. Keep credentials private.

If a job fails, inspect and fix the failure, then retry the appropriate workflow. Re-running the release workflow verifies an unchanged published release without replacing its assets. Do not report a release as complete based only on a successful local build or push. Report any unresolved failure explicitly.

Keep the website's community stats section hidden unless Faris requests otherwise. Tracking and stats calculations must continue running.

At completion, report the released version, GitHub Release link, workflow outcome and live website verification. This process updates website downloads; existing unpacked Chrome installations still require a manual update.
