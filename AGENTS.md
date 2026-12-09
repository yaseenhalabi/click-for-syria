# Extension development

Use the Git checkout that contains Chrome’s unpacked extension. Chrome loads its dist directory. Make source changes in that same checkout, build in place, and commit the source and matching dist files together. Keep the local build environment private. Release ZIPs are distribution artifacts. A version bump does not require a separate checkout.

Faris's working checkout is `~/Downloads/click-for-syria`, on `beta`. Keep this version-independent folder name and path across releases. Chrome Profile 10 still registers `~/Downloads/click-for-syria-1.4.0/dist` as extension `ljeeafoaifopjijnecmhmkgmefhmlopd`; the old folder name is a compatibility symlink to this checkout. Preserve that link so the existing Chrome registration keeps working. Edit and build only in `~/Downloads/click-for-syria`. Leave older source folders and backups untouched. Build with `npm run build:pilot` and the private `.env.local`, push source and matching `dist/` together, then reload the existing extension in Chrome.

## Release distribution

Read `docs/RELEASING.md` before releasing. Published versions are immutable: bump package.json/package-lock.json before changing a distributed runtime, build the matching dist, and push beta. The GitHub workflow publishes the verified package and the website follows automatically; do not manually replace website ZIPs or reuse a published version. The manifest derives its version from package.json.
