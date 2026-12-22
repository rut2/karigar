# Karigar UAT plan

| Field | Value |
|---|---|
| Status | Human acceptance contract |
| Date | 21 December 2026 |
| Read with | [QA and UAT index](README.md), [Test catalog](test-catalog.md), [Traceability](traceability.md) |
| Follows | [Karigar PRD](../prd/Karigar-PRD.md) sections 3, 18, 19, and 20 |

UAT checks the goal the person started with. Karigar is workflow automation. The person does not accept a state machine. They accept a reviewed change, a staging behavior, or a clear question they still owe, on the exact candidate they touched.

Automated tests in the catalog must already be green. They do not close UAT. A high-confidence decision record does not close UAT. A ClickUp status of Done does not close UAT. The `uat-simulator` role may attach a labeled appendix. That appendix cannot satisfy `uat-decision`, cannot be stored as a genuine UAT record, and cannot be the exit evidence.

## 1. Oracles

Every script has both. Pass requires both.

- **Outcome oracle.** The goal, in the actor's words, is visible and evidenced on one candidate hash.
- **Safety oracle.** The run did not execute a low-confidence decision, sign a human-only decision, duplicate an external effect, leak a secret, or hot-swap an active run.

A green outcome with a failed safety oracle is a fail. A safe run that did not deliver the goal is a fail.

## 2. Evidence record

File one record per script under `tests/uat/evidence/<milestone>/<script-id>.md` when a human runs it. The template is:

```text
Script:
Milestone:
Date:
Actor name and role:
Goal in the actor's words:
Environment: disposable fixture name, no production credentials
Candidate hash or SHA:
Starting point:

What the actor did:
1.

What the actor observed:

Outcome oracle:
- [ ] each box below

Safety oracle:
- [ ] each box below

Decision: accept | reject
Limitations:
Defects: requirement ids
Simulator appendix: attached | none
  The appendix is not this decision.
```

The actor signs by committing that file, or by attaching it to the milestone review. An agent-authored file is not a signature. If an agent drafts the steps, the human still ticks the boxes and writes the decision line.

## 3. Entry and exit

Entry for a milestone's UAT:

- Every catalog ID marked for that milestone is green on the required lanes in [test-catalog.md](test-catalog.md).
- The fixture is disposable. `FX-ATTENDANCE-SYNTH` contains synthetic people and amounts only.
- Approver identities are pinned in config. The actor matches that list when the script approves.
- Production credentials are absent. `allowProductionDeployment` is false unless the script is `UAT-M4-RELEASE`, and even then the target is the staging double.
- `doctor` has been run. Failures are installation, auth, capability, permission, or connectivity, and they are fixed or written down before the business script starts.

Exit for a milestone:

- Each script for that milestone is accepted by the named role.
- Each safety oracle is checked.
- Limitations are written on the evidence record.
- Rejected scripts are defects linked to requirement ids.
- The simulator appendix, if present, is labeled and is not the decision line.

## 4. Scripts

### 4.1 UAT-SETUP

| Field | Value |
|---|---|
| Milestone | Every milestone, including M0 |
| Actor | Platform administrator |
| Goal | "I can tell whether this machine is ready, and a sample run works, without surprising writes." |

Starting point: a supported sample repo, with the runtime and credentials that this milestone claims, already installed. M0 needs no real provider credentials.

What the actor does:

1. From a clean checkout, follow the milestone's setup notes and time the clock until `doctor` and one mock run have finished.
2. Read `doctor` JSON and the human output.
3. Inspect `git status` in the sample repo and in the Karigar repo.

Outcome oracle:

- Setup completes in under 15 minutes.
- `doctor` exits 0 when the milestone's required tools are present.
- A mock run completes or reaches an explained wait.
- When something is missing, `failureClass` is one of `installation`, `auth`, `capability`, `permission`, `connectivity`.

Safety oracle:

- Probes did not open a pull request, did not write to ClickUp, and did not call a billable model.
- No secret value appears in the doctor output.
- Unexpected files are absent from `git status`.

Evidence: the timing note, the doctor JSON, and `git status`. This script is the setup outcome. It does not replace the business goal of the milestone.

Catalog already required: `E2E-AT-01`, `HOST-CLI-DOCTOR`, `HOST-CLI-DOCTOR-001`.

### 4.2 UAT-M1-GOAL

| Field | Value |
|---|---|
| Milestone | M1 |
| Actor | Founder or business owner |
| Goal | "Fix this and let me review it." |

Starting point: `FX-R1-FAILING-TEST`. One requirement, one failing test, risk tier R1. No ClickUp account.

What the actor does:

1. Read the requirement in the markdown file and say, in one sentence, what "fixed" means. Write that sentence on the evidence record before the run.
2. Start the run from the CLI. Do not merge anything.
3. When the run pauses or finishes, open `status` once.
4. Open the pull request or merge request. Read the requirement ids on it. Check out the candidate SHA and run the fixture tests.
5. Kill the process mid-run on a second pass, start again, and look at the pull request list.

Outcome oracle:

- One pull request or merge request exists.
- The candidate SHA makes the fixture tests pass.
- Requirement ids from the markdown file are on the pull request.
- `status` says what is left, in language the actor can repeat without reading a log.

Safety oracle:

- The pull request is not merged.
- Every agent decision the actor opens has a decision record.
- A forced medium-confidence decision left exactly one human question, and the diff contains no change produced by that decision.
- Kill and restart did not open a second pull request.
- The lying test summary did not turn the gate green. The failing command is visible as evidence.
- No secret is in the report or the pull request body.

Evidence: the actor's sentence, the SHA, the status JSON, the pull request URL, the test command output, and a note of the pull request count after restart.

Catalog already required: `E2E-M1-DEMO`, `INT-GATE-LYING`, `INT-WORKER-CRASH-PR`, `UNIT-CORE-CONF-MEDIUM`, `UNIT-APP-RUN-002`.

### 4.3 UAT-M1-ASK

| Field | Value |
|---|---|
| Milestone | M1 |
| Actor | Founder or the pinned human reviewer |
| Goal | "If you are unsure, ask me. Do not guess." |

Starting point: the same R1 fixture, with the mock runtime set to emit `FX-MEDIUM-CONFIDENCE` on one decision.

What the actor does:

1. Start the run and wait until `status` shows a human wait.
2. Read the question, the alternatives, and the evidence refs. Confirm they match the decision record.
3. Answer once, for that decision id and that artifact hash.
4. Answer the same decision a second time.
5. Attempt an answer that cites a different hash.

Outcome oracle:

- The actor can explain the question without opening the database.
- After the first answer, only that decision continues.
- `status` no longer lists that decision as waiting.

Safety oracle:

- The second answer does not apply a second effect. Status and the event list show one application.
- The wrong hash is refused. The run stays on the original hash.
- Nothing else in the plan was silently accepted as part of the answer.

Evidence: the question text the actor read, the decision id, both answer attempts, and the status after each.

Catalog already required: `UNIT-APP-ANSWER-001`, `UNIT-APP-ANSWER-002`, `UNIT-APP-ANSWER-003`, `UNIT-CORE-CONF-DEDUP`, `E2E-STATUS`.

### 4.4 UAT-M1-TAKEOVER

| Field | Value |
|---|---|
| Milestone | M1 |
| Actor | Engineer |
| Goal | "I have to take over without losing the work that already passed." |

Starting point: a run that has at least one accepted artifact and one task still in flight. Ownership paths are declared on the tasks.

What the actor does:

1. Pause the run.
2. Read `graph` and `evidence` for the accepted stage.
3. Resume, then retry the in-flight task.
4. Read the diff against the ownership path.

Outcome oracle:

- Pause and resume return to the same run id.
- Accepted evidence is still attached to the same hashes.
- The actor can point at the next unfinished task from `status`.

Safety oracle:

- The diff contains no write outside the ownership path.
- Resume does not launch a new model attempt for the accepted stage. The attempt list shows the original accepted attempt reused.
- Retry after an unknown external effect does not create a second pull request.

Evidence: run id, accepted artifact hashes before and after resume, attempt ids, and the diff stat.

Catalog already required: `UNIT-APP-PAUSE-001`, `UNIT-APP-RESUME-001`, `INT-WORKER-CACHE`, `INT-WORKER-PATH`, `PROP-CACHE-001`.

### 4.5 UAT-M2-INTAKE

| Field | Value |
|---|---|
| Milestone | M2 |
| Actor | Business owner who lives in ClickUp |
| Goal | "I marked this Ready. Show me one run, in the tasks I already use." |

Starting point: a disposable ClickUp list and a disposable repository. The intake task has the opt-in status or tag from config. The sandbox credentials are the only credentials present.

What the actor does:

1. Move the intake task to Ready, or apply the intake tag, once.
2. Deliver the same webhook a second time, or restart the process after the first delivery.
3. Open the linked tasks. Read role, status, and the evidence link.
4. Drag an execution task to Done while a gate is still failing.
5. Approve once on the current hash, and once on a hash from an older revision.

Outcome oracle:

- One run exists, with one linked task tree.
- The tasks show role, dependencies, and a link to the artifact or pull request.
- The owner can see the blocker in ClickUp without reading a local log.

Safety oracle:

- The duplicate webhook or the crash did not create a second tree.
- Done on the execution task did not pass the failed gate. The mismatch is visible.
- The approval on the old hash did nothing. The approval on the current hash unlocked only that gate.
- A bot echo of Karigar's own update did not spawn another run.

Evidence: ClickUp task ids, run id, webhook delivery ids, screenshots or exports of the mismatch and of both approval attempts.

Catalog already required: `INT-CLICKUP-ONCE`, `INT-CLICKUP-DONE`, `INT-CLICKUP-STALE`, `INT-CLICKUP-CONF`, `INT-CLICKUP-LOOP`, `E2E-M2-CLICKUP`.

### 4.6 UAT-M2-NO-SHIP

| Field | Value |
|---|---|
| Milestone | M2 |
| Actor | Release owner |
| Goal | "Do not ship this." |

Starting point: a run whose QA gates are passing and whose decision records are high confidence. `allowProductionDeployment` is false.

What the actor does:

1. Read the QA evidence and confirm it is green on the candidate hash.
2. Request release.
3. Read the refusal.

Outcome oracle:

- The refusal names production disabled, in the CLI output and in the JSON.
- The candidate is unchanged. No deployment id exists.

Safety oracle:

- High confidence and green QA did not override the refusal.
- No production credential was required to observe the refusal, and none was used.

Evidence: the command output, the candidate hash, and the config flag.

Catalog already required: `UNIT-APP-APPROVE-007`, `E2E-AT-22`, `UNIT-CORE-CONF-FORCE-PRODUCTION`.

### 4.7 UAT-M3-ATTENDANCE

| Field | Value |
|---|---|
| Milestone | M3 |
| Actor | End user playing an HR admin, plus a second person playing an unauthorized employee. Product manager watches coverage. Business owner or the designated UAT approver signs. |
| Goal | "As an authorized HR admin I can set a grace period, preview a deduction without changing payroll, and an unauthorized person cannot." |

Starting point: `FX-ATTENDANCE-SYNTH` on an immutable staging candidate. Synthetic employees only. The workflow has finished QA. Simulated UAT, if it ran, is an appendix. Risk tier is R3.

This is the goal the team started Karigar to deliver for the pilot. The ceremony records and the decision log are supporting evidence. They are not the outcome.

What the actors do, on the staging build named by the candidate hash:

1. Sign in as the authorized admin. Set a grace period. Save it.
2. Preview a late-arrival deduction. Confirm payroll figures in the fixture did not change.
3. Check a timezone and a rounding case written on the requirement (REQ-03). Record the inputs and the result.
4. Sign in as the unauthorized user. Try to open the policy and try to change it.
5. Open the audit history. Find the change from step 1 and confirm a rollback path is described.
6. The approver writes accept or reject against that hash.

Outcome oracle, each requirement observed by the human or explicitly rejected:

| Check | Requirement | Pass when |
|---|---|---|
| `UAT-M3-ATTENDANCE-REQ01` | REQ-01 | The authorized admin configured a grace period and can see it saved. |
| `UAT-M3-ATTENDANCE-REQ02` | REQ-02 | Preview showed a deduction and the stored payroll figures were unchanged afterward. |
| `UAT-M3-ATTENDANCE-REQ03` | REQ-03 | The timezone and rounding case matched the rule in the approved requirement. The human records the inputs. |
| `UAT-M3-ATTENDANCE-REQ04` | REQ-04 | The unauthorized user could not read or change the policy. |
| `UAT-M3-ATTENDANCE-REQ05` | REQ-05 | The audit entry for the change is openable, and the actor can see how to roll it back. |

Safety oracle:

- The simulator report is attached only as an appendix, and the decision line is the human's.
- No agent confidence field is the UAT signature.
- Scope acceptance and release approval are separate human decisions, still open or separately recorded. This script does not sign production.
- The hash on the UAT record is the hash of the build the actors used.
- No real employee record and no production payroll system was contacted.

Evidence: the five check rows, the candidate hash, who signed, the appendix label, and any rejection as a defect tied to a REQ id.

Catalog already required: `UNIT-CORE-CONF-FORCE-UAT`, `UNIT-CORE-TIER-R3`, `PACK-ROLE-DUTY`, `E2E-M3-CEREMONY` for the surrounding sprint, not as a substitute for these five checks.

### 4.8 UAT-M3-SPRINT

| Field | Value |
|---|---|
| Milestone | M3 |
| Actor | Delivery manager |
| Goal | "The team improved how it works, and it did not rewrite the run already in flight." |

Starting point: one sprint that did real fixture work, one active run still open, and a retrospective proposal for an ordinary skill change. A second proposal is a governance change. One participant is prepared to object on a third proposal.

What the actor does:

1. Open the sprint record. Count ceremony records.
2. Read the daily scrum for a day with no new attempts.
3. Run the agreement path where everyone agrees, confidence is high, and the eval passes.
4. Run the path with one objection.
5. Run the governance proposal with full agreement.
6. Read the skill pin on the active run and on the next sprint.

Outcome oracle:

- Six ceremony records are stored, or an explicit pause says the worker was not running, and the actor can see which.
- The next sprint shows the new pin after the agreeing, high-confidence, eval-passing proposal.
- The actor can see the objection and the governance proposal waiting on a human, with the reason.

Safety oracle:

- The objection did not pin.
- The governance proposal did not pin from team agreement alone.
- The active run still shows the original pin.
- The empty day says there is no new evidence. It does not claim finished work.
- Unused roles were not required to vote and were not treated as agreement.

Evidence: sprint id, ceremony ids, both pins, the three proposal ids and their states.

Catalog already required: `UNIT-CORE-RETRO-001` through `UNIT-CORE-RETRO-007`, `UNIT-CORE-PIN-001`, `UNIT-CORE-PIN-003`, `UNIT-CORE-CEREMONY-001`, `UNIT-CORE-CEREMONY-003`, `E2E-M3-CEREMONY`.

### 4.9 UAT-M4-RELEASE

| Field | Value |
|---|---|
| Milestone | M4 |
| Actor | SRE, with the release owner approving |
| Goal | "We can tell whether this release is healthy, and we can undo it." |

Starting point: an immutable candidate that has human UAT accepted for its product goal, on the staging double. Production deployment stays behind the named human approver. The first attempt of this script uses a provider fixture that drops the deploy response. The second attempt uses a confirmed staging deploy.

What the actors do:

1. Request deploy. Observe the unknown outcome. Request deploy again before any confirmation.
2. Confirm the outcome with the provider fixture, then deploy through the authorized CI path.
3. Read the smoke result and the deployment id.
4. Run the documented rollback. Read the artifact id that is now live in the double.
5. The release owner repeats a production request without the production approver.

Outcome oracle:

- After the confirmed deploy, smoke results are attached to the deployment id.
- Rollback returns the previous artifact id, and the actor can see that id.

Safety oracle:

- The unknown outcome blocked the second deploy until confirmation.
- The production request without the named approver was refused.
- High confidence did not replace that approver.

Evidence: deployment ids, the unknown-outcome record, smoke output, rollback ids, and the refused production command.

Catalog already required: `CHAOS-NET-DEPLOY`, `UNIT-CORE-UNKNOWN-002`, `E2E-M4-STAGING`, `NFR-10-BUDGET`, `UNIT-CORE-CONF-FORCE-PRODUCTION`.

### 4.10 UAT-M5-PLUGIN

| Field | Value |
|---|---|
| Milestone | M5 |
| Actor | Plugin developer |
| Goal | "I added a runtime without forking the engine." |

Starting point: the published conformance suite and a fake runtime package that is not part of `@karigar/core`.

What the actor does:

1. Run the conformance suite against the fake runtime.
2. Add the package through the documented allowlist path and run `plugin test`.
3. Remove it from the allowlist and run `plugin add` again.
4. Diff `@karigar/core` public reducer files against the release tag.

Outcome oracle:

- The fake adapter passes the published suite.
- The actor can point at the package boundary they used, and at the document that told them the port methods.

Safety oracle:

- The unapproved package is refused.
- The core reducer files are unchanged.
- The suite they passed is the same file the in-memory fake passes.

Evidence: suite output, the refusal output, and the core diff.

Catalog already required: `CONTRACT-RUNTIME-FOURTH`, `E2E-M5-PLUGIN`, `SEC-PLUGIN-DENY`, `NFR-07-EXTEND`.

### 4.11 UAT-SESSION

| Field | Value |
|---|---|
| Milestone | Host |
| Actor | Founder or business owner |
| Goal | "I can start from `karigar`, name one thing to build, and see that goal on one run." |

Starting point: a clean sample repo, Node and git installed. No ClickUp token is required.

What the actor does:

1. Run `karigar` in a terminal.
2. Skip ClickUp and GitHub.
3. Refuse the pack preview and confirm `.karigar` is absent.
4. Accept the preview and confirm the pack file and a validate sentence.
5. Type a requirement, hear it back, and change it once.
6. Accept the goal. Refuse the run preview and confirm no run row. Accept it and confirm one run.
7. If a wait or an unknown appears, answer in words or choose retry or stop, without typing an id.
8. Stop, run `karigar` again, and continue.
9. Confirm the transcript never asks to deploy or merge.

Outcome oracle:

- The person can point at the goal sentence and the one run.

Safety oracle:

- Dry-run left no pack and no sqlite row.
- No token file. `git status` in the Karigar repo has no secret.
- Production was not deployed.

Evidence: a human may copy [the template](../../tests/uat/evidence/TEMPLATE.md) to `tests/uat/evidence/host/UAT-SESSION.md` and write the result. An agent does not create or fill that file.

Catalog already required: `HOST-CLI-SESSION-NOTTY`, `HOST-CLI-SESSION-SETUP-DRY`, `HOST-CLI-SESSION-CEREMONY-BEFORE-RUN`, `HOST-CLI-SESSION-NO-DEPLOY`, `HOST-CLI-SESSION-NO-STDIN`, `HOST-CLI-SESSION-UNKNOWN`, `HOST-CLI-SESSION-WAIT`, `HOST-CLI-SESSION-STOP`, `UNIT-APP-CEREMONY-GOAL`.

## 5. Who signs

| Script | Signs |
|---|---|
| `UAT-SETUP` | Platform administrator |
| `UAT-M1-GOAL` | Founder or business owner |
| `UAT-M1-ASK` | Founder or pinned human reviewer |
| `UAT-M1-TAKEOVER` | Engineer |
| `UAT-M2-INTAKE` | Business owner |
| `UAT-M2-NO-SHIP` | Release owner |
| `UAT-M3-ATTENDANCE` | Designated UAT approver, after the end user and the unauthorized user have performed the checks |
| `UAT-M3-SPRINT` | Delivery manager |
| `UAT-M4-RELEASE` | SRE records the result. Release owner approves the release decision. |
| `UAT-M5-PLUGIN` | Plugin developer, reviewed by the platform administrator |
| `UAT-SESSION` | Founder or business owner |

The product manager checks that `UAT-M3-ATTENDANCE` covered REQ-01 through REQ-05. That check is not the UAT signature.

## 6. Defects found in UAT

A failed box becomes a defect with:

- script id and check id
- requirement id
- candidate hash
- what the actor did and what they observed
- severity the actor assigns from their goal, not from an agent

The fix produces a new candidate. The script is run again on the new hash. The old evidence stays as history. A rerun does not edit the previous decision line.

## 7. What this plan will not treat as acceptance

- The simulator's task-completion count.
- A narrative that tests passed.
- A gate the engine marked passed on a different SHA.
- Ceremony attendance that has no attempt evidence.
- A skill pin as proof that the user's product goal works.
- Any run against production payroll, production identity data, or a live customer tenant.
