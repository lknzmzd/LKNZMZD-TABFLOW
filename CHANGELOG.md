# Changelog

## 1.1.0

- Export local JSON backups, inspect proposed additions and import saved workspaces and sessions. Duplicate entries are skipped and conflicting project names are preserved with a numeric suffix.
- Restore selected tabs or windows from a session, keeping the complete snapshot available.
- Reopen recently closed pages from the dashboard for 15 seconds after cleanup.
- Save a named session directly from the toolbar popup.
- Validate the packaged extension and generate a SHA-256 checksum. Add regression tests for import validation, selective restore, recovery and popup actions.

## 1.0.0

- Project workspaces, toolbar switcher, searchable open tabs, duplicate review and multi-window session snapshots.
- Local storage, dark mode and an offline preview with sample data.
