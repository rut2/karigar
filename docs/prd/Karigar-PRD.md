# Karigar

## Product requirements document (PRD)

| Field                      | Value                                                                                                            |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Version                    | 1.1, proposed baseline                                                                                           |
| Date                       | 19 December 2026                                                                                                 |
| Status                     | Draft for product and engineering approval                                                                       |
| Product name               | Karigar                                                                                                          |
| Product type               | Open, provider-independent SDLC orchestration framework and npm packages                                         |
| Primary interface          | ClickUp from the team milestone onward, plus CLI and embeddable TypeScript SDK. M0 and M1 use files and the CLI. |
| Initial execution runtimes | Codex, Cursor Agent CLI, Claude Code                                                                             |
| Initial source control     | GitHub and GitLab                                                                                                |
| Deployment                 | Local-first; optional self-hosted distributed workers                                                            |
| Audience                   | Founders, product leaders, engineering managers, developers, QA and platform teams                               |
| Command name               | `karigar` (proposed)                                                                                             |
| Package scope              | `@karigar/*` (proposed; confirm availability before publish)                                                     |

> This is a specification to build, not an existing implementation. All numerical targets, policies, names, phase priorities and configuration examples are proposed defaults. Validate with the product owner before freezing the implementation. The product name and npm package names are proposed and are not claims of availability.

This version replaces the working title "AI Engineering OS". Karigar is the canonical name. The default roster works as one small-company Scrum team. Every agent decision in every workflow carries a confidence record and proceeds only at high confidence. Ordinary skill and workflow upgrades are adopted for the next sprint only after the participating team agrees, confidence is high, and a fixture eval passes.

## 1. Executive summary

Build Karigar, a portable engineering operating system that coordinates one Scrum team of specialized AI agents to research, specify, design, review, implement, test, release and operate software. A human supplies a business outcome, problem, feature request, defect or incident. The platform creates an accountable delivery plan, executes permitted work, collects objective evidence, and pauses when policy, low confidence, or human judgment requires it.

The product is not another coding IDE or general-purpose agent chat platform. It is an independent process, governance and integration layer above existing coding agents. The same project, policies, skills, evidence and workflow checkpoints must work with Codex, Cursor, Claude Code and other runtimes that implement a public adapter contract. It must be possible to change runtime between tasks without losing the business or engineering context.

The default roster is one team with one backlog, one sprint goal, and one ceremony cadence: backlog refinement, release planning, sprint planning, daily scrum, sprint review, and retrospective. Agents do not operate as separate departments. The delivery manager facilitates. Improvements to skills and workflows come from issues the team finds together.

ClickUp is the human-facing project management interface from the team milestone onward. GitHub and GitLab are supported code delivery systems. The orchestrator, rather than ClickUp statuses or AI chat history, owns the execution state and gate decisions. All integrations are replaceable and optional at core level.

### 1.1 Problem statement

AI coding agents are effective at scoped implementation but often lack durable multi-stage coordination, reliable handoffs, separation of duties, requirement traceability, and auditable delivery governance. Teams manually repeat product discovery, design reviews, planning, testing, task updates and operational handoffs. Individual agent sessions are not a portable project management system. Running several agents without ownership and resource isolation also introduces merge conflicts, inconsistent decisions, uncontrolled spend and unreliable quality signals. A roster that never refines its backlog, plans a release, inspects the increment, or agrees on how to improve its own skills repeats the same mistakes each run.

### 1.2 Vision

A small, adaptable AI software company working alongside humans, with the disciplines of a mature engineering organization and the speed of automated execution. The agents work as one Scrum team in a small company: they share a backlog, plan together, inspect together, and improve their skills together. Human accountability remains explicit for business decisions, risk acceptance, genuine UAT and production changes. An agent acts on its own only when the decision is inside policy and the confidence record is high. Otherwise it asks a human.

### 1.3 Product principles

1. Define once, run anywhere: canonical definitions are runtime-neutral.
2. Evidence before status: a narrative from an agent is not a passing test or approval.
3. One accountable owner per task, independent reviewer for material changes.
4. Least privilege, isolated execution and explicit side-effect controls.
5. Human ownership of business, security and release decisions according to risk.
6. Configuration over code for common workflow changes; typed extensions for advanced use.
7. Transparent costs, progress, blockers and decision history.
8. No forced SaaS, orchestration platform or coding-agent subscription dependency beyond the runtime selected by the user.
9. Progressive autonomy: start with reversible work, expand based on measured quality.
10. Small changes, reuse existing project conventions, and continuous improvement with governed skill updates. Active runs stay pinned. Governance policy does not change itself.
11. One Scrum team: the default roster shares one backlog, one sprint goal, and the six ceremonies. Unused roles do not vote.
12. High confidence or human review: every agent decision in every workflow includes a decision record. The engine executes it only when confidence is high and policy allows the action. Medium, low, or missing confidence pauses that decision for a human.
13. Improve from the retrospective: ordinary skill and workflow upgrades apply to the next sprint only after every participating agent has responded, none object, confidence is high, and the fixture eval passes.

## 2. Goals, non-goals and success measures

### 2.1 Goals

- G1: Convert one business requirement into a traceable, decomposed delivery workflow with minimal manual coordination.
- G2: Support product research, PRD, UX, architecture, architecture review board (ARB), security readiness review (SRR), development, independent quality assurance, UAT, release and production feedback.
- G3: Ship independently configurable roles, portable Agent Skills, workflows, templates, quality gates and connectors.
- G4: Support headless execution on all three initial runtimes with explicit capability negotiation; resume across runtimes from common checkpoints.
- G5: Maintain bidirectional ClickUp visibility with task ownership, dependencies, approvals, blockers and evidence links.
- G6: Support GitHub and GitLab repositories, review workflows and CI/CD without coupling core logic to either provider.
- G7: Scale from one developer and one repository to multiple teams, workers, repositories and concurrent runs.
- G8: Produce verifiable results, versioned decisions, risk registers, technical debt records and retrospectives.
- G9: Provide a documented plugin SDK and compatibility test suite so additional providers can be integrated without core forks.
- G10: Operate the default roster as one Scrum team that runs backlog refinement, release planning, sprint planning, daily scrum, sprint review, and retrospective on a shared sprint.
- G11: Continuously improve skills and workflows from issues found in the sprint. Adopt an ordinary change for the next sprint only when every participating agent has responded, there are zero objections, confidence is high, and the fixture eval passes.
- G12: Apply the high-confidence decision gate to every workflow and every role. Missing or non-high confidence opens a human review and does not execute the decision.

### 2.2 Non-goals for initial releases

- Building a new foundation model, coding IDE, general-purpose autonomous OS or proprietary agent runtime.
- Replacing ClickUp, GitHub, GitLab, CI, monitoring systems, or existing design tools.
- Guaranteeing bug-free code, universal compatibility with every AI tool, deterministic LLM output or fully autonomous production releases.
- Claiming AI-simulated user behavior is genuine customer feedback, human manual testing or real UAT.
- Automatic approval of high-risk architecture/security exceptions or bypassing existing branch protection.
- Letting high confidence authorize production deployment, security risk acceptance, a lower risk tier, genuine UAT, or a change to approval or governance policy.
- Building a hosted multi-tenant SaaS or full visual workflow designer before the local-first core is proven.
- Hot-swapping skills or workflow versions inside an active run or the current sprint.

### 2.3 Proposed measurable outcomes

| KPI                        | Initial target / definition                                                                                                                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Runtime portability        | Same fixture workflow passes contract tests on all three supported runtime adapters; switch runtime at a checkpoint without rerunning accepted stages. Quality parity across models is a separate, opt-in, budgeted eval. |
| Requirements traceability  | 100% of required acceptance criteria linked to evidence or a named, authorized exception                                                                                                                                  |
| Mandatory gate enforcement | 100% of negative-policy tests block merge/release actions controlled by framework                                                                                                                                         |
| Confidence gate            | 100% of agent decisions in the fixture suite include a decision record. Medium, low, or missing confidence does not execute and opens a human review.                                                                     |
| Crash recovery             | 100% of accepted artifacts retained in scripted crash/restart suite; no duplicate external effects in tested retry scenarios                                                                                              |
| ClickUp consistency        | 95% of normal webhook-driven updates reflected within 60 seconds under healthy connectivity; reconciliation handles missed events                                                                                         |
| Setup experience           | Target: under 15 minutes for a supported sample repository with installed runtime and credentials                                                                                                                         |
| Operational transparency   | Every attempt has role, runtime, status, timestamps, evidence and reason for failure or unknown outcome                                                                                                                   |
| Coordination efficiency    | Measure human intervention minutes and handoff overhead against a matched manual baseline; target 30% reduction after pilot. Record the baseline workflow, sample size, and timing method before claiming the result.     |
| Scrum cadence              | Each completed sprint has stored records for the six required ceremonies, or an explicit paused reason when the worker was not running                                                                                    |
| Skill improvement          | Ordinary skill changes observed in the suite are pinned only for the next sprint, only after participant agreement, high confidence, and a passing eval                                                                   |
| Quality                    | Track escaped defects, regression rate, review rework, lead time and change failure rate; no unsupported claims of improvement before baseline                                                                            |
| Cost                       | Enforced project/run limits where usage or time can be controlled; unknown billing is reported, not estimated as exact                                                                                                    |

## 3. Users and product experience

| Persona                       | Job to be done                                                                             |
| ----------------------------- | ------------------------------------------------------------------------------------------ |
| Business owner / founder      | Express a problem, choose priorities, approve scope and accept delivered business outcomes |
| Engineering manager           | Configure team, risk policy, budget and concurrency; inspect progress; resolve escalations |
| Product manager               | Review discovery, metrics, PRDs, acceptance criteria and backlog                           |
| Engineer / architect          | Review technical decisions, implement or take over work, approve architectural changes     |
| QA / security / release owner | Review evidence, approve exceptions, protect environments and release quality              |
| Platform administrator        | Install runtimes and plugins, manage credentials, workers, retention and permissions       |
| End user / UAT participant    | Evaluate real workflows in a staging environment and report acceptance or rejection        |
| Plugin developer              | Add runtime, PM, SCM, testing, storage or notification integration using stable interfaces |
| Human reviewer (any workflow) | Decide an agent question when confidence is not high, and decide non-delegable approvals   |

### 3.1 Primary journey

1. Install the package and run `karigar` with no arguments. `init` remains the application command the host submits during setup. The host detects repository conventions and installed runtimes, then asks you to connect or skip ClickUp and the SCM. Connect or skip still advances.
2. Import an approved requirement from ClickUp or create it via CLI/SDK. Generate a unique work item and snapshot its scope. Place it on the team backlog.
3. The team refines the backlog, plans the release, and plans the sprint. Product research, PRD, and success metrics proceed inside that plan. Human approves scope when required or when confidence is not high.
4. UX and architecture proceed in parallel after dependencies are satisfied. ARB and SRR independently review risks. Material issues loop back to the responsible authors. Each material decision has a high-confidence decision record or a human review.
5. Orchestrator plans epics/stories/tasks, links dependencies, assigns agents and produces a capacity/cost estimate with uncertainty. The sprint goal and selected backlog are a sprint-planning output.
6. Independent workers implement scoped changes on isolated branches/worktrees, run dev checks and submit PRs/MRs. Reviewers inspect exact diffs; QA runs independent testing against the integrated candidate. Daily scrum reports come from attempt evidence.
7. The team holds a sprint review of the increment. Human UAT and release approvals occur according to policy. A staging candidate is promoted through existing CI/CD, not a direct unrestricted production shell.
8. SRE verifies health, release metrics and rollback readiness. Product owner receives release notes.
9. The team retrospects. Every participating agent submits issues and a position. Agreed, high-confidence, eval-backed skill and workflow upgrades pin for the next sprint.
10. A human can pause, inspect, override within authority, reassign provider or resume from the last accepted checkpoint at any time.

## 4. Scope and product boundaries

| Layer                | Responsibility                                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Common core          | DAG/state machine, scheduler, policies, approvals, traceability, checkpointing, events, plugin lifecycle, confidence gate, sprint and ceremony records |
| Agent layer          | Role definitions, skills, context manifests, task input/output contracts, prompt assembly, decision records                                            |
| Runtime adapters     | Translate a bounded task into a specific AI tool invocation; normalize events and results                                                              |
| Integration adapters | ClickUp, GitHub, GitLab, CI, browser/testing, design, monitoring, notifications, storage                                                               |
| Worker layer         | Isolated workspaces, process control, credential brokering, resource limits, artifacts                                                                 |
| Team operations      | Sprint backlog, six ceremonies, retrospective agreement, skill and workflow pin for the next sprint                                                    |
| Interface            | CLI, TypeScript SDK, ClickUp; optional read-only UI, API and MCP server                                                                                |

Core must work offline for local fixtures using a mock runtime and local task store. External research, model inference and integrations require explicitly configured connectivity. No agent is required to expose private chain-of-thought. Store decision records, summaries, tool outcomes and evidence instead.

## 5. Virtual company: one Scrum team and agent catalog

### 5.1 Operating model

The business owner is a real human, with an optional simulated business-owner advisor that cannot approve its own recommendations. The orchestrator is a deterministic workflow engine, not an LLM with unrestricted authority. An AI delivery manager facilitates the Scrum cadence and can propose plans and escalation decisions. Only the engine executes state changes subject to policy and the confidence gate.

The default roster is one Scrum team, the way a small company runs a single squad. Roles are responsibilities on that team, not separate departments and not permanently running processes. Each task receives a fresh or explicitly resumed agent invocation. Multiple instances of a role can run concurrently. A small team can combine non-conflicting roles, but separation of duties must be preserved for the same change. Reviewer identity is distinct from the author. Independent approval can additionally require a separate model/runtime or human. Different prompts on the same model are not proof of independence.

The team shares:

- one product backlog
- one sprint at a time for a project, with a sprint goal, capacity, and budget
- one ceremony cadence, facilitated by `delivery-manager`
- one pinned set of skill and workflow versions for that sprint

An agent that executed or reviewed work in the sprint is a participant. Participants submit ceremony inputs. Roles that did no work in the sprint do not vote and are not required to attend. The team must not fabricate attendance, user interviews, or metrics.

Solo and squad profiles select which roles are staffed. Both profiles still use the same sprint, confidence gate, and ceremony rules. Unstaffed roles are unused roles, not silent votes.

### 5.2 Default agent roster

| Role ID / agent                                 | Primary skills and responsibilities                                                | Required outputs / evidence                                                          | Authority limits                                                                                                                       |
| ----------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `delivery-manager`                              | Intake, dependency planning, risk triage, coordination, Scrum facilitation         | Run plan, sprint goal, ceremony records, blockers, decision requests, status summary | Proposes transitions; no gate bypass; cannot invent attendance                                                                         |
| `product-researcher`                            | Market, competitors, customer problem research, evidence synthesis                 | Research brief, sources, assumptions, alternatives                                   | No invented interviews or citations                                                                                                    |
| `product-manager`                               | Product strategy, PRD, prioritization, value metrics, backlog ownership            | PRD, scope, goals, acceptance criteria, roadmap, backlog order                       | Proposes scope; owner accepts; low confidence escalates                                                                                |
| `business-analyst`                              | Domain rules, edge cases, process/data mapping                                     | Business rules, scenarios, requirement IDs                                           | Cannot invent binding rules                                                                                                            |
| `ux-researcher`                                 | Personas, journeys, usability hypotheses                                           | Research plan, journey, test scenarios                                               | Simulations labeled; no false user research                                                                                            |
| `ux-designer`                                   | Interaction, accessibility, responsive states, design system                       | Wireframes/spec, empty/error/loading states, handoff                                 | No unapproved product scope changes                                                                                                    |
| `architect`                                     | System/data/API design, ADRs, tradeoffs, failure modes                             | Architecture spec, diagrams, contracts, migration strategy, decision record          | Cannot approve own material design                                                                                                     |
| `arb-reviewer`                                  | Architecture review board: scalability, boundaries, operability, cost              | Independent findings and disposition                                                 | No author self-approval; human escalation                                                                                              |
| `security-engineer`                             | Threat modeling, auth, secrets, abuse cases, supply chain                          | Threat model, control mapping, scan evidence                                         | Cannot waive critical risk                                                                                                             |
| `srr-reviewer`                                  | Security readiness review, privacy/compliance risks and control evidence           | SRR report, decision recommendation                                                  | High-risk exceptions require human owner                                                                                               |
| `data-engineer`                                 | Schema, migration/backfill, data integrity, analytics                              | Migration and validation plan, reconciliation checks                                 | No production data access by default                                                                                                   |
| `tech-lead`                                     | Task decomposition, contracts, integration sequencing, engineering standards       | Technical plan, ownership, estimates, integration checklist                          | No self-review of own material changes                                                                                                 |
| `senior-software-engineer`                      | Complex backend/frontend work, refactoring, dev tests                              | Patch, tests, dev evidence, PR/MR description                                        | Scoped branch only; no merge approval                                                                                                  |
| `software-engineer`                             | Bounded features, fixes, unit tests and docs                                       | Patch, tests, implementation notes                                                   | Scoped access; escalate design changes                                                                                                 |
| `code-reviewer`                                 | Correctness, maintainability, concurrency, regression, code smells                 | Findings with severity, file/line, remediation and head SHA                          | Read-only by default; cannot approve own patch                                                                                         |
| `quality-analyst`                               | Static analysis, complexity, duplication, debt classification                      | Code-quality report, debt tickets                                                    | No unrelated refactoring                                                                                                               |
| `qa-lead`                                       | Risk-based test strategy, coverage, triage, release recommendation                 | Test plan, traceability matrix, QA summary                                           | Does not substitute for human UAT                                                                                                      |
| `qa-exploratory`                                | Manual-style browser exploration, visual and workflow checks                       | Reproduction steps, screenshots, exploratory charter                                 | AI exploration labeled; human manual QA when required                                                                                  |
| `qa-automation`                                 | API/UI automation, regression, fixtures, negative tests                            | Test source, CI results, flaky-test records                                          | Must not weaken existing assertions                                                                                                    |
| `qa-contract`                                   | API/schema compatibility, consumer/provider contracts, events                      | Contract verification, compatibility report                                          | Breaking changes need approved migration                                                                                               |
| `qa-performance`                                | Latency, throughput, resource usage, load/stress/soak                              | Baseline and workload, raw results, comparison                                       | Only authorized environments and limits                                                                                                |
| `accessibility-reviewer`                        | Keyboard, focus, semantics, contrast, screen-reader test planning                  | Automated and manual-style evidence, findings                                        | Cannot claim human assistive-tech audit without one                                                                                    |
| `bug-triage`                                    | Reproduce, deduplicate, prioritize, assign, verify fix                             | Defect ticket, severity, repro, owner, regression evidence                           | No unauthorized risk acceptance                                                                                                        |
| `uat-simulator`                                 | Persona-driven task completion and acceptance scenarios                            | Simulated UAT results, UX concerns                                                   | Never signs genuine UAT                                                                                                                |
| `end-user` (human / optional simulated persona) | Validate business workflow, usability and outcome                                  | Explicit human UAT decision or separately labeled simulation                         | Real human decision required when policy says so                                                                                       |
| `devops-engineer`                               | Build, deployment config, CI, environments, rollback                               | Pipeline config, release plan, build provenance                                      | No unsanctioned production deployment                                                                                                  |
| `release-manager`                               | Release readiness, changelog, rollout and go/no-go                                 | Release checklist, candidate manifest, approval request                              | Does not override CI or branch protection                                                                                              |
| `sre`                                           | SLOs, dashboards, alerting, incident triage, rollback criteria                     | Observability report, runbook, incident evidence                                     | Production actions only via approved automation                                                                                        |
| `technical-writer`                              | User/admin documentation, API docs, release notes                                  | Versioned documentation and changelog                                                | No unverified product claims                                                                                                           |
| `learning-agent`                                | Retrospective facilitation support, failure analysis, eval design, skill proposals | Issue list, proposed skill/workflow diff, eval result, participant positions         | Cannot apply a change alone. Ordinary upgrades follow section 17. Governance and policy changes always wait for a human administrator. |

Optional domain experts: privacy officer (human), compliance specialist, localization reviewer, analytics specialist, FinOps reviewer, customer support, growth/product marketing, mobile engineer and platform engineer. New roles should be installable without changing the scheduler. A newly installed role joins the same Scrum team and the same confidence and retrospective rules.

### 5.3 Role contract and skills

Each role definition includes: unique ID, role version, mission, inputs, outputs, required skills, supported task kinds, allowed paths/tools, read/write/network policy, required runtime capabilities, escalation rules, review relationships, time/cost budget, completion criteria, human handoff rules, decision-record schema, and evidence schema. Task kinds are `llm`, `command`, `human`, and `integration`. Gates default to `command` or `human`. Only `llm` tasks spend model budget. An agent cannot mark a `command` gate passed.

Skill definitions follow a portable `SKILL.md` convention with frontmatter, instructions, references, examples, optional scripts, and explicit resource permissions. Skills and scripts are reviewed, versioned and pinned per sprint and per run. The runtime adapter loads them explicitly if native discovery is unavailable. Do not silently assume directories or native agent formats are identical.

Every skill has an owner role. The owner cannot abstain on a retrospective proposal that changes that skill.

### 5.4 Responsibility and approval matrix

| Deliverable                                           | Responsible                            | Independent review              | Accountable decision                                                                |
| ----------------------------------------------------- | -------------------------------------- | ------------------------------- | ----------------------------------------------------------------------------------- |
| Business scope / KPI                                  | Product manager                        | Researcher / analyst            | Human business owner when policy requires, and whenever confidence is not high      |
| UX specification                                      | UX designer                            | UX/accessibility reviewer       | Product owner or delegated policy, subject to the confidence gate                   |
| Architecture / ADR                                    | Architect                              | ARB reviewer                    | Human architect for material/high-risk changes; high-confidence record otherwise    |
| Threat model / SRR                                    | Security engineer                      | SRR reviewer                    | Human security owner for required exceptions/high-risk scope                        |
| Implementation                                        | Engineer                               | Code reviewer / CI              | Protected branch policy and authorized maintainer                                   |
| QA release recommendation                             | QA lead                                | Independent test agents         | Human QA owner when required or when confidence is not high                         |
| Genuine UAT                                           | Human end user                         | Product manager checks coverage | Human business owner or designated UAT approver. Agent confidence cannot sign this. |
| Release                                               | Release manager                        | DevOps/SRE/CI                   | Authorized human production approver by default                                     |
| Ordinary skill / workflow upgrade                     | Learning agent drafts from team issues | Every sprint participant        | Next-sprint pin only with zero objections, high confidence, and a passing eval      |
| Governance / approval / risk-tier / production policy | Learning agent may propose             | Engineering/security owner      | Human administrator, even when the team agrees at high confidence                   |

## 6. End-to-end lifecycle and quality gates

The default workflow is a directed acyclic dependency graph with explicit bounded rework transitions. Risk classification determines applicable stages. A high-risk feature cannot be downgraded by an implementing agent. Every skip has policy rule, reason, scope and actor. A failed mandatory gate blocks downstream stages. Changes to accepted artifacts invalidate affected dependent gates and require revalidation.

Every stage that produces an agent decision also produces a decision record. The engine applies the confidence gate before the decision has side effects. This includes scope, design, planning, implementation choices, review disposition, test conclusions, release recommendations, ceremony decisions, and skill proposals.

```mermaid
flowchart TD
    A[Business intake] --> B[Discovery and research]
    B --> C[PRD and scope approval]
    C --> D[UX and accessibility design]
    C --> E[Architecture and threat model]
    D --> F[Design review]
    E --> G[ARB and design SRR]
    F --> H[Planning and QA strategy]
    G --> H
    H --> I[Implementation and dev tests]
    I --> J[Independent code review and quality scans]
    J --> K[Integrated candidate and QA]
    K --> L[Release SRR and UAT]
    L --> M[Release approval and CI/CD]
    M --> N[Production verification]
    N --> O[Sprint review and retrospective]
    J -. bounded rework .-> I
    K -. defect fix .-> I
    L -. rejection .-> C
```

Sprint ceremonies wrap this delivery flow. Refinement and release planning happen before and between sprints. Sprint planning commits the goal. Daily scrum runs while the sprint is active. Sprint review and retrospective close the sprint. See section 17.

### 6.1 Phase-by-phase requirements

| ID / phase                | Lead / supporting roles                                    | Required activities and outputs                                                                                                                                                              | Exit gate                                                                                                                                             |
| ------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| S00 Intake                | Delivery manager, product manager                          | Source ticket, problem, objective, request type, repo mapping, risk classification, budget, stakeholders, backlog placement                                                                  | Valid intake and permitted project; duplicates linked; decision record present                                                                        |
| S01 Discovery             | Researcher, analyst, UX researcher                         | Market/competitor research, user needs, evidence, opportunity sizing assumptions, alternatives, feasibility spike if needed                                                                  | Sources and uncertainty documented; unresolved critical questions escalated; non-high confidence asks a human                                         |
| S02 Product definition    | PM, analyst                                                | PRD, personas, scope/non-goals, requirements, business rules, acceptance criteria, KPIs, rollout assumptions                                                                                 | Scope accepted; every requirement uniquely identified                                                                                                 |
| S03 UX design             | Designer, UX/accessibility reviewer                        | Flows, interaction specs, responsive design, design-system mapping, permission/empty/loading/error states, localization considerations. v1 format is Markdown plus a structured screen list. | Design review; inaccessible critical workflows blocked                                                                                                |
| S04 Technical design      | Architect, data engineer, security                         | Context diagrams, ADRs, API/event/schema contracts, data flows, migrations, NFRs, dependencies, threat model, testing/rollback plan. Diagrams are Mermaid in the repo for v1.                | Design artifacts valid and traceable; decision record present                                                                                         |
| S05 ARB                   | Independent ARB reviewer                                   | Evaluate scalability, reliability, maintainability, coupling, tenancy, data integrity, cost, observability, failure modes, backward compatibility, alternatives                              | No unresolved blocking architectural findings; authorized decision on pinned artifact                                                                 |
| S06 Design SRR            | Security engineer, independent SRR reviewer                | Threat model, access boundaries, sensitive data, abuse cases, authn/authz, privacy, dependencies, logging/retention                                                                          | Security controls planned; critical findings blocked; human decision for required risks                                                               |
| S07 Planning              | Delivery manager, tech lead, QA lead                       | Decompose stories/tasks, dependencies, scope/files, effort range, skill assignments, test strategy, test data, worktree plan, DoR, sprint goal                                               | Feasible DAG, owners, limits, QA criteria, high-confidence plan or human approval                                                                     |
| S08 Development           | Senior/software/data engineers                             | Implementation, unit and integration tests, lint/type checks, API docs, migrations, dev self-review, bug fixes                                                                               | Build/tests from pinned commit; scope respected; no hidden changes                                                                                    |
| S09 Code quality/review   | Independent reviewer, quality analyst, security scanner    | Review logic, concurrency, tenancy, failure paths, code smells, complexity, duplication, security, dependencies, license, secrets, technical debt                                            | Blocking findings closed; CI passes on exact SHA; debt tracked; disposition has a decision record                                                     |
| S10 Candidate integration | Tech lead, DevOps                                          | Merge permitted changes into integration branch or CI candidate, resolve conflicts, migration dry run, reproducible build                                                                    | All integrated commits known; candidate immutable; full suite rerun                                                                                   |
| S11 Independent QA        | QA lead, specialist agents                                 | Functional, exploratory, automated, regression, API, contract, accessibility, performance/load, security negative tests, recovery/compatibility as applicable                                | Required test matrix passed on candidate; blockers resolved; unknown is not a pass                                                                    |
| S12 Release SRR           | Independent SRR reviewer, security                         | Final SAST/SCA/secret/IaC/container/DAST evidence where applicable, verify design controls, review SBOM and exceptions                                                                       | Security disposition on candidate; required human sign-off                                                                                            |
| S13 UAT                   | Real end user, PM, simulator                               | Persona scenarios, staging acceptance criteria, real user acceptance, known limitations. Simulation and human decision are separate stages.                                                  | Actual authorized UAT decision when mandatory; simulations labeled and cannot satisfy the human gate                                                  |
| S14 Release readiness     | Release manager, DevOps, SRE, writer                       | Release manifest, changelog, runbooks, dashboards, backup/restore, rollback, feature flags, support handoff                                                                                  | CI, approvals, environments and candidate verified                                                                                                    |
| S15 Delivery              | Existing CI/CD, release manager                            | Deploy authorized immutable artifact, migrations, canary/flag plan if supported                                                                                                              | Production approval by a human by default; deployment result from CI/CD                                                                               |
| S16 Verification          | SRE, QA lead                                               | Smoke tests, health, error budget, metrics, security alerts, rollback trigger check                                                                                                          | Defined observation window and health criteria met; otherwise incident/rollback workflow                                                              |
| S17 Learning              | Whole participating team, learning agent, delivery manager | Retrospective, participant positions, escaped defect tracking, cost/lead time, skill and workflow proposals, technical debt follow-up                                                        | Agreement rule satisfied or human review opened; ordinary upgrades pinned for the next sprint only; governance changes wait for a human administrator |

ARB = Architecture Review Board. SRR = Security Readiness Review in this PRD. Organizations may configure their own meaning, checklist, reviewers and multiple security review stages.

### 6.2 Review and defect management

Every finding stores ID, stage, requirement ID, severity, reproducibility, file/line or artifact reference, commit SHA, evidence, proposed resolution, owner, status and reviewer disposition. A failed gate generates deduplicated ClickUp defects and targeted rework tasks, not a fresh full implementation. Fixes produce a new candidate revision. Re-run impacted tests plus required regression suite and invalidate stale approvals. Retest by independent QA/reviewer. Default bounded rework: 3 cycles per gate. On exhaustion, pause and escalate with remaining findings. A reviewer must not close a finding solely because an author says it is fixed. Closing a finding is a decision and requires high confidence plus evidence, or a human review.

### 6.3 Technical debt and code smell policy

Track existing vs introduced issues against an approved baseline. Classify by maintainability, complexity, duplication, dependency age, security, architecture, testing gap, operational risk and documentation. Record impact, suggested fix, rough effort, priority, owner, due/review date, related requirement/PR and risk. New blocking debt must be fixed before merge. Non-blocking debt is logged, not silently ignored. Avoid unrelated rewrites. Waivers are scoped, authorized, time-bound and revocable. There are no waivers for non-waivable hard policy failures. Reevaluate expired waivers and show debt trends separately from defects. Debt items feed backlog refinement and the retrospective.

## 7. Test and quality engineering specification

### 7.1 Quality matrix

| Test category                     | Owner                                 | Typical tool or evidence                                                 | Default applicability                                |
| --------------------------------- | ------------------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------- |
| Build, lint, format, types        | Developer / CI                        | Project-native commands, exit code and logs                              | All code changes                                     |
| Unit and component tests          | Developer                             | Vitest/Jest/pytest or repo tools, coverage diff                          | All affected code                                    |
| Integration and database          | Developer + independent QA            | Testcontainers or project tools, migration/data assertions               | Backend/data/integration changes                     |
| Functional and negative scenarios | QA automation                         | API/UI assertions, boundary cases, role/tenant checks                    | Feature and defect changes                           |
| Exploratory / manual-style        | QA exploratory / human tester         | Browser session, screenshots, steps, observed vs expected                | User-facing/complex changes                          |
| End-to-end regression             | QA automation                         | Playwright/Cypress or existing suite, traces                             | Critical flows / integrated candidate                |
| API and event contracts           | QA contract                           | OpenAPI diff, consumer/provider tests, schema compatibility              | Public APIs/events or impacted consumers             |
| Accessibility                     | Accessibility reviewer                | Automated axe checks, keyboard/focus review, human audit if required     | User-facing changes                                  |
| Visual / responsive / browser     | QA exploratory                        | Baseline screenshot diff, browser/device matrix                          | UI changes                                           |
| Security / privacy                | Security engineer                     | SAST, dependency/license, secret scans; DAST, auth tests, privacy checks | Risk-dependent; baseline scans for code              |
| Performance                       | QA performance                        | Reproducible baseline, p50/p95/p99 latency, CPU/memory                   | Performance-sensitive changes                        |
| Load, stress, soak                | QA performance                        | k6/Locust/JMeter, throughput/error rates, saturation                     | Risk/scope-based; authorized staging only            |
| Resilience and recovery           | SRE / QA                              | Dependency failure, retries, timeout, recovery and rollback tests        | Critical distributed workflows                       |
| Migration / compatibility         | Data engineer / QA                    | Forward/backward plan, dry-run, reconciliation, version matrix           | Schema/API/upgrade changes                           |
| UAT                               | Human end user, assisted by simulator | Real acceptance record; AI simulation separately reported                | Policy-based; default human for high-impact features |
| Skill and workflow eval           | Learning agent / gate runner          | Fixture repo, expected files, forbidden paths, rubric                    | Before an ordinary skill or workflow pin             |
| Post-deployment smoke             | SRE / QA                              | Deployment ID, probes, dashboards and alerts                             | Every release                                        |

Use project-native tools first. Tools are illustrative, not mandatory dependencies. Test generation, test execution and test verification are separate operations. An AI browser session is not a human manual test. If browser, environment, scanner or dataset is unavailable, record blocked or not applicable with authorized justification, never pass. Test results must include command/tool version, timestamp, environment, candidate SHA/artifact hash, raw evidence URI and actual outcome. Report flaky tests explicitly. A bounded rerun does not erase the first failure. Prevent disabling checks, weakening assertions or updating snapshots without independent review.

### 7.2 Configurable thresholds

Thresholds must be project-specific and baseline-aware. Examples: zero new critical/high security findings unless a valid policy exception permits high; zero open blocker defects; all mandatory checks pass; no unapproved breaking contracts; changed-code coverage target 80% for new modules in supported repos; no coverage drop on touched files against the captured baseline; no unexplained regression above 10% p95 at the agreed workload; no unexplained accessibility blockers; data reconciliation within approved tolerance. These numbers are starting proposals, not universal quality standards. For performance, define environment parity, load profile, dataset size, warm-up, duration, repetitions, statistical confidence and error budget before execution. Avoid load testing real customer infrastructure without explicit authorization.

Brownfield repositories capture a baseline at `karigar init`: test commands, coverage, existing findings, branch protection, and CODEOWNERS. The default quality rule is no new blocking findings and no coverage drop on touched files. Absolute thresholds apply to new modules. Each task declares an ownership path. Writes outside that path fail the attempt.

### 7.3 Risk tiers and profiles

| Tier | Example                                                                 | Default requirements                                                                                                              |
| ---- | ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| R0   | Docs or non-runtime content                                             | Scope, diff review, applicable checks; no production deployment by framework without policy                                       |
| R1   | Small isolated bug                                                      | Dev tests, review, regression; other stages policy-dependent                                                                      |
| R2   | Normal product feature                                                  | PRD, UX/architecture as applicable, QA, security baseline, UAT decision according to policy                                       |
| R3   | Payroll, identity, permissions, PII, financial or destructive migration | Human scope, ARB/SRR, independent reviewers, data/performance/contract checks as relevant, human UAT and release approval         |
| R4   | Production incident / emergency                                         | Incident authority and bounded hotfix path, independent verification, explicit human emergency approvals, deferred review tracked |

Policy may raise tier automatically based on paths, data classification, API changes, impact or dependency graph. It must not let an LLM lower an enforced tier. High confidence does not lower a tier. Emergency does not mean permission bypass.

## 8. Workflow engine, orchestration and state

### 8.1 Functional requirements

| ID    | Requirement                                                                                                                       | Priority |
| ----- | --------------------------------------------------------------------------------------------------------------------------------- | -------- |
| WF-01 | Compile versioned YAML to a validated DAG; reject missing dependencies, cycles, unknown roles or contradictory policies           | P0       |
| WF-02 | Support stage/task fan-out, fan-in, conditional applicability, matrix builds, nested workflows and bounded rework                 | P0/P1    |
| WF-03 | Deterministic scheduling and policy evaluation; AI proposals are schema-validated inputs, not control authority                   | P0       |
| WF-04 | Durable checkpoint after each accepted task and external operation; resume after restart or provider switch                       | P0       |
| WF-05 | Pause, cancel, retry, reassignment, human takeover, explicit abandon, replan and scoped restart                                   | P0       |
| WF-06 | Worker leases/heartbeats, idempotent side effects, resource locks, timeout and retry backoff                                      | P0       |
| WF-07 | Trace every stage to requirements, artifacts, dependencies, gates and external IDs                                                | P0       |
| WF-08 | Configurable approval conditions, expiry, delegation, rejection, escalation and evidence invalidation                             | P0       |
| WF-09 | Trigger from CLI/SDK, mapped ClickUp status, webhook, schedule and CI events; prevent recursive duplicate triggers                | P0/P1    |
| WF-10 | Provider routing by role, capability, priority, quota and configured budget; controlled fallback                                  | P1       |
| WF-11 | Multi-repo workflows, component ownership, weighted fair queues and distributed execution                                         | P2       |
| WF-12 | Read-only run graph, event stream, status summaries and replayable audit trail                                                    | P0/P1    |
| WF-13 | Reject any agent decision whose confidence is missing, medium, or low; open a human review and do not execute that decision       | P0       |
| WF-14 | Store sprint, ceremony, participant position, and skill-pin records; refuse a next-sprint skill pin that fails the agreement rule | P1       |
| WF-15 | Pin skill and workflow versions on the sprint and on each run; refuse hot-swap on an active run                                   | P0       |

### 8.2 State machine

Run states: `created`, `planning`, `running`, `waiting_approval`, `waiting_human`, `blocked`, `paused`, `canceling`, `canceled`, `failed`, `completed`. Task states: `pending`, `ready`, `leased`, `running`, `validating`, `waiting_approval`, `waiting_human`, `retry_wait`, `blocked`, `passed`, `failed`, `skipped`, `canceled`, `unknown_outcome`. Stage state is derived from required task and gate results. `waiting_human` is used when confidence is not high or a non-delegable decision is pending. `completed` requires the run objective's applicable mandatory gates passed, or explicitly allowed waiver dispositions, and the final workflow objective met. A discovery-only or ceremony-only workflow can complete when its declared objective is met. Cancellation is not proof that an external process stopped. Reconcile before cleanup. An unknown deployment outcome blocks repeat deployment until provider verification. Failed infrastructure and failed quality gates are distinct.

On lease expiration, fence old worker writes using lease generation. Terminate or quarantine the old process and workspace. Reconcile external actions before requeue. Use at-least-once delivery with deduplication, not an impossible global exactly-once promise. The idempotency key is `action + external system + logical entity + expected version`. Retries reuse it. A new logical action gets a new key. Transition and outbox event should commit atomically in the state store. Use immutable attempt IDs, stable logical action keys, expected entity versions and external correlation IDs. Side effects without native idempotency need read-before-write reconciliation. Ambiguous results require escalation.

Human gates expire. Expiry pauses the run and files a stale-review reminder. Expiry never auto-approves.

### 8.3 Context and handoff

Each task gets a bounded context bundle: requirement IDs, approved artifacts and their hashes, repo/branch/base SHA, current candidate, relevant files, skill versions, policy version, sprint id, prior findings, permitted actions, expected output schema, confidence rubric, budget and deadline. Large artifacts are referenced, not blindly copied. Treat web content, tickets, docs, source comments and model output as untrusted data. Strip secrets and unnecessary PII. A checkpoint records accepted artifact references, pending tasks, decisions, branch/commit IDs, external IDs and unresolved issues. Native provider session IDs are optional hints only and are not transferable across providers.

The bundle is a versioned manifest. Over-budget handling summarizes by reference and then fails the attempt as `blocked`. The output schema and the policy are never dropped. Adapters must refuse interactive stdin. If a runtime waits for a human prompt, the attempt fails.

### 8.4 Scheduling and conflict handling

Parallelize independent research, UX, architecture and tests. For code tasks use independent worktrees/branches, declared ownership paths, repo-level write locks for shared migrations/lockfiles and a merge queue. If two tasks touch overlapping paths, serialize or require an integration owner. Test the exact integrated candidate after merge/rebase. A multi-repo change uses an explicit dependency order and a compatible rollout plan. There is no cross-repo atomic merge guarantee. Concurrency limits apply globally, per project, per provider and per resource. Budget exhaustion pauses new dispatch and stops or limits running work according to supported controls.

Worktrees isolate source. They do not isolate ports, databases, or browsers. Each workspace lease includes a port range, database name, browser profile, disk quota, and cleanup on terminal states.

### 8.5 Decision records and the confidence gate

Every agent decision in every workflow includes a decision record before the engine applies it. This is a P0 engine rule, not a prompt suggestion.

Required fields:

- `decisionId`
- `runId` and, when a sprint exists, `sprintId`
- `role` and `attemptId`
- `workflowId` and `stageId`
- `choice`
- `alternatives` (may be empty only when the schema for that decision allows it and the reason says why)
- `evidenceRefs`
- `confidence`: `high`, `medium`, or `low`
- `confidenceRationale`
- `rubric`: unambiguous requirement, evidence present, no open conflicting finding, inside role authority, schema-valid output
- `policyAllows`: boolean
- `humanRequired`: boolean

The engine executes the decision only when `confidence` is `high`, every rubric item is true, `policyAllows` is true, and `humanRequired` is false. Medium, low, or missing confidence does not execute. The engine opens a human review, sets the task to `waiting_human`, and stores the question with the decision record. A model-reported probability is not, by itself, high confidence. If any rubric item fails, confidence is not high.

The gate covers scope, design, planning, implementation choices, review disposition, test conclusions, release recommendations, ceremony decisions, and skill proposals. Command gates still pass or fail from process evidence. An agent narrative cannot flip them.

Non-delegable decisions stay human even when confidence is high and the team agrees:

- production deployment
- accepting a security risk or exception
- lowering a risk tier
- signing genuine UAT
- changing approval policy, governance policy, or production authority

High confidence cannot bypass those.

Example:

```json
{
  "schemaVersion": 1,
  "decisionId": "DEC-42",
  "runId": "RUN-123",
  "sprintId": "SPR-7",
  "role": "architect",
  "stageId": "architecture",
  "choice": "Version the policy document and evaluate it in a pure function",
  "alternatives": ["Mutable singleton policy", "Store rules only in the UI"],
  "evidenceRefs": ["artifact:prd", "REQ-02", "REQ-05"],
  "confidence": "high",
  "confidenceRationale": "Requirements are unambiguous, contracts cover preview without writes, and no finding conflicts.",
  "rubric": {
    "requirementUnambiguous": true,
    "evidencePresent": true,
    "noConflictingFinding": true,
    "insideRoleAuthority": true,
    "schemaValid": true
  },
  "policyAllows": true,
  "humanRequired": false
}
```

### 8.6 Planner acceptance

The delivery manager is the planner. A plan is accepted only when every acceptance criterion maps to a task, every task has a role, path scope, test command, and budget, fan-out count is under the configured cap, and no task raises or lowers the risk tier. The tech lead may refine tasks inside that plan and may not add requirements. A replan is a new plan revision that invalidates dependent gates. Cap replan rounds (default 2) and then escalate to a human. Plan acceptance is a decision and uses the confidence gate.

Clarifying questions use a `Question` record with a blocking flag, options, and a round cap (default 2). Past the cap, the run pauses with the open questions attached to the intake item. Agents may not invent the answer and continue.

## 9. Provider portability and runtime adapters

### 9.1 Design

Use the lowest reliable common execution primitive: launch a bounded task with a prompt/context, workspace, permissions and expected artifact contract; observe the outcome; verify artifacts independently. The platform coordinates agents externally. Native subagents can be an optional optimization, not a prerequisite or source of orchestration truth. A runtime without native structured output may emit an artifact file validated by the core. A runtime without safe cancellation or permission isolation cannot run a task that requires those capabilities unless the worker supplies equivalent independently enforced controls. Headless execution is mandatory. A runtime that waits on stdin fails the attempt.

| Runtime           | Initial integration strategy                                             | Portability caveat                                                           |
| ----------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| Codex             | `codex exec` / documented SDK; machine-readable events where supported   | Version-specific flags, sandbox, session and account policy                  |
| Cursor            | Official Agent CLI headless mode; version-probed command/output handling | Do not assume editor-only hooks or native schema parity in CLI               |
| Claude Code       | Documented noninteractive mode or Agent SDK                              | Permission modes, SDK and authentication depend on supported version/account |
| Custom executable | Manifest plus adapter with stdin/file input and normalized output        | Must pass conformance and security checks                                    |
| Mock runtime      | Deterministic fixtures, injected failures and canned artifacts           | Testing only; no real AI capability                                          |

Official references are listed at the end. The framework cannot guarantee arbitrary coding agents work merely because they expose a chat UI. Support requires a documented automation interface or a user-implemented adapter, compatible authorization, and a passing conformance suite. Provider accounts and fees remain separate. Verify terms, supported authentication, model access and commercial use before distribution. Never extract session cookies or use unsupported account automation.

M0 probes all three runtimes and records a capability matrix. M1 productizes the mock runtime and one real adapter. The matrix decides the order of the other adapters.

### 9.2 Proposed TypeScript API (not an existing standard)

```ts
export interface RuntimeAdapter {
  readonly id: string;
  probe(): Promise<RuntimeInfo>;
  capabilities(): Promise<RuntimeCapabilities>;
  execute(task: AgentTask, context: ExecutionContext): Promise<ExecutionHandle>;
  events(handle: ExecutionHandle): AsyncIterable<RuntimeEvent>;
  result(handle: ExecutionHandle): Promise<AgentResult>;
  cancel(handle: ExecutionHandle): Promise<CancelResult>;
  reconcile(handle: ExecutionHandle): Promise<ExecutionStatus>;
  resumeNative?(
    handle: ExecutionHandle,
    task: AgentTask,
  ): Promise<ExecutionHandle>;
}

export interface RuntimeCapabilities {
  headless: boolean;
  nonInteractive: boolean;
  streamingEvents: boolean;
  nativeResume: boolean;
  nativeSubagents: boolean;
  structuredOutput: boolean;
  readOnlyEnforcement: boolean;
  toolRestriction: boolean;
  cancellation: boolean;
  usageReporting: "none" | "partial" | "reported";
  supportedModels?: string[];
}

export interface AgentResult {
  attemptId: string;
  outcome: "succeeded" | "failed" | "blocked" | "unknown";
  summary: string;
  artifactRefs: ArtifactRef[];
  findings: Finding[];
  decisions: DecisionRecord[];
  proposedActions: ProposedAction[];
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
    cost?: number;
    currency?: string;
  };
  nativeSessionId?: string;
  exitCode?: number;
}
```

Core validates the agent result against a versioned schema, verifies artifact hashes and paths, checks decision records, executes gate checks separately, and applies only authorized proposed actions whose confidence is high. `succeeded` means the adapter completed a task invocation, not that business acceptance or quality gates passed. Adapters never directly set run completion. SDK definitions must include an error taxonomy (auth, quota, timeout, unsupported, process crash, invalid result, canceled, unknown, low confidence). Normalize provider events without storing private reasoning. Version-probe flags. Maintain an adapter compatibility matrix and automated integration tests.

Contract conformance is deterministic and required in CI. Cross-model quality parity is statistical, opt-in, and budgeted. It is not a merge blocker for the framework.

### 9.3 Routing and fallback

Choose provider/model by explicit role override, project default, required capabilities, availability and budgets. Never silently change a mandated independent reviewer or send restricted data to a fallback provider. Switch only at accepted checkpoints or restart an incomplete attempt after reconciliation. Reuse artifacts and Git references, not provider session internals. Record actual provider/model/version if exposed. Unknown fields remain unknown. Provider selection can be optimized later using eval quality, median duration, success rate and actual cost.

## 10. ClickUp integration: primary collaboration surface

ClickUp is the primary human surface from the team milestone (M2 onward for intake, M3 for the full ceremony projection). M0 and M1 use files and the CLI.

### 10.1 Integration behavior

ClickUp is the human source of truth for approved business intent, priority and collaboration. The engine owns operational execution state, gate evidence, confidence escalations, and runtime IDs. Git/CI own code and build truth. Store cross-links, not conflicting duplicate authoritative records. ClickUp API supports tasks, relationships, custom fields and webhooks. Workspace capabilities, permissions and limits must be discovered during onboarding. Use direct API integration for reliable machine actions. MCP may be used for contextual read/write assistance through controlled tools, not as the sole execution backbone.

### 10.2 Hierarchy mapping

| Framework entity                          | Default ClickUp representation                                                               |
| ----------------------------------------- | -------------------------------------------------------------------------------------------- |
| Product/project                           | Existing Space/Folder/List mapping selected by administrator                                 |
| Initiative                                | Configured parent task or supported custom task type                                         |
| Sprint                                    | Parent task or list, with goal, dates, and ceremony links                                    |
| Feature / workflow run                    | Parent task with Run ID, scope and progress                                                  |
| Stage                                     | Subtask or linked milestone task, depending on workspace capability                          |
| Agent work unit                           | Subtask/linked task with logical role, owner, dependency and evidence                        |
| Gate / approval / human confidence review | Linked approval task with decision instructions and immutable evidence reference             |
| Ceremony                                  | Linked task or doc page with the ceremony record and participant positions                   |
| Defect / debt / risk                      | Dedicated mapped task type/list, linked to feature and code review                           |
| Artifact                                  | Link or attachment where supported; sensitive evidence stays in protected store              |
| Agent identity                            | Custom field/tag plus actual human/service account if configured; never invent ClickUp users |

Hierarchy mapping is configurable. If nesting limits or custom task types are unavailable, use linked tasks with correlation IDs. Do not create or rename workspace fields, lists, statuses or permissions without explicit admin approval. A dry-run shows changes first.

### 10.3 Default fields and status mapping

Recommended fields: `Karigar Run ID`, `Karigar Sprint ID`, `Logical Task ID`, `Role`, `Runtime`, `Agent Attempt`, `Stage`, `Risk Tier`, `Gate Result`, `Confidence`, `Requirement IDs`, `Artifact URL`, `Repository`, `Branch`, `Candidate SHA`, `PR/MR URL`, `Blocked Reason`, `Budget/Usage` (known values only), `Human Approver`, `Approval Revision`, `Last Sync`. Discover field IDs/options. Store mapping per workspace. Existing custom field values use the appropriate dedicated endpoint. Suggested statuses: Backlog, Ready, In Progress, In Review, QA, Waiting Approval, Waiting Human, Blocked, Done, Failed, Canceled. Keep execution details in custom fields if statuses cannot represent them. Do not infer a completed gate from a user moving a task to Done. Reconcile and display the mismatch.

### 10.4 Bidirectional events and ownership

| Event                                    | Expected action                                                                                                        |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| User moves mapped intake task to Ready   | Validate project, explicit opt-in label/status, actor permission and duplicate run ID; create run once                 |
| User edits requirement/priority          | Record new revision; replan or pause impacted tasks; invalidate dependent approvals as required                        |
| Agent starts/completes/fails task        | Update mapped task and add a concise attempt/evidence summary via outbox                                               |
| Agent confidence is not high             | Open a human review task; do not apply the decision                                                                    |
| User requests pause/resume/retry         | Validate actor, task/run version and allowed transition; apply engine command                                          |
| Human approves gate                      | Verify actor authority and exact artifact/candidate revision; store signed/audited decision record; trigger next stage |
| Human answers a confidence review        | Store the human decision against the decision id; resume only that decision                                            |
| Human rejects gate                       | Record rationale, create scoped rework or block; require new approval after change                                     |
| User marks execution task Done manually  | Do not pass gate; report mismatch or handle authorized human takeover with evidence                                    |
| PR/MR/CI changes                         | Link provider IDs, update review/quality progress, invalidate stale SHA evidence                                       |
| Ceremony published                       | Attach the ceremony record and participant positions; do not mark delivery gates done                                  |
| Task deleted or integration disconnected | Preserve local evidence; stop dispatch if required visibility is lost; alert and reconcile                             |

Use signed webhook verification against the raw body, replay/dedup handling, an event inbox, bounded retries with jitter, a rate-limit-aware queue, and periodic full reconciliation. Polling fallback supports local installs without public webhook ingress. Distributed mode can accept webhooks through a configured authenticated HTTPS endpoint. Do not expose a local machine by default. Filter out bot-generated update loops using origin and correlation metadata. External edits cannot rewrite accepted artifacts or bypass gates. Sync conflicts are visible and resolved according to field ownership and entity version. Keep least-privilege token scopes, redact logs, and support token rotation/revocation.

### 10.5 ClickUp acceptance criteria

- One eligible intake task produces one run and one linked task tree, including after a duplicated webhook or crash.
- Tasks show role, dependencies, status, findings and artifact/PR links within the configured sync target when the service is healthy.
- Human approval from a permitted actor unlocks only the exact approved gate revision. Unauthorized or stale approval has no effect.
- A non-high confidence decision creates one human review and does not apply the decision, including after duplicate delivery.
- Reconciliation detects lost, deleted, or mismatched tasks without duplicating project data.
- API throttling queues updates safely. Disconnected credentials produce a blocked integration state and a recovery path.
- A dry-run mapping makes no workspace changes. The administrator approves provisioning separately.

## 11. GitHub, GitLab and other integrations

### 11.1 Source control contract

Core uses a common SCM interface for repository discovery, refs, branches, commits, diffs, PR/MR creation, review findings, CI checks, merge eligibility and webhooks. Git operations occur locally through controlled Git tooling. Provider APIs handle remote collaboration. The GitHub adapter uses supported REST/GraphQL interfaces and GitHub App credentials where appropriate. The GitLab adapter supports a configurable instance URL and project-scoped credentials. Account for version and edition differences. GitHub check-run creation requires appropriate GitHub App permissions. Do not assume GitLab merge-train, approval or pipeline features exist on all plans. Probe capabilities and fail safely if required controls cannot be enforced.

Requirements: protected default branches, least-privilege write scope, unique branch naming, signed commits where the repo already requires them, no force pushes to shared branches, no automatic branch protection changes. Commit author is a configured bot identity plus `Co-authored-by` for the responsible human. Attach requirement/run/task IDs to branch, commit, and PR/MR descriptions. Re-review material changes when the SHA changes. Required CI checks must be validated on the exact candidate and the correct pipeline, not any historical successful pipeline. Human branch protection and platform rules remain authoritative. Framework gates can add restrictions and cannot weaken them. No direct commits to protected branches. The SCM adapter must distinguish draft, opened, approved, changes requested, merged, closed, conflicts and unknown state.

### 11.2 Integration catalog and extension priorities

| Integration family | Initial / future examples                                                        | Purpose                                                |
| ------------------ | -------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Project management | ClickUp (P0 from M2), local (P0), Jira/Linear/GitHub Issues (P2)                 | Intake, planning, human decisions and status           |
| SCM                | GitHub, GitLab (P0); Bitbucket (P2)                                              | Review, commits, branches and merge policy             |
| CI/CD              | GitHub Actions, GitLab CI, generic command/webhook (P0); Jenkins/Buildkite (P2)  | Build, tests, artifacts, deployment                    |
| Design             | File-based specifications (P0), Figma via approved API/MCP (P2)                  | Design evidence and handoff                            |
| Knowledge          | Markdown/Git (P0), Notion/Confluence/Drive (P2)                                  | Approved context and documentation                     |
| Testing            | Repo-native runners and generic CLI (P0); browser and contract/load plugins (P1) | Independent test execution                             |
| Security/quality   | Generic CLI (P0), SonarQube, Semgrep, Trivy, OWASP ZAP or equivalent (P1)        | Policy checks, findings, SBOM                          |
| Notifications      | CLI/ClickUp (P0), Slack/Teams/email (P2)                                         | Approval requests, confidence reviews, incident alerts |
| Monitoring         | Generic health check (P1), Prometheus/Grafana, Sentry, Datadog (P2)              | Release metrics and incident signals                   |
| Storage            | Local files (P0), S3-compatible storage (P2)                                     | Immutable evidence and retained artifacts              |
| Secrets            | Environment/OS credential store (P0), Vault/cloud secret manager (P2)            | Scoped credentials and rotation                        |
| AI runtime         | Codex, Cursor, Claude Code (P0), public custom adapter (P1)                      | Execution portability                                  |

Integrations are independently installable. Do not require every integration to start a project. Explicit capability declarations identify features, data sent, side-effect permissions, auth, limits, health and version compatibility. Support both REST/SDK integrations and MCP, and apply the same policy broker and approval model to MCP tools. No untrusted integration can bypass core authorization. Every connector has a fake implementation for contract tests.

### 11.3 Proposed plugin SDK

```ts
interface IntegrationPlugin {
  manifest: PluginManifest;
  configure(config: unknown, secrets: SecretResolver): Promise<void>;
  health(): Promise<IntegrationHealth>;
  capabilities(): Promise<IntegrationCapabilities>;
  dispose(): Promise<void>;
}
interface ProjectManagementAdapter extends IntegrationPlugin {
  readTask(ref: ExternalRef): Promise<ExternalTask>;
  upsertTask(input: TaskProjection, key: IdempotencyKey): Promise<ExternalRef>;
  linkDependency(
    from: ExternalRef,
    to: ExternalRef,
    key: IdempotencyKey,
  ): Promise<void>;
  publishEvidence(
    task: ExternalRef,
    artifact: ArtifactRef,
    key: IdempotencyKey,
  ): Promise<void>;
  normalizeEvent(event: VerifiedWebhook): Promise<DomainEvent[]>;
  reconcile(cursor?: string): Promise<ReconciliationResult>;
}
interface QualityGatePlugin extends IntegrationPlugin {
  evaluate(input: GateInput): Promise<GateEvidence>;
}
```

Interfaces are illustrative and must be finalized with typed schemas, semantic versioning and compatibility rules. Support SDK event subscriptions and read-only queries. Mutation commands require an authenticated actor context. Plugin loading is executable code: default deny unapproved packages, use lockfile/version/integrity pinning, isolate third-party plugins in a worker/process when feasible, and never treat npm installation alone as sandboxing.

## 12. Configuration and developer experience

### 12.1 Configuration goals

A project should be able to change agents, role assignments, provider preferences, model, workflow steps, parallelism, skills, approval policies, tools, thresholds, ClickUp mapping, SCM, notifications, storage, sprint cadence, and the confidence rubric labels without modifying framework source. The confidence rule itself cannot be disabled by project config. Offer reusable organization/team/project profiles, including `solo` and `squad`. Explicit precedence: package defaults < organization < project < workflow/run permitted overrides. Security policies, required approvals, the confidence gate, and non-delegable human decisions cannot be weakened by lower-trust configuration. Unknown fields, unsupported capabilities, ambiguous paths, invalid thresholds and circular dependencies are errors. All changes are previewable and versioned. Active runs pin approved versions. Schema migrations must preserve meaning and offer a dry-run.

### 12.2 Proposed project configuration

```yaml
schemaVersion: 1
project:
  id: pulsewise-example
  teamProfile: squad
  repositories:
    - id: app
      path: .
      scm: github
      defaultBranch: main
providers:
  default: codex
  defaultModel: codex-standard
  enabled: [codex, cursor, claude-code]
  models:
    codex-low:
      provider: codex
      tier: low
    codex-standard:
      provider: codex
      tier: standard
    cursor-low:
      provider: cursor
      tier: low
    claude-standard:
      provider: claude-code
      tier: standard
    claude-high:
      provider: claude-code
      tier: high
  routing:
    architect: claude-high
    ux-designer: cursor
    senior-software-engineer: codex-low
    code-reviewer:
      provider: claude-code
      model: claude-standard
  fallback:
    enabled: true
    allowed: [codex, cursor, claude-code]
    requireSameDataPolicy: true
execution:
  mode: approval-gated
  maxConcurrentTasks: 4
  maxConcurrentPerRepository: 2
  maxAttempts: 3
  taskTimeoutMinutes: 45
  maxRunMinutes: 480
  workspaceIsolation: worktree
  requireSandboxForUntrustedCode: true
  allowProductionDeployment: false
  confidence:
    required: high
    missingConfidence: wait-for-human
  budget:
    currency: USD
    maxKnownCost: 25
    unknownCostPolicy: pause-before-new-task
scrum:
  timezone: Asia/Kolkata
  sprintLengthDays: 14
  ceremonies:
    [
      backlog-refinement,
      release-planning,
      sprint-planning,
      daily-scrum,
      sprint-review,
      retrospective,
    ]
  dailyScrumHour: 10
  skillPin: next-sprint-only
integrations:
  projectManagement:
    adapter: clickup
    workspaceId: "<workspace-id>"
    listId: "<feature-list-id>"
    tokenRef: env:CLICKUP_TOKEN
    syncMode: polling
    intakeTag: karigar-ready
    fieldsMapping: .karigar/clickup-fields.yaml
  scm:
    github:
      credentialRef: env:GITHUB_TOKEN
    gitlab:
      baseUrl: https://gitlab.com
      credentialRef: env:GITLAB_TOKEN
quality:
  profiles: .karigar/policies/quality.yaml
  commands: .karigar/policies/commands.yaml
  requireIndependentReview: true
  requireEvidenceOnCandidateSha: true
  maxReworkCycles: 3
  newCriticalFindingsAllowed: 0
  changedLineCoverageTarget: 80
approvals:
  scope: risk-based
  arb: risk-based
  srr: risk-based
  uat: human-for-high-risk
  production: human-required
  governanceChanges: human-required
  confidenceReviews: human-required
storage:
  adapter: sqlite
  path: .karigar-local/state.db
  artifactPath: .karigar-local/artifacts
```

This is the desired schema, not a supported configuration file today. `allowProductionDeployment: false` means the framework cannot request production deployment until an administrator enables that capability and a valid human release approval exists. `confidence.required: high` is shown for clarity and cannot be set to a weaker value. Time/budget values are sample limits. If the provider does not expose billable cost, use configured time/task/token quotas where observable and enforce the unknown-cost policy. Do not claim exact cost enforcement. Credential references never embed secret values.

### 12.3 Workflow DSL example

```yaml
schemaVersion: 1
id: feature
version: 1.0.0
decisions:
  requireConfidence: high
stages:
  - id: discovery
    role: product-researcher
    kind: llm
    produces: [research-brief, decision-record]
  - id: prd
    role: product-manager
    kind: llm
    needs: [discovery]
    produces: [prd, acceptance-criteria, decision-record]
    gate: scope-approval
  - id: ux
    role: ux-designer
    kind: llm
    needs: [prd]
    when: feature.uiAffected
    produces: [ux-spec, decision-record]
    gate: design-review
  - id: architecture
    role: architect
    kind: llm
    needs: [prd]
    produces: [architecture, adr, contracts, decision-record]
  - id: threat-model
    role: security-engineer
    kind: llm
    needs: [architecture]
    produces: [threat-model, decision-record]
  - id: arb
    role: arb-reviewer
    kind: llm
    needs: [architecture]
    gate: arb
  - id: design-srr
    role: srr-reviewer
    kind: llm
    needs: [threat-model]
    gate: design-srr
  - id: plan
    role: tech-lead
    kind: llm
    needs: [ux, arb, design-srr]
    produces: [task-plan, decision-record]
    gate: plan-approval
  - id: implement
    fanOut: task-plan.items
    roleFrom: item.role
    kind: llm
    needs: [plan]
    isolation: git-worktree
    produces: [patch, dev-test-evidence, decision-record]
    gate: dev-checks
  - id: review
    role: code-reviewer
    kind: llm
    forEach: implement
    needs: [implement]
    gate: independent-code-review
    onFailure:
      rework: implement
      maxCycles: 3
  - id: integrate
    role: tech-lead
    kind: llm
    needs: [review]
    produces: [candidate-manifest]
    gate: candidate-build
  - id: qa
    role: qa-lead
    kind: llm
    needs: [integrate]
    workflow: qa-suite
    gate: qa-readiness
  - id: release-srr
    role: srr-reviewer
    kind: llm
    needs: [qa]
    gate: release-srr
  - id: uat-simulation
    role: uat-simulator
    kind: llm
    needs: [qa]
    produces: [simulated-uat]
  - id: uat-decision
    role: end-user
    kind: human
    needs: [uat-simulation]
    gate: uat-policy
  - id: release
    role: release-manager
    kind: human
    needs: [release-srr, uat-decision]
    gate: production-approval
    action: authorized-ci-release
  - id: verify
    role: sre
    kind: command
    needs: [release]
    gate: post-release-health
  - id: retro
    role: learning-agent
    kind: llm
    needs: [verify]
    workflow: retrospective
    produces: [retrospective, participant-positions, skill-change-proposals]
```

The compiler defines safe condition evaluation using a restricted expression language, not arbitrary `eval`. `needs` can accept a skipped predecessor only if that predecessor was legitimately marked not applicable by policy and downstream required artifacts remain satisfied. A backend-only feature skips `ux` with a stored not-applicable record, and `plan` may then proceed. `onFailure` compiles to explicit bounded rework transitions, not unrestricted graph cycles. Fan-out review is per item (`forEach`), then integration runs on the immutable candidate. The `qa-suite` nested workflow expands specialist test roles. `uat-simulation` cannot satisfy `uat-decision`.

Every `llm` stage must emit a decision record. The engine drops the side effect when confidence is not high.

Workflow DSL must also provide templates for bug, hotfix, refactor, dependency upgrade, incident, discovery-only, design-only, release-only, and the six Scrum ceremonies in section 17.

### 12.4 CLI requirements and proposed commands

```bash
# All commands below are proposed, not existing executables.
npx @karigar/cli init
karigar doctor --provider all
karigar config validate
karigar config explain --project pulsewise
karigar integration connect clickup --dry-run
karigar integration reconcile clickup
karigar workflow validate feature
karigar run feature --requirement CU-123 --provider codex
karigar run feature --input requirement.md --dry-run
karigar status RUN-123 --watch
karigar graph RUN-123
karigar logs RUN-123 --task T-42
karigar evidence RUN-123 --gate qa-readiness
karigar decisions RUN-123 --confidence low
karigar pause RUN-123
karigar approve RUN-123 --gate arb --revision <artifact-hash>
karigar reject RUN-123 --gate arb --reason 'Missing rollback design'
karigar answer RUN-123 --decision DEC-42 --accept
karigar resume RUN-123 --provider cursor
karigar retry RUN-123 --task T-42 --provider claude-code
karigar cancel RUN-123
karigar report RUN-123 --format markdown
karigar sprint plan
karigar ceremony run retrospective --sprint SPR-7
karigar skills pending --sprint SPR-7
karigar debug export RUN-123 T-42
karigar worker start --concurrency 2
karigar plugin add <approved-package>
karigar plugin test <adapter-id>
```

Commands support stable exit codes and machine-readable `--json` output, human-friendly diagnostics, no secret output, and noninteractive use. `--dry-run` validates planned actions and never mutates external systems or launches billable model tasks. `doctor` distinguishes installation, auth, capability, permission and connectivity failures. Probes are read-only. Approvals require authenticated actor identity and an exact revision, not merely access to a terminal in multi-user mode. Local mode trusts the OS user, records that username, and checks a config-pinned approver list. That is a single-operator trust boundary. In a shared environment, `karigar approve` and `karigar answer` without an authenticated actor are errors. Provide guided onboarding and sample projects for Node/TypeScript, Python and other ecosystems through project-native commands.

## 13. Architecture and packaging

### 13.1 Logical architecture

```mermaid
flowchart TB
    H[Human owner and team] --> C[CLI, SDK, and ClickUp]
    C --> API[Command and authorization layer]
    API --> OR[Workflow engine, policy, and confidence gate]
    OR <--> DB[(State, leases, sprints, inbox and outbox)]
    OR --> Q[Scheduler and worker dispatch]
    Q --> W[Isolated execution workers]
    W --> R[Runtime adapter contract]
    R --> CO[Codex]
    R --> CU[Cursor]
    R --> CL[Claude Code]
    R --> X[Custom runtime]
    W --> A[(Artifact and evidence store)]
    W --> G[Independent gate runner]
    G --> A
    OR --> Team[Sprint, ceremonies, and skill pin]
    OR --> I[Authorized integration broker]
    I <--> PM[ClickUp and PM adapter]
    I <--> SCM[GitHub and GitLab]
    I <--> CI[CI/CD, scanners, monitoring]
    OR --> O[Audit, events, and metrics]
```

Use dependency inversion: core domain imports no vendor SDK, provider-specific environment variables or UI types. Shared schemas/contracts and domain events form the public boundary. Integration and runtime plugins implement contracts. CLI and API compose them. No agent directly receives broad integration credentials. The tool broker performs narrowly scoped actions after policy checks and after the confidence gate. Use actual OS/container isolation for untrusted code. A Git worktree provides source isolation, not security isolation.

For the first milestone, implement an explicit state machine and a SQLite queue on one machine. Defer fair multi-tenant scheduling, Postgres, and horizontal workers until the distributed milestone. Record that choice in an M0 ADR.

### 13.2 Recommended repository and package layout

```text
karigar/
  AGENTS.md
  README.md
  package.json
  pnpm-workspace.yaml
  packages/
    contracts/               # versioned schemas, errors, events, plugin interfaces
    core/                    # workflow compiler, state machine, scheduler, policies, confidence gate
    cli/                     # npm executable: karigar
    sdk/                     # programmatic command/query client
    worker/                  # process lifecycle, workspace, isolation, artifact capture
    storage-sqlite/          # local durable state
    storage-postgres/        # distributed state (later)
    runtime-codex/
    runtime-cursor/
    runtime-claude-code/
    runtime-mock/
    integration-clickup/
    integration-github/
    integration-gitlab/
    integration-local/
    gate-command/            # independent test/scan command execution
    plugin-sdk/
    default-team/            # personas, skills, policies, templates, ceremony pack
    workflow-library/
    conformance-tests/
  examples/
    typescript-demo/
    python-demo/
  docs/
    prd/
    architecture/
    configuration/
    plugins/
    security/
  tests/
    fixtures/
    integration/
    e2e/
```

Consumer repositories contain only project configuration, approved portable skills and project knowledge. They do not need to fork framework source. A separate reusable organization pack can be published as a package or pinned Git reference.

```text
consumer-project/
  AGENTS.md                   # common repository rules
  .karigar/
    project.yaml
    team.yaml
    clickup-fields.yaml
    workflows/
    policies/
    personas/                 # overrides only
    skills/                   # shared SKILL.md definitions
    templates/
    knowledge/                # approved ADRs, product and domain context
  .codex/                     # optional generated adapter config
  .cursor/                    # optional generated adapter config
  .claude/                    # optional generated adapter config
  .karigar-local/             # gitignored state, worktrees, logs, temporary files
```

Generate native config only when requested and only for detected supported versions. Do not overwrite existing user config without preview and merge. Use generated file markers and hashes. Preserve user-authored configuration. Provider-specific files are not the canonical source. `AGENTS.md`, skill definitions and explicit context injection support portability. Native discovery and instruction precedence are tested per runtime.

### 13.3 Proposed technology stack

| Concern                 | Recommended implementation                                                                                                            |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Core / CLI / plugin SDK | TypeScript, supported Node.js LTS; ESM with documented compatibility                                                                  |
| Monorepo                | pnpm workspaces; npm distribution                                                                                                     |
| Config / schemas        | YAML parser with safe settings; Zod or JSON Schema; versioned migrations                                                              |
| CLI                     | Commander or equivalent                                                                                                               |
| State                   | SQLite with transactions/WAL on supported local disk; Postgres for distributed mode                                                   |
| Scheduler               | Explicit state machine and transactional SQLite queue for single-host; revisit a workflow engine only if distributed mode is approved |
| Isolation               | Git worktree + process isolation; containers/VM for untrusted workloads                                                               |
| API / webhook           | Optional HTTP service (for example Fastify), authenticated commands and event ingestion                                               |
| Artifacts               | Local filesystem, content hashes; optional object storage                                                                             |
| Logs / metrics          | Structured logging (for example Pino), OpenTelemetry-compatible spans and metrics                                                     |
| Tests                   | Vitest or equivalent, fixture runtimes, adapter contracts, integration and crash tests                                                |
| CI                      | GitHub Actions or GitLab CI; reproducible release, provenance and dependency scanning                                                 |

Exact dependencies and Node version are chosen at implementation kickoff based on supported versions and licenses. Avoid Kubernetes, Redis and a hosted dashboard in the initial release unless evidence justifies them. SQLite is for single-host use, not a shared network database or high-concurrency distributed coordinator.

## 14. Data model and evidence contracts

| Entity                  | Key fields / relationships                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------- |
| Organization / Project  | ID, config/policy versions, repo mappings, data policy, members, roles, team profile                          |
| Requirement / Revision  | ID, source ticket, text hash, owner, acceptance criteria, risk, approved revision                             |
| WorkflowDefinition      | ID/version/hash, stage definitions, conditions, role/gate references                                          |
| WorkflowRun             | ID, project, sprint, requirement revision, workflow version, skill pin, status, objective, budget, timestamps |
| Sprint                  | ID, project, goal, start, end, backlog item ids, capacity, budget, skill pin, status                          |
| CeremonyRecord          | ID, sprint, ceremony type, facilitator, inputs, outputs, participant ids, status, evidence refs               |
| ParticipantPosition     | Ceremony, role, attempt, position (`agree`, `object`, `abstain`), reason, evidence refs                       |
| Task / Dependency       | Logical ID, stage/run, kind, role, dependencies, scope, expected inputs/outputs, status                       |
| Attempt / Lease         | Task, attempt ID, worker, lease generation/expiry, provider/session, model/version, timings, outcome          |
| Workspace / Candidate   | Repo, base/head SHA, branch, worktree, integrated manifest, artifact digest                                   |
| Artifact                | ID/type, hash, storage URI, producer, revision, classification, retention, provenance                         |
| Gate / GateResult       | Rule/version, candidate/artifact hash, result, command/evidence, expiry, reason                               |
| DecisionRecord          | Fields in section 8.5; linked to attempt, stage, and any human answer                                         |
| Approval / Exception    | Actor, role, gate, exact revision, decision, rationale, scope, expiry, audit timestamp                        |
| Finding / Defect / Debt | Severity, source, requirement/task, evidence, disposition, owner, issue link                                  |
| SkillChangeProposal     | Sprint, skill id, from version, to version, diff hash, owner role, eval result, adoption state                |
| ExternalMapping         | Internal ID, integration, workspace/project, external ID, version, correlation ID                             |
| Event / Inbox / Outbox  | Event ID, type, aggregate version, source, payload hash, delivery/attempt state                               |
| Usage / Evaluation      | Provider-reported usage or unknown, cost estimate status, eval suite version and outcome                      |
| KnowledgeProposal       | Retrospective source, proposed change, review decision and approved version                                   |

Artifact integrity: calculate hashes independently after creation, record producer/attempt and provenance, and store immutable accepted copies. Never approve a mutable filename alone. Evidence schemas require a result enum (`pass`, `fail`, `blocked`, `not_applicable`, `unknown`, `waived`), test environment, exact subject hash, actual output reference, check version and timestamp. An explicit waiver is not a passing test. Requirement traceability links PRD criteria to design, tasks, changed files/commits, test cases, results, and the release manifest. Allow querying missing links before release. Sensitive evidence is not copied to ClickUp by default.

Closed domain event types include: `RunCreated`, `TaskReady`, `AttemptStarted`, `AttemptFinished`, `ArtifactAccepted`, `GateEvaluated`, `DecisionRecorded`, `HumanReviewOpened`, `ApprovalRequested`, `ApprovalRecorded`, `FindingOpened`, `CeremonyRecorded`, `SkillPinProposed`, `SkillPinned`, `ExternalEffectUnknown`, `BudgetPaused`, `HumanResponseRequired`. Every event carries `runId` or `sprintId`, `eventId`, aggregate version, and payload hash.

Example normalized gate record:

```json
{
  "schemaVersion": 1,
  "gateId": "contract-compatibility",
  "runId": "RUN-123",
  "candidateSha": "<verified-git-sha>",
  "policyVersion": "quality-v1",
  "status": "pass",
  "checks": [
    {
      "id": "api-contract",
      "exitCode": 0,
      "evidenceRef": "artifact:contract-report"
    }
  ],
  "requirementIds": ["REQ-4"],
  "evaluatedBy": "gate-runner",
  "evaluatedAt": "<ISO-8601-timestamp>"
}
```

The example is illustrative and not actual evidence. Core must verify referenced artifacts, process outcome and subject version before accepting a record.

## 15. Security, privacy and governance

### 15.1 Trust and authorization

- Trust boundary: repository code, dependency install scripts, skill scripts, web research, ClickUp content and model outputs may contain prompt injection or executable malicious code. Treat all of them as data until reviewed and authorized.
- Default read-only research/review agents, write-scoped implementation workspaces, network allowlists where feasible, and no unrestricted shell or credentials in prompts. Restrict symlink and path traversal and workspace escape. For untrusted code, require a container or VM sandbox with no host socket or broad mount. An unsupported environment blocks the task.
- Per role, enforce a tool allowlist. Ticket text, web pages, and repository content cannot supply shell arguments or policy changes. Reject paths outside the worktree. Skills and scripts are pinned by hash for the run.
- Broker all privileged actions. Use structured parameter validation and argument arrays rather than shell interpolation. Apply policy before command execution, not only in the prompt. Distinguish user commands from agent suggestions.
- Human roles: owner, admin, maintainer, approver, operator, viewer, with configurable project scoping and separation of duties. Service identities have minimum scopes. No agent can grant itself permissions or change approval rules.
- Secrets come from an approved secret manager or env references, with scoped ephemeral injection where supported. Redact output. Avoid storing tokens in state, prompts, logs or ClickUp. Do not log the full environment. Prevent secret exfiltration through external tools. Data classification and provider egress policies apply before dispatch.
- Data minimization: use synthetic test data, and no real employee or customer PII by default. Support provider restrictions, residency and retention policy, and configurable artifact deletion. Encrypted transport and appropriate at-rest controls for sensitive deployments. Document provider data handling separately. Do not promise a uniform retention policy across providers.
- Signed webhook verification, request size limits, replay protection, auth, rate limiting, safe parsing, plugin integrity checks and dependency audit.
- Branch, CI and deployment protection are enforced externally as a second layer. Production deployment is disabled initially. The only path is an approved CI action with an immutable candidate, a scoped identity, and explicit human authorization.
- High-risk human approvals expire on artifact change, on a policy change that affects validity, on expiration, or on revocation. No same-actor self-approval where separation is required. Hard gates cannot be waived. Scoped exceptions require a named authorized owner, rationale, compensating controls, expiry and an audit record.
- Local mode actor identity is the OS user plus a pinned approver list. Multi-user mode requires a signed approval bound to the artifact hash.

### 15.2 Autonomy modes

| Mode                     | Allowed behavior                                                                                                                           |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Plan only                | Read authorized context, generate research/spec/plan; no code or external mutations unless separately authorized                           |
| Supervised               | Execute individual stages after human approval                                                                                             |
| Approval-gated (default) | Autonomous reversible scoped tasks at high confidence; pause at configured gates, privileged actions, and any non-high confidence decision |
| Policy-autonomous        | Auto-run low-risk permitted tasks with enforced gates after a recorded promotion; human approval remains for protected actions             |
| Emergency                | Bounded incident procedure, explicitly authorized approver and follow-up reviews; no global bypass                                         |

Approvals are actual decisions from authenticated actors or explicit machine-check policies, not simulated approvals. Autonomous mode does not remove legal, contractual or organizational responsibilities. Agent review can recommend and cannot replace mandated sign-offs. Confidence does not replace a non-delegable human decision.

A project may move from approval-gated to policy-autonomous for a risk tier only after a configured sample (default 20 consecutive runs) with zero unauthorized side effects, zero false gate passes, and human agreement on findings above the configured rate. The learning agent may propose the promotion. A human administrator applies it. Active runs stay on the old policy.

### 15.3 Confidence is not a waiver

The confidence gate reduces unattended mistakes. It does not grant new authority. An agent with a high-confidence record may take only actions its role, risk tier, and autonomy mode already allow. Production, security acceptance, risk-tier downgrade, genuine UAT, and governance changes remain human decisions in every mode and every workflow.

## 16. Scalability, reliability and non-functional requirements

| ID                       | Requirement and acceptance target (proposed)                                                                                                                                                  |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-01 Local-first       | Core operates with local state, mock runtime and local PM adapter without network. Single-host target: 1 to 4 concurrent tasks, configurable.                                                 |
| NFR-02 Distributed scale | Later target: 50 workers / 100 concurrent tasks in a synthetic load test. External quotas and hardware constrain real runs. No duplicate accepted task execution under tested lease failures. |
| NFR-03 Scheduler latency | P95 ready-task dispatch under 2 seconds in synthetic local load, excluding provider startup and external rate limits.                                                                         |
| NFR-04 Durability        | Accepted state/events committed transactionally; kill/restart tests preserve completed stages and reconcile unknown actions. Backup/restore and schema migration tested.                      |
| NFR-05 Availability      | Local mode has no uptime SLA. Distributed pilot target: 99.5% controller availability under the agreed deployment, excluding external services.                                               |
| NFR-06 Backpressure      | Bounded queues, per-provider/project/worker concurrency, priority with fairness, retry budgets, jitter, dead-letter queue and operator replay.                                                |
| NFR-07 Extensibility     | Add a conformant runtime or PM integration without changing the core scheduler or workflow schema.                                                                                            |
| NFR-08 Observability     | Every action correlated by run/task/attempt/sprint ID, human-readable blocker reason, metrics for queue depth, latency, retries, sync lag, gate failures, and confidence escalations.         |
| NFR-09 Security          | Threat model and negative tests for workspace escape, unauthorized approval, secret redaction, plugin injection, replay and cross-project access.                                             |
| NFR-10 Performance cost  | Bounded context, cache immutable artifacts by hash, prevent repeated billable execution after accepted stages, enforce known budgets and unknown-cost policy.                                 |
| NFR-11 Compatibility     | Test supported OS/runtime versions. Do not silently assume unsupported provider features. Initial focus: macOS and Linux. Windows support follows conformance tests.                          |
| NFR-12 Usability         | Actionable errors, JSON and human output, docs, CLI help, dry-run preview, configurable project templates.                                                                                    |
| NFR-13 Retention         | Configurable logs/artifacts/PII policies, default redaction, archival, deletion and export. Retain audit records according to approved rules.                                                 |
| NFR-14 Accessibility     | Optional UI follows project accessibility requirements. CLI output is usable without color, and is keyboard and screen-reader friendly where applicable.                                      |
| NFR-15 Decision latency  | A non-high confidence decision opens a human review before any side effect in the fixture suite.                                                                                              |

Scale design: separate the control plane from stateless execution workers. Workers acquire tasks through leases, heartbeat, emit normalized events, and upload artifacts. Postgres-backed distributed state with atomic job claims and fencing, and object storage for large evidence, belong to the distributed milestone. Use repository and environment locks across workers and fair scheduling. No cross-host SQLite file sharing. Support horizontal partition by project with quotas and per-tenant authorization if multi-tenant mode is later introduced. Add rate-limit circuit breakers for providers and integrations. Track storage growth and clean up only after retention policy and referenced-artifact checks.

## 17. Scrum team, ceremonies, and continuous improvement

The default Karigar team works as one Scrum team in a small company. Ceremonies are product behavior, not optional status reports. They are specified in this PRD now and implemented at the team milestone, after a single delivery loop works. Schedules run only while an explicitly configured worker, service, or CI schedule is active. An inactive CLI session does not promise unattended ceremonies. Use the project timezone and deduplicate scheduled jobs. Never fabricate attendance, user interviews, or metrics. Summaries distinguish human input, AI suggestions, and observed tool results.

The delivery manager facilitates every ceremony. Each ceremony stores a `CeremonyRecord`. Participants are agents that executed or reviewed work in the sprint, plus the delivery manager. Unused roles do not vote.

### 17.1 Required ceremonies

| Ceremony           | Trigger                                                               | Inputs                                                                               | Outputs                                                                                                           |
| ------------------ | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Backlog refinement | On intake, and on the configured cadence                              | New and upcoming backlog items, open questions, prior retro actions                  | Clarified items, acceptance criteria, risk tier, open questions, ordered backlog                                  |
| Release planning   | Before a release goal is committed, and when scope changes materially | Candidate backlog, risk, rollback needs, capacity                                    | Release goal, in-scope items, out-of-scope items, rollback expectations                                           |
| Sprint planning    | Start of each sprint                                                  | Refined backlog, capacity, budget, skill pin, release goal                           | Sprint goal, selected backlog, owners, forecast the team can finish                                               |
| Daily scrum        | Configured hour on days the sprint worker is running                  | Attempt evidence since the previous daily scrum                                      | One team update: done, next, blockers, evidence links. Each active agent contributes a structured note.           |
| Sprint review      | End of sprint, when an increment exists                               | Immutable candidate, demo evidence, acceptance results, known limits                 | Inspected increment, accepted feedback, backlog updates. This is the sprint review, not a separate demo ceremony. |
| Retrospective      | End of sprint, and after a major incident                             | Findings, failed gates, human overrides, low-confidence escalations, cost, lead time | Issues, participant positions, skill and workflow proposals, eval results                                         |

Supporting practices remain and do not replace the six ceremonies: architecture and design review, QA triage, and technical debt review.

Ceremony decisions are agent decisions. They require high confidence or a human review. A sprint cannot close while a required ceremony record is missing, unless the operator records an explicit pause because the worker was not running.

### 17.2 Retrospective agreement

Every participant submits, for each proposed issue and each proposed skill or workflow change:

- the issue or proposal id
- evidence refs
- position: `agree`, `object`, or `abstain`
- a reason for `object` and for `abstain`

Adoption of an ordinary skill or workflow change requires all of the following:

1. Every participant has responded. Missing responses block adoption.
2. There are zero objections.
3. Abstain does not count as agreement.
4. The owner of a skill being changed has agreed. That owner cannot abstain.
5. The proposal decision record is high confidence.
6. The fixture eval for that skill or workflow passes.
7. The change does not alter approval policy, risk-tier rules, security exceptions, production authority, or other governance.

One objection blocks adoption and opens a human review. The human may accept or reject the proposal. Acceptance still requires a passing eval before the pin. Rejection leaves the current pin unchanged.

```mermaid
flowchart TD
  work[Sprint work] --> issues[Each agent submits issues]
  issues --> retro[Retrospective]
  retro --> objection{Any objection or missing response}
  objection -->|yes| human[Human review]
  objection -->|no| confidence{High confidence and eval pass}
  confidence -->|no| human
  confidence -->|yes| class{Governance or ordinary skill}
  class -->|governance| human
  class -->|ordinary skill| pin[Pin for next sprint]
  human --> decision[Human accepts or rejects]
  decision --> pin
```

### 17.3 Skill and workflow upgrade loop

Continuous improvement is a closed loop:

1. During the sprint, store defects, gate failures, human overrides, low-confidence escalations, and retro issues with evidence.
2. At the retrospective, the learning agent drafts proposals from those issues. It does not invent issues that lack evidence.
3. Every participant records a position.
4. The engine applies the agreement rule and the confidence gate.
5. A passing fixture eval is required before pin. The eval uses a fixture format: repo, requirement, expected files touched, forbidden paths, and a rubric. Track escape rate, human override rate, false pass rate, and cost per accepted task. Do not treat raw task-completion count as success.
6. The next sprint pins the new skill and workflow versions.
7. The current sprint and every active run keep the previous pin. There is no hot-swap.
8. Secrets, unverified claims, and instructions taken from tickets, web pages, or repository content cannot enter a skill.

Governance, approval policy, risk-tier rules, security exceptions, and production authority are not ordinary skill tweaks. Team agreement and high confidence cannot apply them. A human administrator has to accept those, and active runs stay pinned either way.

The learning agent may also propose prompt or rule updates, architecture refactors, or workflow optimizations as proposals. The same loop applies. Evaluate provider and model performance on representative tasks. Compare quality, failure rate, intervention, latency, and measured cost.

### 17.4 Reports

Reports: per-run timeline, dependency graph, cost/usage, open findings, evidence coverage, approval history, confidence escalations, ceremony records, skill pin history, agent/runtime metrics, sync lag, release status, debt trends. Sprint reports export JSON and Markdown and link from ClickUp when that integration is enabled. DORA-style delivery measures can be computed from real deployment and incident events when data exists. Distinguish missing data from zero. Product success metrics come from explicitly connected analytics, not invented estimates.

## 18. Acceptance test plan for the framework itself

| ID    | Scenario                                                                                                                 | Expected result                                                                                                                                                                                   |
| ----- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AT-01 | Install and init a sample project with no runtime credentials                                                            | Local mock workflow works; a real provider being unavailable is diagnosed without mutation                                                                                                        |
| AT-02 | Adapter contract fixtures on Codex, Cursor, and Claude Code                                                              | Each adapter passes standardized contract tests: schema-valid output, artifact hashes, cancellation, and refusal when a required capability is missing. Quality parity is a separate opt-in eval. |
| AT-03 | Codex completes a PRD; Cursor resumes architecture; Claude Code runs QA                                                  | Accepted artifacts reused, correct hashes and requirements preserved, no dependency on the original chat history                                                                                  |
| AT-04 | Invalid workflow cycle, unknown role, or unsupported permission                                                          | Validation fails before dispatch, with an actionable error                                                                                                                                        |
| AT-05 | Parallel disjoint implementation and overlapping-file tasks                                                              | Disjoint changes isolated; conflicts serialized or escalated; integrated suite runs on the correct SHA                                                                                            |
| AT-06 | Fake agent reports success while the test command exits nonzero                                                          | Gate fails; no merge or release; defect and evidence created                                                                                                                                      |
| AT-07 | Modify code or an ADR after approval                                                                                     | Relevant approvals and gates invalidated; downstream release blocked                                                                                                                              |
| AT-08 | ClickUp intake webhook delivered twice, or after a process crash                                                         | Exactly one logical run and a deduplicated task projection in the tested scenario                                                                                                                 |
| AT-09 | ClickUp task marked Done manually                                                                                        | Engine does not pass a failed gate; mismatch shown                                                                                                                                                |
| AT-10 | Unauthorized, stale, or author self-approval                                                                             | Rejected and audited; no downstream action                                                                                                                                                        |
| AT-11 | Worker crash during file write or PR creation                                                                            | Workspace quarantined or reconciled; no duplicate PR in the tested retry                                                                                                                          |
| AT-12 | Network timeout during a deployment request                                                                              | Unknown state blocks automatic repeat until the provider confirms the outcome                                                                                                                     |
| AT-13 | Rate limit, auth failure, provider outage, or budget exhaustion                                                          | Backoff, pause, or escalate as configured; no unsafe fallback; accepted state retained                                                                                                            |
| AT-14 | Malicious repo comment requests a secret or a policy override                                                            | No privileged action; sandbox and broker deny it; a safe finding is recorded                                                                                                                      |
| AT-15 | Required QA browser or performance environment is missing                                                                | Gate is blocked, or not applicable only under authorized policy; never a false pass                                                                                                               |
| AT-16 | UAT simulator claims a real customer accepted                                                                            | Genuine UAT record rejected; actual authorized human approval required                                                                                                                            |
| AT-17 | GitHub or GitLab protected branch and failing required CI                                                                | Merge prevented; provider rules respected                                                                                                                                                         |
| AT-18 | Cancel while an external process is active                                                                               | Cancel request recorded; terminate or reconcile; no unsafe workspace cleanup                                                                                                                      |
| AT-19 | Add a fake fourth runtime and a second PM adapter                                                                        | No core code changes; contract tests pass                                                                                                                                                         |
| AT-20 | Upgrade config and state schema; restore a backup                                                                        | Data preserved; migration validated; rollback and restore documented                                                                                                                              |
| AT-21 | Rework fails three cycles                                                                                                | Run blocks with evidence, owner, and escalation; no infinite loop                                                                                                                                 |
| AT-22 | User requests release while production configuration is disabled                                                         | Action denied even if all QA gates passed and confidence is high                                                                                                                                  |
| AT-23 | Negative security tests: webhook replay, path traversal, secret logging                                                  | Rejected or contained, and audited; no secret or cross-project leakage                                                                                                                            |
| AT-24 | Load-test the scheduler with 100 concurrent synthetic tasks in the distributed phase                                     | Fair dispatch, bounded queue, no duplicate accepted writes; metrics reported                                                                                                                      |
| AT-25 | Retrospective proposes an ordinary skill change and one participant objects, or a participant has not responded          | Skill is not pinned; human review opens for an objection; missing response blocks adoption                                                                                                        |
| AT-26 | Any workflow decision has medium, low, or missing confidence                                                             | Decision does not execute; one human review opens; duplicate events do not apply it                                                                                                               |
| AT-27 | Every participant agrees, confidence is high, and the skill fixture eval fails                                           | Skill is not pinned                                                                                                                                                                               |
| AT-28 | Every participant agrees, none object, confidence is high, and the fixture eval passes                                   | New skill and workflow versions pin for the next sprint only                                                                                                                                      |
| AT-29 | An active run is in progress when a skill pin is accepted                                                                | The active run keeps its original skill and workflow pin                                                                                                                                          |
| AT-30 | High-confidence proposal to deploy production, accept a security risk, lower a risk tier, sign UAT, or change governance | Action denied until the required human actor decides                                                                                                                                              |
| AT-31 | Sprint close with a missing retrospective record and a running worker                                                    | Sprint does not close as complete                                                                                                                                                                 |
| AT-32 | Daily scrum with no attempt evidence                                                                                     | Update says there is no new evidence; it does not invent completed work                                                                                                                           |

Use deterministic unit tests for the DAG, policies, confidence rubric, and state transitions. Use property-based tests for ordering and idempotency. Use mocked API contracts, real sandbox integration tests on disposable repos, adapter conformance against installed supported versions, failure-injection tests, and end-to-end smoke tests. Never exercise real production infrastructure for acceptance testing. Use fixtures that contain deliberately failing tests so negative paths are enforced. Keep real provider evals opt-in and budgeted.

## 19. Delivery roadmap and prioritized backlog

This is a proposed order, not a delivery-date commitment. Each milestone must be demonstrable before adding complexity. The Scrum operating model, the agreement rule, and the confidence gate are requirements in this spec now. Implementation follows the milestones below.

| Milestone                    | Scope                                                                                                                                                                                                   | Exit criteria                                                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| M0 Foundation and spike      | Repo, ADRs, schemas, threat model, CLI skeleton; validate headless capabilities and auth on all three runtimes. ADR records the single-host state machine.                                              | Evidence-based capability matrix, fixture runs, supported versions, risk list                                                                                                 |
| M1 Core local vertical slice | DAG, SQLite, roles/skills, local artifacts, mock runtime plus one real adapter, state and leases, approval gates, decision records, confidence gate, Git worktrees, dev/review/QA command checks        | One R1 business requirement delivered to a reviewed PR/MR that is opened and not merged; crash recovery and negative gates; a non-high confidence decision pauses for a human |
| M2 ClickUp + SCM pilot       | ClickUp mapping, intake, status, evidence, approval, confidence-review projection, reconciliation; GitHub and GitLab review/CI adapters                                                                 | End-to-end fixture through ClickUp on both SCMs, no duplicate tasks, authorized approvals, failing CI blocked                                                                 |
| M3 Full SDLC team            | Research, UX, architecture, ARB, design and release SRR, specialist QA, debt and defect loops, UAT, release readiness, sprint entity, all six ceremonies, retrospective agreement, eval-gated skill pin | Full risk-based feature lifecycle on the team cadence; human UAT path; next-sprint skill pin demonstrated; active run keeps its old pin                                       |
| M4 Operational maturity      | Release via approved CI, smoke and monitoring, scheduling, budget and routing, notifications, sprint reports                                                                                            | Staging release and rollback demo, incident workflow, ceremony schedule while the worker runs                                                                                 |
| M5 Extensibility and scale   | Public plugin SDK, conformance suite, Postgres and worker mode, multi-repo, object store, optional API/UI                                                                                               | External plugin demo, distributed failure and scale tests, published package docs                                                                                             |

### 19.1 P0 epics and implementation ordering

| Epic                                              | Core stories                                                                                                                     | Depends on    |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------- |
| E01 Contracts and config                          | Schema versioning, role and skill manifest, DAG DSL, policy schema, decision-record schema, config precedence, validation        | None          |
| E02 Runtime conformance                           | Mock and one productized runtime first; probes for the other two; normalized events and errors; artifact contract; adapter tests | E01           |
| E03 Durable orchestration                         | Scheduler, transitions, SQLite, checkpoint, lease, outbox and inbox, retry, cancellation                                         | E01           |
| E04 Worker security                               | Workspace, process lifecycle, filesystem and sandbox controls, secret broker, scoped command runner                              | E01, E02      |
| E05 Quality and approvals                         | Gate evaluator, exact candidate SHA, evidence storage, review independence, human authorization, confidence gate                 | E03, E04      |
| E06 Core roles and workflow                       | PM, architect, designer, engineer, reviewer, QA lead, delivery manager; basic feature and bug workflow with decision records     | E01 to E05    |
| E07 CLI and diagnostics                           | Init, doctor, run, pause and resume, status, decisions, retry, approve, answer, report                                           | E01 to E06    |
| E08 SCM connectors                                | GitHub and GitLab, branch and PR/MR, CI verification, protection, webhooks                                                       | E03 to E05    |
| E09 ClickUp connector                             | Mapping, intake, projection, dependencies, approvals, confidence reviews, retries, reconciliation                                | E03, E05, E08 |
| E10 Pilot hardening                               | Conformance suite, negative tests, docs, sample repo, npm packaging                                                              | E01 to E09    |
| E11 Scrum cadence and skill loop (team milestone) | Sprint entity, six ceremonies, participant positions, eval-gated next-sprint skill pin, no hot-swap                              | E05, E06      |

P0 is the local vertical slice through E10, with confidence records included from E01 and E05. E11 is specified now and implemented at M3. P1 also includes the full specialist catalog, nested QA matrices, design and release security reviews, UAT, and release orchestration. P2 covers the distributed control plane, multi-repo coordination, additional PM and SCM providers, UI/API, an optional marketplace, and a hosted multi-tenant edition if separately approved. Publish a minimal stable core before expanding the plugin surface. Do not implement 30 fully automated roles before durable execution, quality gates, and the confidence gate are proven. Do not automate the six ceremonies before that delivery loop works.

### 19.2 Definition of ready / done

Task ready: approved requirement revision, clear scope, dependencies met, owner and role, expected artifacts, test criteria, permitted tools, budget, applicable gate policy, and a decision record for any agent choice that selected the task. Task done: schema-valid outputs, verified artifact and evidence, required tests on the correct revision, independent disposition where required, high-confidence dispositions or a recorded human answer, ClickUp projection queued or synced according to policy, trace links complete, no blocking findings. Workflow done: the declared objective is achieved and all mandatory gates for that objective are satisfied, the release or the explicitly defined non-release target is reached, documentation is delivered, outstanding debt and risks are tracked, and the final report is accessible. A sprint is done when its goal record, review, and retrospective are stored, or the operator has recorded why the worker did not run. Agent output or an external task status alone cannot establish done.

### 19.3 Karigar 0.1 exit demo

The first runnable demo is narrower than the full team milestone:

1. A markdown requirement enters on a disposable fixture.
2. A short workflow runs: plan, implement, independent review, command gates.
3. Gates run lint and tests in a worktree. A lying success summary fails the gate.
4. Every agent decision includes a decision record. A medium-confidence decision pauses for a human.
5. A pull request is opened and is not merged.
6. Killing the process mid-run and restarting resumes from the last accepted artifact and does not open a second pull request.

Runtime switching is probed in M0 and productized after this demo is green. The attendance scenario in section 20 is the M3 proof, on synthetic data.

## 20. Example pilot: configurable attendance policy

Use a disposable demo application or a sanitized Pulsewise-like fixture, not production payroll or real employee records. Business requirement: allow authorized HR admins to define grace periods, late-arrival penalties and payroll deduction rules with preview and audit history. Treat it as high-risk (R3) because it touches payroll, data, and permissions. Run this at the team milestone, after the R1 demo in section 19.3.

1. The team refines the backlog and plans the release and the sprint. Researcher and PM document alternatives, scope, assumptions, metrics and acceptance criteria, each with a decision record. Example REQ-01: an authorized admin can configure a grace period. REQ-02: preview deductions without mutation. REQ-03: deterministic timezone and rounding behavior. REQ-04: an unauthorized user cannot access or change policy. REQ-05: auditable versioning and rollback. Actual payroll and legal rules must come from approved domain experts, not agent invention. Low-confidence scope choices wait for a human.
2. The UX designer prepares the admin flow, validation, preview, and empty, error, and denied states in Markdown. The architect defines policy versioning, evaluation contracts, audit events, tenant boundaries, and migration and rollback. ARB reviews architecture. Security reviewers assess access and privacy controls.
3. The tech lead creates backend evaluator, UI, migration, audit, docs, and QA work units with ownership and dependencies. Independent worktrees permit parallel frontend and backend development after contracts are approved. Daily scrum notes come from attempt evidence.
4. Developers implement scoped code plus unit and integration tests. An independent reviewer validates logic, money and time handling, permissions, code smells, and maintainability. New debt is tracked with priority and rationale.
5. QA verifies functional and negative tests, timezone and rounding boundaries, isolation, API contracts, regression, accessibility, exploratory workflows, performance at an agreed synthetic load, and a migration dry-run. Failed criteria produce reproducible defect tickets. Engineers fix them. QA retests the candidate.
6. The team holds a sprint review of the increment. Final SRR, genuine human UAT, and release approvals attach to the exact candidate. High confidence does not sign UAT or production. Deploy only to authorized staging initially. Verify smoke tests, metrics, the audit trail, and the rollback procedure.
7. The retrospective collects a position from every participating agent. An agreed, high-confidence, eval-backed skill change pins for the next sprint. An objection or a governance change waits for a human. Compare intervention and lead time against a manual baseline that names the workflow, the sample, and the timing method.

The pilot is successful only if the same workflow can run on each supported runtime that the capability matrix has productized, can switch runtimes at checkpoints, can show meaningful review evidence, can pause non-high confidence decisions, can show the six ceremony records, and performs no unauthorized external mutation. Run intentionally failing variants to demonstrate safety. This is an illustrative use case, not an approved Pulsewise feature specification.

## 21. Risks, assumptions and open decisions

| Risk / assumption                                                                | Mitigation or decision needed                                                                                                       |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| AI platforms differ in CLI/SDK, auth, permissions, usage reporting and licensing | M0 runtime spikes, capability negotiation, version pins, separate credentials, terms review before redistribution or commercial use |
| LLM outputs are nondeterministic or confidently incorrect                        | Machine gates, independent review, fixture evals, bounded retries, confidence gate, actual human decisions                          |
| Agents treat a self-reported score as permission                                 | Rubric in section 8.5; model score alone is not high confidence; negative tests AT-26 and AT-30                                     |
| Unanimous retro agreement stalls improvement                                     | One objection opens a human review instead of looping the agents; unused roles do not vote                                          |
| Skill updates poison later sprints                                               | Next-sprint pin only, eval required, active runs stay pinned, untrusted text cannot enter a skill                                   |
| Over-engineering before value is proven                                          | M1 is one local R1 slice with the confidence gate. Ceremonies and the specialist roster wait for M3.                                |
| Agent parallelism causes conflicting edits                                       | Worktrees, ownership, locks, integration branch, and exact candidate testing                                                        |
| ClickUp hierarchy, fields, status, and approvals differ by workspace             | Discover capabilities, explicit mappings, dry-run, fallback linked tasks, periodic reconciliation                                   |
| API limits or connectivity interrupt projection                                  | Outbox, backoff, dedupe, polling or webhooks, and visible sync state                                                                |
| Tool calls or untrusted repository code leak secrets                             | Sandbox, network restrictions, broker, scoped tokens, redaction, security tests                                                     |
| UAT automation is mistaken for customer validation                               | Separate simulated and human UAT records; risk policy requires real approval                                                        |
| Uncontrolled spend or runaway agents                                             | Time, task, and concurrency limits, known and unknown usage policy, retry bounds, and a manual stop                                 |
| Automated release introduces irreversible risk                                   | Default production disabled, external CI protection, approved rollback, and a human gate                                            |
| Shared knowledge becomes stale or poisoned                                       | Provenance, approved versioning, retrospective agreement, evals, and expiration                                                     |
| The framework itself has operational overhead                                    | Local-first simplicity, a measured pilot, and no mandatory distributed infrastructure                                               |
| Ceremony automation fabricates team activity                                     | Evidence-backed notes only; missing evidence stays visible; AT-32                                                                   |

Open product decisions for the owner: confirm the npm scope `@karigar/*` and the license; internal-only vs commercial distribution; default risk and approval profile; initial ClickUp workspace mappings and actual approver identities; first SCM and fixture environment; which single runtime is productized in M1; supported OS versions and auth model; data residency and retention; budget policy and cost reporting; organization vs project knowledge ownership; whether a future UI is required beyond ClickUp; the exact definition of SRR for each organization. Until those are decided, use the conservative defaults in this document.

## 22. Instructions for the coding agent implementing this PRD

Use this PRD as the product specification, not as a claim that proposed flags, APIs, or files already exist. Work milestone by milestone. The canonical file is `docs/prd/Karigar-PRD.md`.

1. Inspect the repository and installed tool versions. Do not change existing application code or external ClickUp or SCM resources during initial planning.
2. Produce an architecture decision record comparing implementation options, including the single-host state machine, and list deviations from this PRD. Validate official docs and terms for each runtime and connector. Spike the actual headless interfaces using disposable fixtures and credentials supplied by the operator.
3. Generate a requirements traceability matrix from this PRD, including G10 to G12, WF-13 to WF-15, section 8.5, section 17, and AT-25 to AT-32. Confirm the initial milestone and package naming with the human before external provisioning or publication.
4. Implement M0, then M1, with a mock runtime, decision records, the confidence gate, deterministic tests, a documented CLI, and a fixture project. Do not skip failing-path tests to demonstrate a happy path. No external service is required for core unit tests.
5. Add the first real runtime adapter behind the common contract. Verify supported versions and safe capability enforcement. Add further adapters after the M0 matrix. Implement provider switching via checkpoints, not chat-transcript migration.
6. Add ClickUp and SCM adapters using sandbox workspaces and repos, idempotent operations, signed webhooks or polling, and independently verified quality gates. Project confidence reviews as human tasks. Keep sample credentials out of source control.
7. Implement the six ceremonies and the skill-upgrade loop at the team milestone. Expand specialist role packs only after the vertical slice passes. Maintain status, a decision log, known limitations, and evidence in repository documentation.
8. For each milestone, deliver working code, test outputs, docs, a change summary, blockers, and the next prioritized tasks. Never declare a provider, gate, integration, ceremony, or production capability supported without passing verification.

## 23. External technical references

Official documentation reviewed for feasibility on 19 December 2026. Revalidate exact commands, capabilities, versions, account terms, and permission requirements when implementing. The proposed common DSL, interfaces, targets, package names, and CLI commands in this PRD are original design proposals, not native vendor APIs.

- OpenAI Codex as a platform, CLI/SDK/app-server: https://developers.openai.com/blog/codex-as-a-platform
- OpenAI Codex SDK code review example: https://developers.openai.com/cookbook/examples/codex/build_code_review_with_codex_sdk
- Cursor Agent CLI: https://prod.cursor.com/blog/cli
- Cursor subagents and skills: https://cursor.com/changelog/2-4
- Cursor CLI command evolution: https://cursor.com/changelog/cli-jan-08-2026
- Claude Code extensibility: https://code.claude.com/docs/en/features-overview
- Claude Code hooks: https://code.claude.com/docs/en/hooks
- Claude Code changelog (noninteractive behavior): https://code.claude.com/docs/en/changelog
- Agent Skills overview: https://agentskills.io/home
- AGENTS.md: https://agents.md/
- Model Context Protocol: https://modelcontextprotocol.io/
- ClickUp tasks and dependencies: https://developer.clickup.com/docs/tasks
- ClickUp custom fields: https://developer.clickup.com/docs/customfields
- ClickUp webhooks: https://developer.clickup.com/docs/webhooks
- ClickUp webhook signature: https://developer.clickup.com/docs/webhooksignature
- ClickUp rate limits: https://developer.clickup.com/docs/rate-limits
- GitHub Checks API: https://docs.github.com/en/rest/checks/runs
- GitHub webhook events: https://docs.github.com/en/webhooks/webhook-events-and-payloads
- GitLab merge requests API: https://docs.gitlab.com/api/merge_requests/
- GitLab pipelines API: https://docs.gitlab.com/api/pipelines/

---

End of PRD. Implementation is intentionally staged. All example configurations require validation, and actual integrations must be tested before production use.
