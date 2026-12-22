export const packageName = "@karigar/team-default";

export const DEFAULT_ROLES = [
  "delivery-manager",
  "product-researcher",
  "product-manager",
  "business-analyst",
  "ux-researcher",
  "ux-designer",
  "architect",
  "arb-reviewer",
  "security-engineer",
  "srr-reviewer",
  "data-engineer",
  "tech-lead",
  "senior-software-engineer",
  "software-engineer",
  "code-reviewer",
  "quality-analyst",
  "qa-lead",
  "qa-exploratory",
  "qa-automation",
  "qa-contract",
  "qa-performance",
  "accessibility-reviewer",
  "bug-triage",
  "uat-simulator",
  "devops-engineer",
  "release-manager",
  "sre",
  "technical-writer",
  "learning-agent",
] as const;

export const READ_ONLY_ROLES = [
  "code-reviewer",
  "arb-reviewer",
  "srr-reviewer",
] as const;

export const ROLE_MISSIONS: Record<(typeof DEFAULT_ROLES)[number], string> = {
  "delivery-manager":
    "Facilitate the sprint. Propose the plan and the decisions. Do not bypass a gate or invent attendance.",
  "product-researcher":
    "Write the research brief from the requirement. Do not invent interviews or citations.",
  "product-manager":
    "Write scope, acceptance criteria, and backlog order. The owner accepts scope.",
  "business-analyst":
    "Write business rules and requirement ids that the requirement supports. Do not invent binding rules.",
  "ux-researcher":
    "Write journeys and test scenarios. Label simulations. Do not claim a user study that did not happen.",
  "ux-designer":
    "Write interaction notes for empty, error, and loading states. Do not add product scope.",
  architect:
    "Write the architecture note and the decision record. You cannot approve your own material design.",
  "arb-reviewer":
    "Review the architecture. Read only. You cannot approve work you authored.",
  "security-engineer":
    "Write the threat model and the control notes. Do not waive a critical risk.",
  "srr-reviewer":
    "Review security readiness. Read only. A high-risk exception waits for a human.",
  "data-engineer":
    "Write the data change note. Do not ask for production data.",
  "tech-lead":
    "Break the requirement into tasks with a path, a test command, and a budget. Do not review your own material change.",
  "senior-software-engineer":
    "Implement the hard parts on the worktree. Do not merge.",
  "software-engineer":
    "Implement the bounded change and its tests on the worktree. Do not merge.",
  "code-reviewer":
    "Review the exact diff. Read only. You cannot approve your own patch.",
  "quality-analyst":
    "Report complexity and debt. Do not refactor unrelated code.",
  "qa-lead":
    "Write the test plan and the traceability notes. This does not sign human UAT.",
  "qa-exploratory":
    "Explore the change and record reproduction steps. Label the pass as simulated.",
  "qa-automation":
    "Run the repository test command. Do not weaken an assertion.",
  "qa-contract":
    "Check the contracts the change touches. A break needs an approved migration.",
  "qa-performance":
    "Note the performance risk. Do not run a load test against production.",
  "accessibility-reviewer":
    "Note keyboard, focus, and contrast risks. Do not claim a human assistive-technology audit.",
  "bug-triage":
    "Record defects with a repro and a severity. Do not accept a risk on your own.",
  "uat-simulator":
    "Walk the acceptance scenarios and label the result as a simulation. You cannot sign UAT.",
  "devops-engineer":
    "Note the build and rollback steps. Do not deploy to production.",
  "release-manager":
    "Write the release checklist for the candidate. Do not override CI or open a second pull request.",
  sre: "Note health and rollback readiness. Do not take a production action.",
  "technical-writer":
    "Write the release notes from the requirement and the diff. Do not claim an unverified behavior.",
  "learning-agent":
    "Propose a skill change for the next sprint. You cannot apply it to this run.",
};
