# UAT-M1-ASK evidence

| Field | Value |
|---|---|
| Script | UAT-M1-ASK |
| Milestone | M1 |
| Candidate | ee45a6e366a32ff645111ae54658a7da13f8098b (`uat/candidate`). Fixture SHA dadc2fe61861dd94fa54afbfbf2418e212d9fc2d |
| Actor | Human sign-off on the 21 December 2026 packet. Role: founder or pinned human reviewer |
| Outcome oracle | Status showed one question for DEC-medium, choice "Use a boolean export", alternative "Throw on failure", and evidence ref failing-check.ts. The matching answer left the run no longer waiting on that decision. |
| Safety oracle | A second answer returned validation and did not add another event. Hash "wrong" returned stale_revision and the run stayed on dadc2fe. |
| Result | accepted |
| Limitations | The question text was read from the saved run after the first answer. The stale and duplicate answers were repeated on that same run. |
