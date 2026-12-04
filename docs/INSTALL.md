# Install Click for Syria 1.2.0

This invited pilot works in desktop Chrome. It surfaces service-specific access reports and useful actions while you browse. It does not unblock services, test your location, or send messages automatically.

1. Download the versioned ZIP and extract it into a permanent folder, such as Documents/Click for Syria. Keep that folder in place.
2. Open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select the extracted `dist` folder. Check version 1.2.0.
3. Pin Click for Syria from Chrome's puzzle-piece menu. The extension uses local storage and access to 30 domain patterns covering 25 services. It does not request all-site access or read unrelated pages.
4. For natural-use testing, browse normally first. Notices are small, at most three in a rolling 24 hours, at least 30 minutes apart, and once per service per 24 hours. Some uncertain records are toolbar-only. No notice does not necessarily indicate a failure.
5. For a guided example, click the extension, choose a service, and select **View campaign**. Review the access state, evidence, limitations, and action. An appropriate verified contact is required for email. Other services offer a current report and report-link sharing.
6. For email, choose **Review email**. Your name is optional; **Save name** keeps it locally. Review recipient, subject, and body, then open Gmail or copy the message. Review and edit in your email app; send only if you choose.

## Controls and recovery

- Closing or minimizing leaves a small launcher on the current page and suppresses another automatic notice for that service for 24 hours. **Hide on [service]** keeps it hidden until restored in the menu.
- **Campaign notices enabled** controls open pages immediately. Restoring a service does not enable globally disabled notices. The toolbar's explicit View action can open a campaign without waiting for its automatic cooldown.
- If Gmail asks for sign-in or fails to open, the complete draft stays in the extension. **Copy message** includes recipient and subject; put those into the corresponding email fields and the body below them.
- If clipboard access fails, select the preview or report link and copy with the keyboard or context menu.
- If a setting fails to save, follow the visible error. A startup notice error has Retry and Dismiss controls. After an extension update, refresh already-open service tabs to replace their old content scripts.

## Optional counts and feedback

**Keep usage counts on this device** is off by default. Enabling it counts supported-service visits, notices, and actions by service and release without full URLs, names, or message contents. **Review and export counts** lets you inspect and download JSON. Nothing uploads automatically. **Clear counts** starts a new observation window; turning collection off clears its counts. Only the latest 30 days are included, with older counts removed when the extension next runs.

Use **Give feedback** to prepare feedback for faris@siddiqui.md. The form does not submit automatically. Include your version, natural or guided use, whether you saw a notice, any coaching, and what helped or interrupted you. A voluntary export can accompany your email. Choosing not to act is useful feedback.

## Update or remove

Keep the existing installation folder path. Back it up, replace its package files with the new release, then click **Reload** on Click for Syria at `chrome://extensions`. Restarting Chrome alone is not a substitute for Reload. Check version 1.2.0, then refresh open service tabs. This release expands the supported site list, so review any Chrome site-access notice. Keep only one copy enabled; do not remove and reinstall if you want to preserve settings.

To remove, choose **Remove** at `chrome://extensions`. You can then delete the extracted folder. Removing the extension clears local settings. To roll back, restore the retained 1.1.1 files in the same folder, click Reload, and refresh service tabs; old preferences are retained for that version.
