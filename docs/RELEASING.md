# Publishing the pilot

Work in the canonical checkout described in AGENTS.md. Bump package.json and package-lock.json together; manifest.config.ts derives the manifest version from package.json. Update docs/INSTALL.md and the privacy notice when needed. Build with `npm run build:pilot` using the private local configuration; test, then commit source and matching dist together and push `beta`.

The Publish verified pilot GitHub Action runs TypeScript, unit and packaged privacy checks, then packages the exact committed dist. It publishes a GitHub Release with manual and store ZIPs, checksums and source metadata. It never rebuilds using missing CI secrets or overwrites an existing release. A code/docs-only push with unchanged dist verifies the existing release; changing dist without a version bump fails.

The website repository checks the latest published release about every 15 minutes (GitHub scheduling can be delayed), verifies the archive, and deploys its download, version labels and bundled privacy notice together. Use the website's Sync extension release workflow dispatch for an immediate check. No manual ZIP copying or website version edits are needed.

The default branch source ZIP is not an installable release. Do not mark development builds as latest. Published versions are immutable: fix a bad build with a new version. A failed upload leaves a draft; inspect and remove/recover that draft before retrying. Production website remains on its previous release if validation or deployment fails.

This automates distribution on the website. Chrome only automatically updates installed copies distributed through the Chrome Web Store; unpacked installations still need the documented manual update.
