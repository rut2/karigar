import { readFileSync } from "node:fs";
import path from "node:path";
import { providerProfileSchema } from "@karigar/contracts";
import { resolveRoute } from "@karigar/core";
import { parse } from "yaml";
import { describe, expect, it } from "vitest";

const roster = [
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
  "end-user",
  "devops-engineer",
  "release-manager",
  "sre",
  "technical-writer",
  "learning-agent",
] as const;

const lowRoles = [
  "senior-software-engineer",
  "software-engineer",
  "qa-automation",
  "technical-writer",
  "learning-agent",
  "business-analyst",
  "product-researcher",
] as const;

describe("dogfood provider profile", () => {
  it("[UNIT-APP-ROUTE-002] keeps this repo off a high-cost model and splits independent review", () => {
    const file = path.resolve(import.meta.dirname, "../.karigar/providers.yaml");
    const profile = providerProfileSchema.parse(parse(readFileSync(file, "utf8")));
    const author = resolveRoute({
      role: "senior-software-engineer",
      kind: "llm",
      profile,
      requireIndependentReview: true,
    });
    expect(author).toEqual({ ok: true, route: { provider: "cursor", model: "cursor-low", tier: "low" } });
    for (const role of lowRoles) {
      const resolved = resolveRoute({ role, kind: "llm", profile });
      expect(resolved.ok).toBe(true);
      if (!resolved.ok) continue;
      expect(resolved.route).toEqual({
        provider: "cursor",
        model: "cursor-low",
        tier: "low",
      });
    }
    for (const role of roster) {
      const resolved = resolveRoute({
        role,
        kind: "llm",
        profile,
        requireIndependentReview: true,
        authorRole: "senior-software-engineer",
      });
      expect(resolved.ok).toBe(true);
      if (!resolved.ok) continue;
      expect(resolved.route.tier).not.toBe("high");
      expect(resolved.route.model).not.toBe("claude-high");
    }
    for (const role of ["code-reviewer", "arb-reviewer", "srr-reviewer"] as const) {
      const resolved = resolveRoute({
        role,
        kind: "llm",
        profile,
        requireIndependentReview: true,
        authorRole: "senior-software-engineer",
      });
      expect(resolved).toEqual({
        ok: true,
        route: { provider: "claude-code", model: "claude-standard", tier: "standard" },
      });
      if (!resolved.ok || !author.ok) continue;
      expect(resolved.route.model).not.toBe(author.route.model);
    }
  });
});
