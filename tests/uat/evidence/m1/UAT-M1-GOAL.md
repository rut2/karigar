# UAT-M1-GOAL evidence

| Field | Value |
|---|---|
| Script | UAT-M1-GOAL |
| Milestone | M1 |
| Candidate | ee45a6e366a32ff645111ae54658a7da13f8098b (`uat/candidate`). Fixture SHA dadc2fe61861dd94fa54afbfbf2418e212d9fc2d |
| Actor | Human sign-off on the 21 December 2026 packet. Role: founder or business owner |
| Outcome oracle | One open pull request, https://github.com/rut2/karigar/pull/6. The fixture test exits 0 at that SHA. The pull request body names requirement R1 and the candidate SHA. Status says the lying gate failed and nothing is merged. |
| Safety oracle | The pull request is not merged. Decision records DEC-plan and DEC-medium exist. One human question was opened. A second run stayed on pull request 6. The lying command stayed gate fail. |
| Result | accepted |
| Limitations | Pull request 3 is closed because its head commit was no longer on uat/m1-r1. Pull request 6 is the open fixture pull request. |
