# RA ERP 5.0 — release safety handoff (2026-12-12)

Stable production main: fa933f53c334de2e104280728d22ca5cf4447a1d. Stable preview before this change: f8e79c07162c653e96462330f5c7e6658f4e8147, deployment dpl_A3DG81UkCjskWeVcNhD2VVatF3YM. Fixed preview alias is used by the iPad and by cron-job.org. Do not promote to production, move the working alias without validation, change secrets, modify live Firebase rules, delete documents, import real backups, or purchase services during unattended review.

Confirmed by Renan: real scheduled push at 16:45, manual push after endpoint allowlist update, native iPad backup export, and read-only comparison of 44 backup IDs (44 found, zero missing/unknown). This is not evidence that actual file contents are identical to live records, nor that external media bytes are backed up. No full disaster recovery test yet. Safari/other browser downloads not yet manually verified.

This change corrects literal newline escapes and collection names in the read-only report. It does not enable recovery or write database records.

Next safe work: run isolated tests for backup parsing, payment transitions, reminder schedule and push endpoint policy; assess CI trigger for actual preview branch; design create-only recovery with transaction/idempotency, owner verification, explicit approval, and separate synthetic environment; check Firebase rule candidates against current client operations; evaluate recurring read consumption; review public site and branding. No real customer records as fixtures. Do not assert tests passed without captured results. No release promotion or paid plan changes without approval.

2026-12-14: financial HTTP ownership/validation CI passed at 103aefd. Candidate cron router now rejects global check-reminders in Preview; dedicated check-agenda and health retain existing authentication. Synthetic loopback tests use injected environment and callbacks only. Verify CI and actual preview scheduler configuration before alias changes; rollback by reverting this commit, never by restoring live data. No live cron invocation.
