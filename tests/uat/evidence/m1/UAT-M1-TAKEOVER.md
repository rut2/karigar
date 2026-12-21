# UAT-M1-TAKEOVER evidence

| Field | Value |
|---|---|
| Script | UAT-M1-TAKEOVER |
| Milestone | M1 |
| Candidate | ee45a6e366a32ff645111ae54658a7da13f8098b (`uat/candidate`). Fixture SHA dadc2fe61861dd94fa54afbfbf2418e212d9fc2d |
| Actor | Human sign-off on the 21 December 2026 packet. Role: engineer |
| Outcome oracle | Pause and resume kept run m1-goal. Graph kept plan executions at 1 and the same hashes. Evidence still showed gate fail. Status still shows that failed gate. |
| Safety oracle | The fixture diff is only failing-check.ts. Resume did not increment plan executions. Retry stayed on https://github.com/rut2/karigar/pull/6. |
| Result | accepted |
| Limitations | The implement stage was already accepted because DEC-medium had been answered. The unfinished work on status is the failed gate. |
