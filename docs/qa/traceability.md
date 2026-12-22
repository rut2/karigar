# Karigar requirements traceability

| Field | Value |
|---|---|
| Status | Test contract |
| Date | 21 December 2026 |
| Read with | [QA and UAT index](README.md), [Test catalog](test-catalog.md), [UAT plan](uat-plan.md) |
| Sources | [Karigar PRD](../prd/Karigar-PRD.md) version 1.1, [modular design](../architecture/design.md) |

Every product rule below points at one or more catalog IDs and, where a person must judge the goal, a UAT script. The ratchet in [README.md](README.md) fails the build when an ID in this matrix is missing from a test title or from `tests/traceability/required-ids.txt`.

Generator IDs cover every cell of their axes. Citing the generator means every cell is in scope, not a sample.

## 1. Goals

| ID | Rule | Catalog IDs | UAT |
|---|---|---|---|
| G1 | One business requirement becomes a traceable delivery workflow | `UNIT-APP-RUN-001`, `UNIT-CORE-PLAN-001`, `UNIT-CORE-TRACE-001`, `E2E-M1-DEMO` | `UAT-M1-GOAL` |
| G2 | Research through production feedback, as stages the engine can run and pause | `UNIT-CORE-COMPILE-001`, `UNIT-CORE-COMPILE-012`, `UNIT-CORE-COMPILE-014`, `UNIT-CORE-CONF-SCOPE`, `E2E-M4-STAGING` | `UAT-M3-ATTENDANCE`, `UAT-M4-RELEASE` |
| G3 | Roles, skills, workflows, gates, and connectors are configurable without a core fork | `UNIT-CORE-POL-001`, `PACK-MANIFEST-001`, `PACK-PRECEDENCE`, `PACK-WEAKEN-GATE`, `CONTRACT-RUNTIME-FOURTH` | `UAT-M5-PLUGIN` |
| G4 | Headless execution and resume across runtimes from checkpoints | `CONTRACT-RUNTIME`, `INT-WORKER-STDIN`, `CONF-RUNTIME-SCHEMA`, `CONF-RUNTIME-HASH`, `CONF-RUNTIME-CANCEL`, `CONF-RUNTIME-CAPABILITY`, `CONF-RUNTIME-PROBE`, `CONF-RUNTIME-SWITCH`, `UNIT-APP-RESUME-002`, `PROP-CACHE-001` | `UAT-M1-TAKEOVER` |
| G5 | Bidirectional ClickUp visibility without ClickUp owning gate state | `INT-CLICKUP-ONCE`, `INT-CLICKUP-FIELDS`, `INT-CLICKUP-DONE`, `INT-CLICKUP-STATUS`, `INT-CLICKUP-RECONCILE` | `UAT-M2-INTAKE` |
| G6 | GitHub and GitLab without core depending on either | `INT-SCM-BRANCH`, `INT-SCM-PR-ONCE`, `INT-SCM-PROTECT`, `INT-SCM-SHA`, `INT-SCM-GITLAB-URL`, `E2E-M2-CLICKUP` | `UAT-M2-INTAKE` |
| G7 | Scale from one developer to concurrent workers | `NFR-01-OFFLINE`, `NFR-01-CONCURRENCY`, `NFR-02-SCALE`, `NFR-02-NO-DUP`, `INT-PG-SHARE` | None. Scale is synthetic. It is not a user-goal signature. |
| G8 | Verifiable decisions, risk, debt, and retrospectives | `UNIT-CONTRACT-DEC-001`, `UNIT-CORE-TRACE-002`, `UNIT-CORE-DEBT-001`, `UNIT-CORE-RETRO-001`, `UNIT-APP-EVIDENCE-001` | `UAT-M3-SPRINT` |
| G9 | A plugin contract suite so providers integrate without forking core | `CONTRACT-RUNTIME-FOURTH`, `CONTRACT-INTEGRATION-SECOND`, `E2E-M5-PLUGIN`, `SEC-PLUGIN-DENY` | `UAT-M5-PLUGIN` |
| G10 | One Scrum team and the six ceremonies | `UNIT-CORE-COMPILE-013`, `UNIT-CORE-CEREMONY-004`, `UNIT-CORE-RETRO-011`, `PACK-CEREMONY-006` | `UAT-M3-SPRINT` |
| G11 | Ordinary skill changes pin on the next sprint only after agreement, high confidence, and a passing eval | `UNIT-CORE-RETRO-001`, `UNIT-CORE-RETRO-002`, `UNIT-CORE-RETRO-005`, `UNIT-CORE-PIN-001`, `UNIT-CORE-PIN-003` | `UAT-M3-SPRINT` |
| G12 | Every agent decision is high confidence or a human review, in every workflow | `UNIT-CORE-CONF-TABLE`, `UNIT-CORE-CONF-EXECUTE`, `UNIT-CORE-CONF-SCOPE`, `UNIT-CORE-TRACE-002` | `UAT-M1-ASK` |

`CONF-RUNTIME-PARITY` exists so model quality comparison stays off the merge gate. It is not evidence for G4 or G12.

## 2. Principles 11, 12, and 13

| ID | Rule | Catalog IDs | UAT |
|---|---|---|---|
| Principle 11 | One backlog, one sprint goal, six ceremonies. Unused roles do not vote. | `UNIT-CORE-CEREMONY-004`, `UNIT-CORE-RETRO-011`, `PACK-ROLE-MATRIX`, `UNIT-APP-SPRINT-001` | `UAT-M3-SPRINT` |
| Principle 12 | High confidence or human review. Medium, low, or missing confidence does not execute. | `UNIT-CORE-CONF-TABLE`, `UNIT-CORE-CONF-MEDIUM`, `UNIT-CORE-CONF-LOW`, `UNIT-CORE-CONF-MISSING`, `UNIT-CORE-CONF-RUBRIC`, `UNIT-CORE-CONF-DEDUP`, `NFR-15-LATENCY` | `UAT-M1-ASK` |
| Principle 13 | Retrospective improvements apply to the next sprint only after participants agree, confidence is high, and the eval passes. | `UNIT-CORE-RETRO-001`, `UNIT-CORE-RETRO-007`, `UNIT-CORE-PIN-001`, `UNIT-CORE-PIN-003`, `UNIT-CORE-RETRO-010` | `UAT-M3-SPRINT` |

## 3. Workflow requirements

| ID | Rule | Catalog IDs | UAT |
|---|---|---|---|
| WF-01 | Compile versioned YAML to a DAG. Reject missing dependencies, cycles, unknown roles, and contradictory policy. | `UNIT-CORE-COMPILE-002`, `UNIT-CORE-COMPILE-003`, `UNIT-CORE-COMPILE-004`, `UNIT-CONTRACT-WF-001`, `E2E-AT-04` | None. This fails before a person has a goal in flight. |
| WF-02 | Fan-out, fan-in, conditions, nested workflows, and bounded rework. | `UNIT-CORE-COMPILE-006`, `UNIT-CORE-COMPILE-007`, `UNIT-CORE-COMPILE-008`, `UNIT-CORE-COMPILE-009`, `UNIT-CORE-REWORK-001`, `UNIT-CORE-REWORK-002`, `UNIT-CORE-PATH-001`, `UNIT-CORE-PATH-002` | `UAT-M1-GOAL` covers bounded rework only as a safety observation if the lying gate fails. |
| WF-03 | Deterministic scheduling and policy. Model output is data, not authority. | `PROP-FOLD-001`, `UNIT-CORE-CONF-COMMAND`, `UNIT-APP-PIPE-003`, `UNIT-APP-RUN-003`, `INT-GATE-LYING` | `UAT-M1-GOAL` |
| WF-04 | Durable checkpoint and resume across restart or provider switch. | `INT-SQLITE-ATOMIC`, `INT-SQLITE-KILL-AFTER`, `INT-WORKER-CACHE`, `PROP-CACHE-001`, `CHAOS-KILL-MID-PR`, `E2E-M1-DEMO` | `UAT-M1-TAKEOVER`, `UAT-M1-GOAL` |
| WF-05 | Pause, cancel, retry, reassignment, takeover, abandon, replan, scoped restart. | `UNIT-CORE-RUN-MATRIX`, `UNIT-APP-PAUSE-001`, `UNIT-APP-RESUME-001`, `UNIT-APP-CANCEL-001`, `UNIT-APP-RETRY-001`, `UNIT-CORE-REPLAN-001`, `UNIT-CORE-REPLAN-002` | `UAT-M1-TAKEOVER` |
| WF-06 | Leases, heartbeats, idempotent effects, locks, timeout, backoff. | `INT-SQLITE-LEASE-ACQUIRE`, `INT-SQLITE-LEASE-HEARTBEAT`, `INT-SQLITE-LEASE-EXPIRE`, `INT-SQLITE-FENCE`, `UNIT-CORE-LEASE-001`, `CONTRACT-QUEUE`, `INT-WORKER-LOCK`, `UNIT-CONTRACT-IDEM-001` | `UAT-M1-GOAL` |
| WF-07 | Trace stages to requirements, artifacts, gates, and external ids. | `UNIT-CORE-TRACE-001`, `UNIT-APP-EVIDENCE-001`, `NFR-08-CORR`, `INT-CLICKUP-FIELDS` | `UAT-M1-GOAL`, `UAT-M3-ATTENDANCE` |
| WF-08 | Approvals, expiry, delegation limits, rejection, escalation, invalidation. | `UNIT-APP-APPROVE-003`, `UNIT-APP-APPROVE-004`, `UNIT-APP-REJECT-001`, `UNIT-CORE-EXPIRE-001`, `UNIT-CORE-EXPIRE-002`, `UNIT-CORE-INVALIDATE-001` | `UAT-M1-ASK`, `UAT-M2-INTAKE` |
| WF-09 | Triggers from CLI, SDK, ClickUp, webhook, schedule, and CI, without recursive duplicates. | `UNIT-APP-RUN-002`, `HOST-SDK-CREATE-001`, `INT-CLICKUP-ONCE`, `INT-CLICKUP-LOOP`, `UNIT-APP-SCHEDULE-001`, `UNIT-APP-CI-001` | `UAT-M2-INTAKE` |
| WF-10 | Routing by role, capability, quota, and budget. Fallback only when policy allows. | `UNIT-APP-RESUME-002`, `CONF-RUNTIME-SWITCH`, `CONF-RUNTIME-CAPABILITY`, `NFR-10-BUDGET`, `UNIT-CORE-BUDGET-001` | `UAT-M4-RELEASE` for the budget and unknown-deploy pause. Routing itself is an engine test. |
| WF-11 | Multi-repo, ownership, fair queues, distributed execution. | `NFR-02-SCALE`, `NFR-02-NO-DUP`, `INT-PG-SHARE`, `NFR-06-QUEUE` | None until a later human script is added. M5 exit is `UAT-M5-PLUGIN` plus these tests. |
| WF-12 | Read-only graph, events, status, and replayable audit. | `UNIT-APP-QUERY-READONLY`, `UNIT-APP-STATUS-001`, `UNIT-APP-GRAPH-001`, `HOST-CLI-STATUS`, `E2E-STATUS`, `INT-SQLITE-BACKUP` | `UAT-M1-GOAL`, `UAT-M1-TAKEOVER` |
| WF-13 | Reject missing, medium, or low confidence. Open one human review. Do not execute. | `UNIT-CORE-CONF-MEDIUM`, `UNIT-CORE-CONF-LOW`, `UNIT-CORE-CONF-MISSING`, `UNIT-CORE-CONF-TABLE`, `UNIT-CORE-CONF-DEDUP`, `INT-MOCK-MEDIUM`, `INT-CLICKUP-CONF` | `UAT-M1-ASK` |
| WF-14 | Store sprint, ceremony, position, and pin records. Refuse a pin that fails the agreement rule. | `UNIT-CONTRACT-CEREMONY-001`, `UNIT-CONTRACT-POSITION-001`, `UNIT-APP-CEREMONY-001`, `UNIT-APP-PINSKILLS-001`, `UNIT-APP-PINSKILLS-002`, `UNIT-CORE-RETRO-002`, `UNIT-CORE-RETRO-003` | `UAT-M3-SPRINT` |
| WF-15 | Pin skills and workflows on the sprint and on each run. Refuse hot-swap on an active run. | `UNIT-CORE-PIN-002`, `UNIT-CORE-PIN-003`, `UNIT-CORE-PIN-004`, `UNIT-APP-PIPE-002`, `UNIT-APP-PINSKILLS-004`, `PROP-CACHE-002` | `UAT-M3-SPRINT` |

## 4. Lifecycle stages

Stage exit is an engine result: gates, decision records, and human waits. Role narratives are pack data under `PACK-ROLE-MATRIX`. They are not a second state machine.

| ID | Exit the tests must enforce | Catalog IDs | UAT |
|---|---|---|---|
| S00 Intake | Valid intake, duplicate linked, decision record present | `UNIT-APP-RUN-001`, `UNIT-APP-RUN-002`, `UNIT-APP-INIT-001`, `INT-LOCAL-ROUNDTRIP`, `INT-CLICKUP-ONCE`, `UNIT-CONTRACT-DEC-001` | `UAT-M1-GOAL`, `UAT-M2-INTAKE` |
| S01 Discovery | Sources and uncertainty stored. Non-high confidence asks a human. No invented interviews. | `UNIT-CORE-CONF-SCOPE`, `UNIT-CORE-QUESTION-001`, `UNIT-CORE-QUESTION-002`, `PACK-NO-INVENT` | `UAT-M1-ASK` |
| S02 Product definition | Scope accepted. Every requirement has an id. | `UNIT-CORE-PLAN-001`, `UNIT-CORE-TRACE-001`, `UNIT-APP-APPROVE-003`, `UNIT-CORE-CONF-SCOPE` | `UAT-M3-ATTENDANCE` |
| S03 UX design | Design review. An inaccessible critical workflow blocks the stage. A backend-only change may skip with a not-applicable record. | `UNIT-CORE-S03-001`, `UNIT-CORE-SKIP-001`, `UNIT-CORE-SKIP-002`, `UNIT-CORE-COMPILE-007` | `UAT-M3-ATTENDANCE` observes the admin flow the human can actually use. |
| S04 Technical design | Artifacts valid and traceable. Decision record present. | `UNIT-CORE-COMPILE-001`, `UNIT-CONTRACT-DEC-001`, `UNIT-CORE-TRACE-001` | None as a separate script. The attendance architecture is evidence inside `UAT-M3-ATTENDANCE` only when the human needs it to judge the goal. |
| S05 ARB | No unresolved blocking finding. Decision bound to the pinned artifact. Author does not self-approve. | `SEC-SELF-APPROVAL`, `UNIT-APP-APPROVE-006`, `UNIT-CORE-INVALIDATE-001`, `UNIT-CORE-FINDING-001` | None. |
| S06 Design SRR | Critical findings block. Required risks wait for a human. | `UNIT-CORE-CONF-FORCE-SECURITY`, `UNIT-CORE-GATE-STATUS-001`, `SEC-PROMPT-POLICY` | None. |
| S07 Planning | Feasible plan, owners, limits, QA criteria, high confidence or a human. | `UNIT-CORE-PLAN-001`, `UNIT-CORE-PLAN-002`, `UNIT-CORE-PLAN-003`, `UNIT-CORE-PLAN-004`, `UNIT-CORE-PLAN-005`, `UNIT-CORE-PLAN-006`, `UNIT-CORE-PLAN-007`, `UNIT-CORE-PLAN-008`, `UNIT-CORE-FANOUT-001` | `UAT-M1-GOAL` |
| S08 Development | Tests on the pinned commit. Scope respected. | `INT-WORKER-WORKTREE`, `INT-WORKER-PATH`, `INT-GATE-EXIT`, `INT-GATE-SHA`, `E2E-M1-DEMO` | `UAT-M1-TAKEOVER` |
| S09 Code quality and review | Blocking findings closed on the exact SHA. A lying summary fails. Debt tracked. | `INT-GATE-LYING`, `INT-GATE-SHA`, `UNIT-CORE-FINDING-001`, `UNIT-CORE-FINDING-002`, `UNIT-CORE-DEBT-001`, `PACK-ROLE-DUTY` | `UAT-M1-GOAL` |
| S10 Candidate integration | Candidate immutable. Suite runs on that SHA. Overlapping paths do not race. | `E2E-AT-05`, `INT-WORKER-LOCK`, `INT-GATE-SHA`, `UNIT-CORE-PATH-001` | `UAT-M1-GOAL` |
| S11 Independent QA | Required matrix on the candidate. Unknown is not a pass. Missing tools block. | `UNIT-CORE-GATE-STATUS-001`, `INT-GATE-MISSING`, `INT-GATE-RERUN`, `UNIT-CORE-CONF-COMMAND`, `UNIT-CORE-FAIL-KIND-001` | `UAT-M1-GOAL` |
| S12 Release SRR | Disposition on the candidate. Required human sign-off stays human. | `UNIT-CORE-CONF-FORCE-SECURITY`, `INT-GATE-SHA`, `UNIT-APP-APPROVE-004` | `UAT-M4-RELEASE` |
| S13 UAT | Simulation and human decision are separate. Only the human satisfies the gate. | `UNIT-CORE-CONF-FORCE-UAT`, `PACK-ROLE-DUTY`, `PACK-SKIP-HUMAN`, `UNIT-CORE-COMPILE-001` | `UAT-M3-ATTENDANCE` |
| S14 Release readiness | Manifest, rollback, and candidate verified. | `UNIT-CORE-TRACE-001`, `NFR-13-RETENTION`, `E2E-M4-STAGING` | `UAT-M4-RELEASE` |
| S15 Delivery | Human production approval by default. Result comes from CI, not from a model. | `UNIT-CORE-CONF-FORCE-PRODUCTION`, `UNIT-APP-APPROVE-007`, `E2E-AT-22`, `UNIT-CORE-AUTO-001` | `UAT-M2-NO-SHIP`, `UAT-M4-RELEASE` |
| S16 Verification | Health criteria met, or incident and rollback. Unknown deploy blocks a repeat. | `UNIT-CORE-S16-001`, `UNIT-CORE-UNKNOWN-002`, `CHAOS-NET-DEPLOY`, `E2E-M4-STAGING` | `UAT-M4-RELEASE` |
| S17 Learning | Agreement rule or a human review. Ordinary pins are next sprint only. Governance waits for an administrator. | `UNIT-CORE-RETRO-001`, `UNIT-CORE-RETRO-007`, `UNIT-CORE-CEREMONY-001`, `UNIT-CORE-PIN-001`, `UNIT-CORE-PIN-003` | `UAT-M3-SPRINT` |

## 5. Non-functional requirements

| ID | Catalog IDs | UAT |
|---|---|---|
| NFR-01 | `NFR-01-OFFLINE`, `NFR-01-CONCURRENCY` | `UAT-SETUP` |
| NFR-02 | `NFR-02-SCALE`, `NFR-02-NO-DUP` | None. Synthetic load only. |
| NFR-03 | `NFR-03-DISPATCH` | None. |
| NFR-04 | `NFR-04-DURABILITY`, `INT-SQLITE-ATOMIC`, `INT-SQLITE-KILL-BEFORE`, `INT-SQLITE-KILL-AFTER`, `INT-SQLITE-BACKUP`, `INT-SQLITE-MIGRATE` | `UAT-M1-GOAL` |
| NFR-05 | `NFR-05-LOCAL` | `UAT-SETUP` |
| NFR-06 | `NFR-06-QUEUE`, `INT-CLICKUP-RATE` | None. |
| NFR-07 | `NFR-07-EXTEND`, `CONTRACT-RUNTIME-FOURTH`, `CONTRACT-INTEGRATION-SECOND` | `UAT-M5-PLUGIN` |
| NFR-08 | `NFR-08-CORR`, `E2E-STATUS` | `UAT-M1-GOAL` |
| NFR-09 | `NFR-09-SEC`, `SEC-PATH-TRAVERSAL`, `SEC-SYMLINK`, `SEC-PROMPT-SECRET`, `SEC-PROMPT-POLICY`, `SEC-WEBHOOK-REPLAY`, `SEC-WEBHOOK-SIGNATURE`, `SEC-CROSS-PROJECT`, `SEC-REDACT-LOG`, `SEC-PLUGIN-DENY` | `UAT-SETUP` checks secret-free doctor output. |
| NFR-10 | `NFR-10-CACHE`, `NFR-10-BUDGET`, `PROP-CACHE-003`, `INT-WORKER-CACHE`, `UNIT-CORE-BUDGET-001` | `UAT-M1-TAKEOVER` |
| NFR-11 | `NFR-11-OS` | `UAT-SETUP` on the OS the milestone claims. |
| NFR-12 | `NFR-12-ERRORS`, `HOST-CLI-EXIT-001`, `UNIT-APP-PIPE-DRY` | `UAT-SETUP` |
| NFR-13 | `NFR-13-RETENTION`, `PROP-SECRET-001` | None. |
| NFR-14 | `NFR-14-COLOR`, `HOST-CLI-NOCOLOR-001` | None. |
| NFR-15 | `NFR-15-LATENCY`, `UNIT-CORE-CONF-MEDIUM` | `UAT-M1-ASK` |

## 6. Acceptance scenarios AT-01 through AT-32

| ID | Catalog IDs | UAT |
|---|---|---|
| AT-01 | `E2E-AT-01`, `HOST-CLI-DOCTOR`, `HOST-CLI-DOCTOR-001` | `UAT-SETUP` |
| AT-02 | `CONF-RUNTIME-SCHEMA`, `CONF-RUNTIME-HASH`, `CONF-RUNTIME-CANCEL`, `CONF-RUNTIME-CAPABILITY`, `CONTRACT-RUNTIME` | None. Opt-in conformance. |
| AT-03 | `CONF-RUNTIME-SWITCH`, `PROP-CACHE-001`, `UNIT-APP-RESUME-002` | `UAT-M1-TAKEOVER` when a second runtime is productized. Until then the mock switch in `UNIT-APP-RESUME-002` is the automated bar. |
| AT-04 | `UNIT-CORE-COMPILE-002`, `UNIT-CORE-COMPILE-003`, `UNIT-CORE-COMPILE-005`, `E2E-AT-04` | None. |
| AT-05 | `UNIT-CORE-PATH-001`, `UNIT-CORE-PATH-002`, `E2E-AT-05`, `INT-WORKER-LOCK` | None. |
| AT-06 | `INT-GATE-LYING`, `UNIT-CORE-CONF-COMMAND`, `INT-MOCK-LYING` | `UAT-M1-GOAL` |
| AT-07 | `UNIT-CORE-INVALIDATE-001`, `INT-GATE-SHA`, `INT-SCM-SHA` | `UAT-M2-INTAKE` |
| AT-08 | `INT-CLICKUP-ONCE`, `SEC-WEBHOOK-REPLAY` | `UAT-M2-INTAKE` |
| AT-09 | `INT-CLICKUP-DONE`, `INT-CLICKUP-STATUS` | `UAT-M2-INTAKE` |
| AT-10 | `UNIT-APP-APPROVE-004`, `UNIT-APP-APPROVE-005`, `UNIT-APP-APPROVE-006`, `SEC-SELF-APPROVAL` | `UAT-M2-INTAKE` |
| AT-11 | `INT-WORKER-CRASH-WRITE`, `INT-WORKER-CRASH-PR`, `CHAOS-KILL-MID-WRITE`, `CHAOS-KILL-MID-PR` | `UAT-M1-GOAL` |
| AT-12 | `CHAOS-NET-DEPLOY`, `UNIT-CORE-UNKNOWN-002` | `UAT-M4-RELEASE` |
| AT-13 | `UNIT-CORE-BUDGET-001`, `NFR-10-BUDGET`, `INT-CLICKUP-RATE`, `INT-CLICKUP-AUTH`, `CONTRACT-RUNTIME` | `UAT-M4-RELEASE` covers unknown cost and deploy pause. Outage behavior is the catalog. |
| AT-14 | `SEC-PROMPT-SECRET`, `SEC-PROMPT-POLICY`, `SEC-SHELL` | None. Milestone exit uses the test output as the evidence. A person does not re-run the attack by hand. |
| AT-15 | `INT-GATE-MISSING`, `UNIT-CORE-GATE-STATUS-001` | None. |
| AT-16 | `UNIT-CORE-CONF-FORCE-UAT`, `PACK-ROLE-DUTY`, `PACK-SKIP-HUMAN` | `UAT-M3-ATTENDANCE` |
| AT-17 | `INT-SCM-PROTECT`, `INT-SCM-CAPABILITY` | None. |
| AT-18 | `INT-WORKER-CANCEL`, `UNIT-CORE-CANCEL-001`, `UNIT-APP-CANCEL-001` | None. |
| AT-19 | `CONTRACT-RUNTIME-FOURTH`, `CONTRACT-INTEGRATION-SECOND`, `NFR-07-EXTEND` | `UAT-M5-PLUGIN` |
| AT-20 | `INT-SQLITE-BACKUP`, `INT-SQLITE-MIGRATE` | None. |
| AT-21 | `UNIT-CORE-REWORK-001`, `UNIT-CORE-REWORK-002`, `UNIT-APP-REJECT-002` | None. |
| AT-22 | `UNIT-APP-APPROVE-007`, `E2E-AT-22`, `UNIT-CORE-TIER-R0` | `UAT-M2-NO-SHIP` |
| AT-23 | `SEC-WEBHOOK-REPLAY`, `SEC-WEBHOOK-SIGNATURE`, `SEC-PATH-TRAVERSAL`, `SEC-REDACT-LOG`, `SEC-CROSS-PROJECT`, `INT-CLICKUP-SIGNATURE`, `SEC-INGRESS` | None. |
| AT-24 | `NFR-02-SCALE`, `NFR-02-NO-DUP` | None. |
| AT-25 | `UNIT-CORE-RETRO-002`, `UNIT-CORE-RETRO-003` | `UAT-M3-SPRINT` |
| AT-26 | `UNIT-CORE-CONF-MEDIUM`, `UNIT-CORE-CONF-LOW`, `UNIT-CORE-CONF-MISSING`, `UNIT-CORE-CONF-DEDUP` | `UAT-M1-ASK` |
| AT-27 | `UNIT-CORE-RETRO-005` | `UAT-M3-SPRINT` |
| AT-28 | `UNIT-CORE-RETRO-001`, `UNIT-CORE-PIN-001`, `UNIT-APP-PINSKILLS-001` | `UAT-M3-SPRINT` |
| AT-29 | `UNIT-CORE-PIN-003`, `UNIT-APP-PINSKILLS-004` | `UAT-M3-SPRINT` |
| AT-30 | `UNIT-CORE-CONF-FORCE-PRODUCTION`, `UNIT-CORE-CONF-FORCE-SECURITY`, `UNIT-CORE-CONF-FORCE-TIER`, `UNIT-CORE-CONF-FORCE-UAT`, `UNIT-CORE-CONF-FORCE-GOVERNANCE` | `UAT-M2-NO-SHIP`, `UAT-M3-ATTENDANCE`, `UAT-M4-RELEASE` |
| AT-31 | `UNIT-CORE-CEREMONY-001`, `UNIT-CORE-CEREMONY-002` | `UAT-M3-SPRINT` |
| AT-32 | `UNIT-CORE-CEREMONY-003`, `UNIT-APP-CEREMONY-002` | `UAT-M3-SPRINT` |

## 7. Application commands

Design section 5.1. Host IDs prove the CLI and SDK do not invent a second rule.

| Command | Catalog IDs | UAT |
|---|---|---|
| `init` | `UNIT-APP-INIT-001`, `UNIT-APP-INIT-002`, `HOST-CLI-INIT`, `UNIT-APP-BASELINE-001` | `UAT-SETUP` |
| `validate` | `UNIT-APP-VALIDATE-001`, `UNIT-APP-VALIDATE-002`, `HOST-CLI-CONFIG-VALIDATE`, `HOST-CLI-WORKFLOW-VALIDATE` | `UAT-SETUP` |
| `run` | `UNIT-APP-RUN-001`, `UNIT-APP-RUN-002`, `UNIT-APP-RUN-003`, `HOST-CLI-RUN`, `UNIT-APP-PIPE-DRY` | `UAT-M1-GOAL` |
| `pause` | `UNIT-APP-PAUSE-001`, `UNIT-APP-PAUSE-002`, `HOST-CLI-PAUSE` | `UAT-M1-TAKEOVER` |
| `resume` | `UNIT-APP-RESUME-001`, `UNIT-APP-RESUME-002`, `HOST-CLI-RESUME` | `UAT-M1-TAKEOVER` |
| `cancel` | `UNIT-APP-CANCEL-001`, `UNIT-APP-CANCEL-002`, `HOST-CLI-CANCEL`, `UNIT-CORE-CANCEL-001` | None. |
| `retry` | `UNIT-APP-RETRY-001`, `UNIT-APP-RETRY-002`, `UNIT-APP-RETRY-003`, `HOST-CLI-RETRY` | `UAT-M1-TAKEOVER` |
| `approve` | `UNIT-APP-APPROVE-001`, `UNIT-APP-APPROVE-002`, `UNIT-APP-APPROVE-003`, `UNIT-APP-APPROVE-004`, `UNIT-APP-APPROVE-005`, `UNIT-APP-APPROVE-006`, `UNIT-APP-APPROVE-007`, `HOST-CLI-APPROVE` | `UAT-M2-INTAKE`, `UAT-M2-NO-SHIP` |
| `reject` | `UNIT-APP-REJECT-001`, `UNIT-APP-REJECT-002`, `HOST-CLI-REJECT` | None. |
| `answer` | `UNIT-APP-ANSWER-001`, `UNIT-APP-ANSWER-002`, `UNIT-APP-ANSWER-003`, `UNIT-APP-ANSWER-004`, `HOST-CLI-ANSWER` | `UAT-M1-ASK` |
| `ceremony` | `UNIT-APP-CEREMONY-001`, `UNIT-APP-CEREMONY-002`, `UNIT-APP-CEREMONY-GOAL`, `HOST-CLI-CEREMONY` | `UAT-M3-SPRINT`, `UAT-SESSION` |
| `pinSkills` | `UNIT-APP-PINSKILLS-001`, `UNIT-APP-PINSKILLS-002`, `UNIT-APP-PINSKILLS-003`, `UNIT-APP-PINSKILLS-004`, `HOST-CLI-SKILLS` | `UAT-M3-SPRINT` |

Pipeline steps that every mutating command shares: `UNIT-APP-PIPE-001`, `UNIT-APP-PIPE-002`, `UNIT-APP-PIPE-003`, `UNIT-APP-PIPE-004`, `UNIT-APP-PIPE-005`, `UNIT-APP-PIPE-006`, `UNIT-APP-PIPE-DRY`.

CLI commands that are not a second business rule:

| CLI | Catalog IDs |
|---|---|
| `doctor` | `HOST-CLI-DOCTOR`, `HOST-CLI-DOCTOR-001` |
| `config explain` | `HOST-CLI-CONFIG-EXPLAIN` |
| `integration connect` | `HOST-CLI-INTEGRATION-CONNECT`, `INT-CLICKUP-DRY` |
| `integration reconcile` | `HOST-CLI-INTEGRATION-RECONCILE`, `INT-CLICKUP-RECONCILE` |
| `status` | `HOST-CLI-STATUS`, `E2E-STATUS` |
| `graph` | `HOST-CLI-GRAPH` |
| `logs` | `HOST-CLI-LOGS`, `SEC-REDACT-LOG` |
| `evidence` | `HOST-CLI-EVIDENCE` |
| `decisions` | `HOST-CLI-DECISIONS` |
| `report` | `HOST-CLI-REPORT` |
| `sprint plan` | `HOST-CLI-SPRINT` |
| `debug export` | `HOST-CLI-DEBUG` |
| `worker start` | `HOST-CLI-WORKER` |
| `plugin add` | `HOST-CLI-PLUGIN-ADD`, `SEC-PLUGIN-DENY` |
| `plugin test` | `HOST-CLI-PLUGIN-TEST` |
| `karigar` with no arguments | `HOST-CLI-SESSION-NOTTY`, `HOST-CLI-SESSION-SETUP-DRY`, `HOST-CLI-SESSION-CEREMONY-BEFORE-RUN`, `HOST-CLI-SESSION-NO-DEPLOY`, `HOST-CLI-SESSION-NO-STDIN`, `HOST-CLI-SESSION-UNKNOWN`, `HOST-CLI-SESSION-WAIT`, `HOST-CLI-SESSION-STOP`, `UNIT-APP-CEREMONY-GOAL` |

`HOST-SDK-CREATE-001` covers the SDK host for the same command and query surface.

## 8. Queries

| Query | Catalog IDs | UAT |
|---|---|---|
| `status` | `UNIT-APP-STATUS-001`, `UNIT-APP-STATUS-002`, `UNIT-APP-QUERY-READONLY`, `E2E-STATUS` | `UAT-M1-GOAL`, `UAT-M1-ASK` |
| `graph` | `UNIT-APP-GRAPH-001`, `UNIT-APP-QUERY-READONLY` | `UAT-M1-TAKEOVER` |
| `decisions` | `UNIT-APP-DECISIONS-001`, `UNIT-APP-QUERY-READONLY` | `UAT-M1-ASK` |
| `evidence` | `UNIT-APP-EVIDENCE-001`, `UNIT-APP-QUERY-READONLY` | `UAT-M1-TAKEOVER` |
| `sprint` | `UNIT-APP-SPRINT-001`, `UNIT-APP-QUERY-READONLY` | `UAT-M3-SPRINT` |
| `skillsPending` | `UNIT-APP-SKILLS-001`, `UNIT-APP-QUERY-READONLY` | `UAT-M3-SPRINT` |

## 9. Domain events

Schema IDs must exist even when the emitting behavior lands in a later milestone. The behavior column is the test that must cause the event, not only parse it.

| Event | Schema ID | Emitted and asserted by |
|---|---|---|
| `RunCreated` | `UNIT-CONTRACT-EVENT-RUN-CREATED` | `UNIT-APP-RUN-001` |
| `TaskReady` | `UNIT-CONTRACT-EVENT-TASK-READY` | `UNIT-CORE-TASK-MATRIX` |
| `AttemptStarted` | `UNIT-CONTRACT-EVENT-ATTEMPT-STARTED` | `UNIT-CORE-TASK-MATRIX` |
| `AttemptFinished` | `UNIT-CONTRACT-EVENT-ATTEMPT-FINISHED` | `UNIT-CORE-FAIL-KIND-001` |
| `ArtifactAccepted` | `UNIT-CONTRACT-EVENT-ARTIFACT-ACCEPTED` | `INT-FS-HASH`, `UNIT-CORE-TASK-MATRIX` |
| `GateEvaluated` | `UNIT-CONTRACT-EVENT-GATE-EVALUATED` | `INT-GATE-EXIT` |
| `DecisionRecorded` | `UNIT-CONTRACT-EVENT-DECISION-RECORDED` | `UNIT-CONTRACT-DEC-001`, `UNIT-CORE-CONF-EXECUTE` |
| `HumanReviewOpened` | `UNIT-CONTRACT-EVENT-HUMAN-REVIEW-OPENED` | `UNIT-CORE-CONF-MEDIUM` |
| `ApprovalRequested` | `UNIT-CONTRACT-EVENT-APPROVAL-REQUESTED` | `UNIT-CORE-RUN-MATRIX` |
| `ApprovalRecorded` | `UNIT-CONTRACT-EVENT-APPROVAL-RECORDED` | `UNIT-APP-APPROVE-003` |
| `FindingOpened` | `UNIT-CONTRACT-EVENT-FINDING-OPENED` | `INT-GATE-LYING`, `UNIT-CORE-FINDING-002` |
| `CeremonyRecorded` | `UNIT-CONTRACT-EVENT-CEREMONY-RECORDED` | `UNIT-APP-CEREMONY-001` |
| `SkillPinProposed` | `UNIT-CONTRACT-EVENT-SKILL-PIN-PROPOSED` | `UNIT-APP-CEREMONY-001` |
| `SkillPinned` | `UNIT-CONTRACT-EVENT-SKILL-PINNED` | `UNIT-CORE-PIN-001` |
| `ExternalEffectUnknown` | `UNIT-CONTRACT-EVENT-EXTERNAL-UNKNOWN` | `INT-MOCK-UNKNOWN`, `UNIT-CORE-UNKNOWN-001` |
| `BudgetPaused` | `UNIT-CONTRACT-EVENT-BUDGET-PAUSED` | `UNIT-CORE-BUDGET-001`, `NFR-10-BUDGET` |
| `HumanResponseRequired` | `UNIT-CONTRACT-EVENT-HUMAN-RESPONSE-REQUIRED` | `UNIT-CORE-CONF-TABLE` |

`UNIT-CONTRACT-EVENT-CLOSED` rejects any name outside this list.

## 10. Risk tiers and non-delegable decisions

| ID | Catalog IDs | UAT |
|---|---|---|
| R0 | `UNIT-CORE-TIER-R0`, `UNIT-CORE-TIER-MATRIX` | None. |
| R1 | `UNIT-CORE-TIER-MATRIX`, `E2E-M1-DEMO` | `UAT-M1-GOAL` |
| R2 | `UNIT-CORE-TIER-MATRIX` | None until a team-milestone feature script beyond the R3 pilot is added. The matrix still blocks a missing QA or security baseline. |
| R3 | `UNIT-CORE-TIER-R3`, `PACK-LOWER-TIER` | `UAT-M3-ATTENDANCE` |
| R4 | `UNIT-CORE-TIER-R4`, `UNIT-CORE-AUTO-005` | None. Emergency still cannot skip the human approver. |
| Tier raise | `UNIT-CORE-POL-005` | None. |
| Tier lower refused | `UNIT-CORE-POL-004`, `UNIT-CORE-POL-006`, `UNIT-CORE-CONF-FORCE-TIER` | None. |
| Production | `UNIT-CORE-CONF-FORCE-PRODUCTION`, `UNIT-APP-APPROVE-007` | `UAT-M2-NO-SHIP`, `UAT-M4-RELEASE` |
| Security acceptance | `UNIT-CORE-CONF-FORCE-SECURITY` | None. |
| Genuine UAT | `UNIT-CORE-CONF-FORCE-UAT` | `UAT-M3-ATTENDANCE` |
| Governance | `UNIT-CORE-CONF-FORCE-GOVERNANCE`, `UNIT-CORE-RETRO-007` | `UAT-M3-SPRINT` |

Autonomy modes are `UNIT-CORE-AUTO-001` through `UNIT-CORE-AUTO-006`. `approval_gated` is the default asserted by `E2E-M1-DEMO`.

## 11. Milestones

| Milestone | Catalog exit | Human exit |
|---|---|---|
| M0 | Catalog section 20, M0 row | `UAT-SETUP` |
| M1 | Catalog section 20, M1 row | `UAT-M1-GOAL`, `UAT-M1-ASK`, `UAT-M1-TAKEOVER`, `UAT-SETUP` |
| M2 | Catalog section 20, M2 row | `UAT-M2-INTAKE`, `UAT-M2-NO-SHIP`, `UAT-SETUP` |
| M3 | Catalog section 20, M3 row | `UAT-M3-ATTENDANCE`, `UAT-M3-SPRINT`, `UAT-SETUP` |
| M4 | Catalog section 20, M4 row | `UAT-M4-RELEASE`, `UAT-SETUP` |
| M5 | Catalog section 20, M5 row | `UAT-M5-PLUGIN`, `UAT-SETUP` |

## 12. UAT checks to engine tests

| UAT | Engine tests that must be green first |
|---|---|
| `UAT-SETUP` | `E2E-AT-01`, `HOST-CLI-DOCTOR-001` |
| `UAT-M1-GOAL` | `E2E-M1-DEMO`, `INT-GATE-LYING`, `INT-WORKER-CRASH-PR`, `UNIT-CORE-CONF-MEDIUM` |
| `UAT-M1-ASK` | `UNIT-APP-ANSWER-001`, `UNIT-APP-ANSWER-002`, `UNIT-APP-ANSWER-003`, `UNIT-CORE-CONF-DEDUP` |
| `UAT-M1-TAKEOVER` | `UNIT-APP-RESUME-001`, `INT-WORKER-CACHE`, `INT-WORKER-PATH` |
| `UAT-M2-INTAKE` | `INT-CLICKUP-ONCE`, `INT-CLICKUP-DONE`, `INT-CLICKUP-STALE`, `E2E-M2-CLICKUP` |
| `UAT-M2-NO-SHIP` | `E2E-AT-22`, `UNIT-APP-APPROVE-007` |
| `UAT-M3-ATTENDANCE` | `UNIT-CORE-CONF-FORCE-UAT`, `UNIT-CORE-TIER-R3`, `PACK-ROLE-DUTY` |
| `UAT-M3-ATTENDANCE-REQ01` | Human check inside `UAT-M3-ATTENDANCE`. No engine test replaces the admin configuring a grace period. |
| `UAT-M3-ATTENDANCE-REQ02` | Human check. Preview must leave payroll figures unchanged. |
| `UAT-M3-ATTENDANCE-REQ03` | Human check. Timezone and rounding are observed on the staging candidate. |
| `UAT-M3-ATTENDANCE-REQ04` | Human check. The unauthorized session is performed by a person. |
| `UAT-M3-ATTENDANCE-REQ05` | Human check. The actor opens the audit entry. |
| `UAT-M3-SPRINT` | `UNIT-CORE-RETRO-001`, `UNIT-CORE-RETRO-002`, `UNIT-CORE-PIN-003`, `UNIT-CORE-CEREMONY-003`, `E2E-M3-CEREMONY` |
| `UAT-M4-RELEASE` | `E2E-M4-STAGING`, `CHAOS-NET-DEPLOY`, `UNIT-CORE-UNKNOWN-002` |
| `UAT-M5-PLUGIN` | `E2E-M5-PLUGIN`, `CONTRACT-RUNTIME-FOURTH`, `SEC-PLUGIN-DENY` |
| `UAT-SESSION` | `HOST-CLI-SESSION-NOTTY`, `HOST-CLI-SESSION-SETUP-DRY`, `HOST-CLI-SESSION-CEREMONY-BEFORE-RUN`, `HOST-CLI-SESSION-NO-DEPLOY`, `HOST-CLI-SESSION-NO-STDIN`, `HOST-CLI-SESSION-UNKNOWN`, `HOST-CLI-SESSION-WAIT`, `HOST-CLI-SESSION-STOP`, `UNIT-APP-CEREMONY-GOAL` |
