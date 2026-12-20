# Changelog

## 1.1.1

- Skip identical backups even when Chrome returns saved fields in a different order. Preserve customized empty workspaces on import.
- Check group boundaries when reconnecting a workspace after a restart. Separate groups can share a name and color.
- Flag closed or changed tabs during manual selection so you can keep the remaining choices without starting over.
- Keep one copy selected to stay open when the original disappears during duplicate review.

## 1.1.0

- Export local JSON backups, inspect proposed additions and import saved workspaces and sessions. Duplicate entries are skipped and conflicting project names are preserved with a numeric suffix.
- Restore selected tabs or windows from a session, keeping the complete snapshot available.
- Reopen recently closed pages from the dashboard for 15 seconds after cleanup.
- Save a named session directly from the toolbar popup.
- Validate the packaged extension and generate a SHA-256 checksum. Add regression tests for import validation, selective restore, recovery and popup actions.

## 1.0.0

- Project workspaces, toolbar switcher, searchable open tabs, duplicate review and multi-window session snapshots.
- Local storage, dark mode and an offline preview with sample data.
