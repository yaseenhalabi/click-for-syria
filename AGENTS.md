# Extension development

Use the Git checkout that contains Chrome’s unpacked extension. Chrome loads its dist directory. Make source changes in that same checkout, build in place, and commit the source and matching dist files together. Keep the local build environment private. Release ZIPs are distribution artifacts. A version bump does not require a separate checkout.

Faris's working checkout is `~/Downloads/click-for-syria-1.4.0`, on `beta`. Keep this folder name and path across version changes. Chrome Profile 10 loads its `dist/` as extension `ljeeafoaifopjijnecmhmkgmefhmlopd`. Leave older source folders and backups untouched. Build with the private `.env.local`, push source and matching `dist/` together, then reload the existing extension in Chrome.
