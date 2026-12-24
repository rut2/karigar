import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";
import {
  matchedRole,
  roleState,
  shipSentence,
  spendSentence,
  waitSentence,
  wakeSentence,
} from "./copy.ts";

const page = readFileSync(
  path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "../public/index.html",
  ),
  "utf8",
);

it("keeps the board sentences free of a gate control", () => {
  expect(waitSentence("waiting_human")).toBe("Tell me your answer.");
  expect(waitSentence("waiting_approval")).toBe("A gate is waiting.");
  expect(waitSentence("running")).toBe("");
  expect(spendSentence()).toBe("Spend was not reported.");
  expect(
    spendSentence({ maxKnownCost: 10, lastReportedCost: 8, currency: "USD" }),
  ).toContain("80%");
  expect(
    spendSentence({ maxKnownCost: 10, lastReportedCost: 4, currency: "USD" }),
  ).toBe("Last reported cost: 4 USD");
  expect(
    spendSentence({ maxKnownCost: 10, lastReportedCost: 11, currency: "USD" }),
  ).toBe("Last reported cost: 11 USD");
  expect(shipSentence()).toBe("Production was not deployed.");
  expect(wakeSentence("started")).toContain("started");
  expect(wakeSentence("active")).toContain("active");
  expect(wakeSentence("waiting")).toContain("waiting");
  expect(wakeSentence("same-window")).toContain("window");
  expect(wakeSentence("idle")).toContain("nothing");
  expect(wakeSentence(undefined)).toContain("No wake");
  expect(page).toContain('id="column-backlog"');
  expect(page).toContain('id="column-doing"');
  expect(page).toContain('id="column-waiting"');
  expect(page).toContain('id="column-done"');
  expect(page).toContain(
    "Connect ClickUp to fill this backlog, or queue a line below.",
  );
  expect(page).toContain(waitSentence("waiting_human"));
  expect(page).toContain(waitSentence("waiting_approval"));
  expect(page).toContain(spendSentence());
  expect(page).toContain(shipSentence());
  expect(page).not.toContain("Pass the gate");
  expect(page).not.toContain("confidence");
  expect(page).toContain("No role assigned.");
  expect(page).toContain("Active");
  expect(page).toContain("Waiting on you");
  expect(page).toContain("Queued");
  expect(page).toContain("Idle");
});

it("marks one role from the real run and leaves the others idle", () => {
  const backlog = [
    { roleId: "software-engineer", startedRunId: "run-1" },
    { roleId: "qa-lead" },
    { roleId: "architect", startedRunId: "run-9" },
  ];
  expect(
    roleState({ id: "run-1", status: "running" }, backlog, "software-engineer"),
  ).toBe("Active");
  expect(
    roleState(
      { id: "run-1", status: "waiting_human" },
      backlog,
      "software-engineer",
    ),
  ).toBe("Waiting on you");
  expect(
    roleState(
      { id: "run-1", status: "waiting_approval" },
      backlog,
      "software-engineer",
    ),
  ).toBe("Waiting on you");
  expect(
    roleState({ id: "run-1", status: "running" }, backlog, "qa-lead"),
  ).toBe("Queued");
  expect(
    roleState({ id: "run-1", status: "running" }, backlog, "architect"),
  ).toBe("Idle");
  expect(
    roleState({ id: "run-1", status: "paused" }, backlog, "software-engineer"),
  ).toBe("Idle");
  expect(roleState(null, backlog, "qa-lead")).toBe("Queued");
  expect(
    roleState({ id: "run-2", status: "running" }, [], "software-engineer"),
  ).toBe("Idle");
  expect(matchedRole({ id: "run-2", status: "running" }, [])).toBeUndefined();
  expect(matchedRole({ id: "run-1", status: "running" }, backlog)).toBe(
    "software-engineer",
  );
  expect(matchedRole(null, backlog)).toBeUndefined();
});
