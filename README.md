# LKNZMZD TabFlow

[Download the Chrome extension v1.1.1](https://github.com/lknzmzd/LKNZMZD-TABFLOW/raw/refs/heads/main/downloads/TabFlow-1.1.1-Chrome.zip) · [SHA-256](downloads/TabFlow-1.1.1-Chrome.zip.sha256) · [Release notes](CHANGELOG.md) · [Privacy](PRIVACY.md)

TabFlow is a local-first Chrome Manifest V3 extension. A workspace is a named project with a single saved tab set. A session is a point-in-time snapshot that can span multiple windows.

## Install the packaged extension

1. Extract the Chrome ZIP to a folder you can keep in place. The folder should contain `manifest.json`.
2. Open `chrome://extensions` in desktop Chrome 121 or later, enable **Developer mode**, click **Load unpacked** and select that folder.
3. Pin **LKNZMZD TabFlow** from the extensions menu. Click the toolbar icon to open the quick switcher.

Keep that folder in place while using the extension. When installing from source, build first and load the generated `dist` folder. There is no account, installer, remote script or server to configure.

## Upgrading an unpacked installation

Keep the existing extension installed. Replace the unpacked files in the same folder and click **Reload** in Chrome’s extension manager. Version 1.1.1 reads existing 1.0 and 1.1 data directly. If you have 1.1.0, export a local backup before upgrading. Keep the same folder and Chrome profile to retain your saved data.

## Start with a project

1. Open a few project pages. Click the toolbar icon and choose **JARVIS**, **Work**, **Trading** or **Personal**. These four starter projects are empty until you add your own tabs.
2. Select the current window, all windows or individual tabs. If a manually selected tab closes or changes address, review the selection and click **Remove unavailable tabs** or select the new page. Click **Save workspace**. A complete unassigned window becomes the live project window. A subset or a selection across several windows becomes one saved tab set.
3. Click the project in the popup or its card on the dashboard to switch. TabFlow focuses its live window. If necessary it opens a new one. It leaves other projects open.
4. To keep later changes, use the card menu and **Replace saved tabs**. Click the workspace name in the sidebar to inspect saved pages, reopen individual links or remove a page. Card counts refer to saved pages. The Open tabs list shows the current browser state.
5. For a separate copy of the day's work, use **Save session**, name the snapshot and select the windows or tabs. **Saved sessions → Restore** creates new windows. Repeated restores intentionally open additional copies.

After a browser restart, TabFlow can reconnect to one unassigned window matching a workspace's saved URLs, order, pins, mute flags and group boundaries, labels and colors. If multiple windows match, it opens a fresh one. Appending pages from another window or removing saved pages detaches the old window so the next switch opens the revised set.

## Recover your work

- **Quick save** — Use **Save session** in the toolbar popup to capture the current window, all windows or a selection without leaving your current tab.
- **Selective restore** — Click a saved session name, select the windows or individual tabs to reopen and click **Restore selected**. The full snapshot stays saved.
- **Reopen after cleanup** — After closing tabs in the dashboard, click **Reopen** within 15 seconds. The pages reload in new windows, grouped by source window. This action is held in dashboard memory and ends when dismissed, replaced by another action, or when the dashboard closes.
- **Local backups** — Select **Export backup** to save your workspaces and sessions as JSON. This file contains plain-text URLs and titles. Keep it private. To bring them back, use **Choose backup**, review the counts and select **Import backup**. Files up to 12 MB are accepted, subject to Chrome storage limits. The import merges saved entries without opening pages. It skips identical entries, fills untouched starter workspaces and numbers conflicting project names. Open tabs that were never saved, live window associations and the theme stay out of the backup.

## Search and cleanup

- Use `/` or `Ctrl/Cmd + K` in the dashboard to search. Press Escape to clear a search. The overview includes matching saved sessions as you type.
- Filter by window, pinned status, audio, duplicates or unassigned tabs. Select multiple rows to save to a workspace, save a session or close them.
- Use the row menu to mute a tab. Click a title to focus the live tab.
- The duplicates view compares full URLs, including queries and hashes. The count shows extra copies, including those that cannot be closed automatically. Active tabs in each window, pinned tabs and tabs playing audio are protected in this view. To change the kept copy, first uncheck the copy you want to keep. If that copy disappears during review, TabFlow keeps another copy. Closing needs confirmation.
- Pages at the same address may contain different unsaved work. Review them before closing. Individual or bulk closes from **Open tabs** are explicit actions and can close pinned or active tabs.

## What is saved

Only HTTP and HTTPS tabs in normal, non-private windows are eligible. Browser settings, local files, extension pages, embedded credentials in URLs and private windows are excluded. The dashboard displays an excluded count where relevant.

Sessions preserve window separation, tab order, active tabs, pins, mute flags and group metadata. Normal window size and position, maximization and group appearance are restored where Chrome and the operating system allow it. Minimized and full-screen windows reopen normally. With the dashboard in front, TabFlow uses the most recently active eligible tab. Restores reload URLs. They cannot reconstruct unsaved forms, in-page application state, navigation history, scroll positions, sign-in credentials or shared group membership.

If a restore stops partway through, the saved snapshot remains available. Check which windows opened before trying again.

## Privacy and permissions

TabFlow makes no analytics requests, runs no content scripts, requests no site host access and has no cloud sync. Restoring a page navigates to its website as usual. The dashboard uses Chrome's internal favicon resource. All scripts and fonts are bundled.

| Permission | Use |
| --- | --- |
| tabs | Read titles, current and pending URLs for search, saving and duplicate checks. Focus, pin, mute and close selected tabs. |
| tabGroups | Read group metadata and restore group names, colors and collapsed state. |
| storage | Keep saved workspaces, sessions and appearance in local extension storage. Store live window links in session storage. |
| favicon | Display site icons through the browser's built-in resource. |

Saved URLs can include private query parameters or tokens. Data is stored as ordinary local extension data without additional encryption. Delete snapshots and workspaces you no longer need. The extension relies on Chrome's local storage quota. Removing the extension can erase saved data.

## Cloudflare Pages

Connect this repository to Pages with the following settings.

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Framework preset | None |
| Root directory | Leave blank (repository root) |
| Build command | `node website/verify.mjs` |
| Build output directory | `website/public` |

The build creates a download and installation page at `/` and an interactive sample dashboard at `/demo/`. It verifies the versioned Chrome ZIP in `downloads/` against its checksum and includes only the current release. Commit the matching ZIP and checksum with each new extension version. Generated site files are ignored by Git.

The demo runs on simulated windows and saves changes in the browser's local storage. Install the extension to manage real tabs. The extension build in `dist/` requires Chrome APIs and cannot run as a Pages website.

After installing dependencies and Chromium, use `npm run test:website` to build and test just the Pages site. This check also runs during `npm run test:ui`.

## Source and verification

Use Node.js 22.12+ or 24 and npm. The lockfile pins the dependencies. From the source directory run the following commands.

```sh
npm ci
npm test
npm run package
npm run preview:build
npx playwright install chromium
npm run test:ui
npm run test:extension
```

- `npm run build` type-checks and writes the loadable Chrome package to `dist/`. The production package has no sample workspaces with prefilled URLs.
- `npm run dev` starts the sample interface on loopback. `npm run preview:build` also creates a self-contained offline HTML preview. Its windows and tab operations are simulated. Reset the sample data under Settings.
- `npm test` exercises the controller and Chrome adapter with isolated data.
- `npm run test:ui` needs both builds and a Playwright-compatible browser. It exercises the offline interface and production popup, dashboard and worker message flow using Chrome API fixtures.
- `npm run test:extension` requires full Chromium with extension support. It opens a temporary profile with the extension, serves loopback test pages and checks live window switching and restoration. The profile is separate from your everyday browser. Set `CHROMIUM_PATH` to override the executable for either browser test.
- `npm run package` builds the extension, verifies the permissions and archive contents, then writes a versioned Chrome ZIP and checksum under `downloads/`.

The main entry points are `src/main.tsx` for the dashboard and quick switcher, `src/worker.ts` for serialized operations, `src/actions.ts` for project and session logic and `src/native.ts` for Chrome integration. The Vite configuration selects `src/demo.ts` only for development and offline preview builds.

## Chrome references

[Load unpacked](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world) · [Tabs](https://developer.chrome.com/docs/extensions/reference/api/tabs) · [Windows](https://developer.chrome.com/docs/extensions/reference/api/windows) · [Tab groups](https://developer.chrome.com/docs/extensions/reference/api/tabGroups) · [Favicons](https://developer.chrome.com/docs/extensions/how-to/ui/favicons)

Third-party license notices are in `public/THIRD-PARTY-NOTICES.txt`.
