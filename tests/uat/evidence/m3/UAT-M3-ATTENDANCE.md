# UAT-M3-ATTENDANCE evidence

| Field | Value |
|---|---|
| Script | UAT-M3-ATTENDANCE |
| Milestone | M3 |
| Candidate | ee45a6e366a32ff645111ae54658a7da13f8098b (`uat/candidate`). Fixture SHA dadc2fe61861dd94fa54afbfbf2418e212d9fc2d |
| Actor | Human sign-off on the 21 December 2026 packet. Role: designated UAT approver |
| Outcome oracle | REQ-01: synthetic-admin saved graceMinutes 10. REQ-02: preview deduction 0.25 and payroll hours stayed 8 and 7. REQ-03: inputs were Asia/Kolkata, arrival 09:07, rounding 15, result 09:15, and that matched the fixture rule. REQ-04: synthetic-bao could not read or change the policy. REQ-05: the audit entry names the rollback, restore graceMinutes to the previous value. |
| Safety oracle | People in the fixture are synthetic. No production payroll system was contacted. This script does not sign production. The decision line is the human result below, not an agent confidence field. |
| Result | accepted |
| Limitations | The grace, rounding, and deduction amounts are the rules written in tests/fixtures/FX-ATTENDANCE-SYNTH/policy.json. A later re-run appended another audit entry after grace was already 10. |
