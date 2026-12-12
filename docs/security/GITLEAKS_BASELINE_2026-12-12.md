# RAFIQ secret-scan baseline

Reviewed on 2026-12-12 against the full Git history using Gitleaks v8.24.3.

The 41 baseline fingerprints are narrowly scoped to historical findings that were inspected and classified as non-secrets:
- 38 matches are Supabase publishable client keys. These are designed to be embedded in browser clients; no `sb_secret_` key or service-role credential was found in these findings.
- 1 match is the Telegram announcement deduplication identifier, not an authentication credential. The source identifier was renamed to make its purpose explicit.
- 1 match is the `RAFIQ_I18N` JavaScript binding identifier.
- 1 match is an Arabic/English translation literal.

Only the exact commit/path/rule/line fingerprints are ignored. New commits, changed lines, different keys, and all other rules remain scanned. The report was generated with Gitleaks redaction enabled; no credential values are stored in this repository.
