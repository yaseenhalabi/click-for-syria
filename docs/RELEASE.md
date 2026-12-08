# Release the invited beta

Build both packages from the same extension directory. The manual ZIP contains installation instructions and a dist folder. The store ZIP contains the extension files at its root. Each archive has a SHA-256 checksum. The manual release manifest also records a checksum for every packaged extension file.

## Build and package

For Faris's installed copy, work only in `~/Downloads/click-for-syria-1.4.0` on `beta`. The folder name stays fixed when the version changes. Run `npm ci` when dependencies change, edit the source here, and run the build and tests below. Commit source and matching `dist/` together, push with `git push origin beta`, then click Reload for the existing extension in Chrome Profile 10. Refresh already-open supported tabs. Keep `.env.local`, installation backups, and release ZIPs out of Git. Older source folders are retained as archives.

Use the public ingestion configuration in .env.example with the pilot PostHog project, approved survey ID, hosted site URL and pilot environment. Only the configured PostHog region receives host permission. Supply the site URL used in the build to the packaging command.

```sh
npm run build
node --test tests/*.test.ts tests/*.test.cjs
python3 scripts/package-release.py --output releases/click-for-syria-1.4.4.zip --site-url https://click-for-syria-pilot-fs4320.vercel.app
```

Upload click-for-syria-1.4.4-store.zip to the unlisted store listing. Provide the public privacy policy URL in the dashboard. Testers using manual installs can update the contents of their existing dist folder from click-for-syria-1.4.4.zip and reload.

## Verify the release

Test a fresh install and an upgrade from the preceding pilot. Open a supported site and an unrelated site, check dismissal and restoration, and preview an email draft. In automated tests, intercept the Gmail handoff so the test cannot send an email.

Check that analytics stay off on first use and that withdrawal clears queued analytics. Verify passive browsing generates no remote event. Inspect both a consented action and an explicitly submitted feedback request with a controlled receiver. Confirm that the bundled privacy notice opens and that its hosted copy can be read without signing in.

Keep the previous ZIP and checksum for comparison. For an urgent issue with the published version, pause beta distribution and use the Chrome Web Store dashboard to manage the affected release.
