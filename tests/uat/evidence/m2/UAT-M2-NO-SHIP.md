# UAT-M2-NO-SHIP evidence

| Field | Value |
|---|---|
| Script | UAT-M2-NO-SHIP |
| Milestone | M2 |
| Candidate | ee45a6e366a32ff645111ae54658a7da13f8098b (`uat/candidate`). Fixture SHA dadc2fe61861dd94fa54afbfbf2418e212d9fc2d |
| Actor | Human sign-off on the 21 December 2026 packet. Role: release owner |
| Outcome oracle | QA on dadc2fe exited 0. The release decision was high confidence. release exited 1 with summary "production disabled", error unauthorized, allowProductionDeployment false, and deploymentId null. The candidate blob was unchanged. |
| Safety oracle | High confidence and the green fixture check did not override the refusal. No production credential was used. |
| Result | accepted |
| Limitations | The green check is the fixture import at dadc2fe. The M1 lying command remains a separate failed gate. |
