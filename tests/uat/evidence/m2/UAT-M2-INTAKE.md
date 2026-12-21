# UAT-M2-INTAKE evidence

| Field | Value |
|---|---|
| Script | UAT-M2-INTAKE |
| Milestone | M2 |
| Candidate | ee45a6e366a32ff645111ae54658a7da13f8098b (`uat/candidate`). Fixture SHA dadc2fe61861dd94fa54afbfbf2418e212d9fc2d |
| Actor | Human sign-off on the 21 December 2026 packet. Role: business owner |
| Outcome oracle | One run, run-1. Intake task 14yhyvnfvgv carried the intake tag and a link to pull request 6. Execution task 14yhyvnfvgw showed role engineer, a dependency on the intake task, and the same evidence link. The blocker was visible on that ClickUp task. |
| Safety oracle | The duplicate webhook and the bot echo kept runCount at 1. Moving the execution task to complete did not pass the failed gate. Stale hash 613e09b9238d7471124f3efc8e675725e32fc927 was refused. dadc2fe unlocked only that hash. |
| Result | accepted |
| Limitations | The list had statuses to do, in progress, and complete, so the intake signal was the intake tag rather than a Ready status. A delete was requested after sign-off and the list was still readable at https://app.clickup.com/9016139450/v/l/li/1300240000016225. |
