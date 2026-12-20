# TabFlow privacy

TabFlow runs on your device. It has no account system, telemetry, network service or external code. It reads web tab titles and addresses for search, duplicate detection and saving work. The dashboard displays site icons through the browser’s internal favicon resource. Opening or restoring pages loads the chosen websites normally.

## Information on your device

- TabFlow saves workspace names, session names, URLs, titles, tab and group settings, session window layout and theme in local extension storage. The browser keeps temporary links between workspaces and live windows in session storage.
- The extension ignores private windows and addresses other than standard HTTP or HTTPS web pages. It skips URLs containing an embedded username or password.
- A full URL may contain sensitive search terms or access tokens. Saved data is unencrypted. Keep your browser profile and exported JSON backups private.
- After closing tabs through TabFlow, a recovery action can keep their page details in dashboard memory for 15 seconds. Browser history and browser-managed recently closed tabs are separate.
- Exporting a backup creates a local file with saved workspaces and sessions. The file stays wherever you saved it. Import reads the file locally, validates its contents and asks you to review the proposed additions. Imported sites open only when you choose to open them.

## Your controls

Review and delete a saved workspace or session from its menu. Removing a saved item leaves open tabs alone. Uninstalling TabFlow can remove its extension data. Delete exported files separately. The offline preview operates on simulated tabs and stores its own sample data separately.

## Permissions

TabFlow uses Chrome’s tabs, tabGroups, storage and favicon permissions. It requests no host access, reads no page content and injects no scripts into websites.
