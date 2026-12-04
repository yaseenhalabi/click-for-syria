# Install Click for Syria 1.1.1

This invited pilot works in desktop Chrome. It helps you review a Figma access campaign and prepare an email. It does not unblock Figma or send messages automatically.

1. Extract the ZIP into a permanent folder, such as Documents/Click for Syria. Keep that folder in place while the extension is installed.
2. Open `chrome://extensions` in Chrome's address bar and enable Developer mode.
3. Choose **Load unpacked**, then select the `dist` folder inside the extracted download. Check that the version is 1.1.1.
4. Open https://www.figma.com/ or reload an already-open Figma tab. The campaign notice should appear in the lower-right corner.
5. Choose **Review campaign**, inspect its sources and recipient, then **Review email**. Your name is optional. Choose **Save name** if you want to remember it on this device. Open a Gmail draft or copy the message into your email app. Review and edit there; send only if you choose.

Pin Click for Syria from Chrome's puzzle-piece menu to keep its settings accessible. Its permissions cover Figma and its subdomains plus local preference storage. This release sends no usage analytics. Existing local beta data is retained for rollback but is not uploaded.

## Controls and recovery

- Minimize leaves a small launcher. **Hide on Figma** hides it until you select **Restore campaign notice** in the extension settings.
- **Campaign notices enabled** turns notices off or on immediately on open pages.
- If Gmail does not open or asks you to sign in, the complete draft stays in the extension. **Copy message** includes the recipient and subject. Copy them into the corresponding fields in your email app and paste the message body below them.
- If the clipboard is blocked, select the preview text and copy with the keyboard or context menu.
- If settings cannot be saved, the extension shows an error. Reload and try again.
- After an extension update, reload open Figma tabs. Chrome cannot update an already-running content script in place.

## Feedback

Use **Give feedback** in the extension. The form prepares an email to faris@siddiqui.md; it does not submit anything automatically. You can also email that address directly with the version, how far you got, whether anyone coached you, and what was unclear. Choosing not to send an advocacy email is useful feedback too.

## Update or remove

For an update, replace the files in the same permanent folder with the new version's files, then select the reload button for Click for Syria at `chrome://extensions`. Reload Figma tabs. Keep only one copy enabled.

To remove, choose **Remove** at `chrome://extensions`. You may then delete the extracted folder. Removing the extension clears its local settings.
