# UAT-M5-PLUGIN evidence

| Field | Value |
|---|---|
| Script | UAT-M5-PLUGIN |
| Milestone | M5 |
| Candidate | ee45a6e366a32ff645111ae54658a7da13f8098b (`uat/candidate`) |
| Actor | Human sign-off on the 21 December 2026 packet. Role: plugin developer, reviewed by the platform administrator |
| Outcome oracle | plugin test passed the fourth runtime. The suite file is tests/integration/m5.test.ts. The package boundary is @karigar/runtime-plugin. The port is described in docs/architecture/design.md. |
| Safety oracle | An id removed from the allowlist returned unapproved. git diff uat/candidate -- packages/core/src/engine.ts was empty. |
| Result | accepted |
| Limitations | Postgres and object storage remain injected clients. No live Postgres or S3 service was started. Server and web stay out. |
