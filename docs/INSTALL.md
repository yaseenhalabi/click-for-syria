# Install Click for Syria 1.4.0

This invited pilot works in desktop Chrome. It surfaces service-specific access reports and useful actions while you browse. It does not unblock services, test your location, or send messages automatically.

1. Download the versioned ZIP and extract it into a permanent folder, such as Documents/Click for Syria. Keep that folder in place.
2. Open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select the extracted `dist` folder. Check version 1.4.0.
3. Pin Click for Syria from Chrome's puzzle-piece menu. The extension uses local storage, alarms for retries, 30 domain patterns covering 25 services, and PostHog ingestion access for optional usage sharing and submitted feedback. It does not request all-site access or read unrelated pages.
4. Open the menu and complete Get started. Optional usage sharing is unchecked; keeping it off does not limit campaigns. For natural-use testing, browse normally first. The default is three notices per rolling 24 hours, at least 30 minutes apart, and once per service every 24 hours. Set each limit independently in Settings and feedback → Notice frequency. The toolbar offers email drafts for all 25 services. Uncertain access and generally available services can be explored manually. No notice does not necessarily indicate a failure.
5. For a guided example, click the extension, choose a service, and select **Email [service]**. Review the access state, evidence, limitations, and action. Sources and contact details show where the address and access report came from.
6. Review the recipient and subject, edit your message if you like, and choose **Open Gmail draft** or **Copy email**. Use **Add a signature** to sign it. Review and edit in your email app; send only if you choose. Back in the extension, choose Stop reminders for this company to stop its reminders. Restore them in the toolbar at any time.

## Controls and recovery

- Closing or minimizing leaves the original logo on the current page and suppresses another automatic notice for the configured repeat interval. **Hide on [service]** keeps it hidden until restored in the menu.
- **Campaign notices enabled** controls open pages immediately. Restoring a service does not enable globally disabled notices. The toolbar's explicit View action can open a campaign without waiting for its automatic cooldown.
- If Gmail asks for sign-in or fails to open, the complete draft stays in the extension. **Copy message** includes recipient and subject; put those into the corresponding email fields and the body below them.
- If clipboard access fails, select the preview or report link and copy with the keyboard or context menu.
- If a setting fails to save, follow the visible error. A startup notice error has Retry and Dismiss controls. After an extension update, refresh already-open service tabs to replace their old content scripts.

## Optional usage sharing and feedback

**Share limited usage data** starts off, including on upgrades. With your consent, PostHog receives a random installation ID, supported service, release, interaction and timestamp. No full browsing URLs, names, email text or unrelated activity is sent. Turning sharing off clears unsent usage events and the ID. It does not delete records already received by PostHog. Re-enabling creates a new ID.

**Give feedback** is available in the toolbar and campaigns even when usage sharing is off. Clicking **Send feedback** deliberately shares your answers through PostHog. Leave out private information. Accepted means the ingestion service acknowledged it; queued means it is still on this device, with retries for up to seven days. Delivery is not guaranteed. Copy feedback is available on failure. Dismissal reasons are optional; usefulness invitations appear at most once in seven days.

**Optional local usage counts** is independent of remote sharing. It offers inspection, export, and clearing. Local counts cover the latest 30 days and leave the device only if you share an export. Clearing these counts does not change remote sharing or delete remote records. See the website privacy explanation for remote retention.

## Update or remove

Keep the existing installation folder path. Back it up, replace its package files with the new release, then click **Reload** on Click for Syria at `chrome://extensions`. Restarting Chrome alone is not a substitute for Reload. Check version 1.4.0, then refresh open service tabs. This release expands the supported site list, so review any Chrome site-access notice. Keep only one copy enabled; do not remove and reinstall if you want to preserve settings.

To remove, choose **Remove** at `chrome://extensions`. You can then delete the extracted folder. Removing the extension clears local settings. To roll back, restore the retained 1.1.1 files in the same folder, click Reload, and refresh service tabs; old preferences are retained for that version.
