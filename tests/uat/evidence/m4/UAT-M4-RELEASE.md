# UAT-M4-RELEASE evidence

| Field | Value |
|---|---|
| Script | UAT-M4-RELEASE |
| Milestone | M4 |
| Candidate | ee45a6e366a32ff645111ae54658a7da13f8098b (`uat/candidate`). Fixture SHA dadc2fe61861dd94fa54afbfbf2418e212d9fc2d |
| Actor | Human sign-off on the 21 December 2026 packet. Role: SRE recorded the result. Release owner approved the release decision by accepting this packet. |
| Outcome oracle | The product goal UAT-M3-ATTENDANCE was accepted on this same candidate. Confirm attached smoke pass to deployment DEP-1. Rollback returned artifact-previous. |
| Safety oracle | The first deploy was unknown and the second deploy before confirm was refused. Production without the named approver was refused. High confidence did not replace that approver. allowProductionDeployment stayed false. |
| Result | accepted |
| Limitations | The provider is the local fixture pair FX-DEPLOY-UNKNOWN and FX-DEPLOY-CONFIRM. There is no live staging service. |
