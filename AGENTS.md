# Extension development

Use the Git checkout that contains Chrome’s unpacked extension. Chrome loads its dist directory. Make source changes in that same checkout, build in place, and commit the source and matching dist files together. Keep the local build environment private. Release ZIPs are distribution artifacts. A version bump does not require a separate checkout.
