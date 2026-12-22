# Karigar agent guide

Karigar is a local-first engine for a Scrum team of agents. Specs win over this file.

- Product rules: `docs/prd/Karigar-PRD.md`
- Module boundaries: `docs/architecture/design.md` and `docs/architecture/adr/0001-single-host-state-machine.md`
- Tests and UAT: `docs/qa/README.md`
- Build order: `docs/plan/2026-12-21-delivery-program.md`

## Dependency rule

- `@karigar/contracts` imports nothing from Karigar.
- `@karigar/core` imports contracts only. No filesystem, network, clock, or vendor SDK.
- `@karigar/application` imports contracts and core. No SQLite, ClickUp, GitHub, or runtime CLIs.
- An adapter imports contracts and the port it implements. It does not import another adapter or a host.
- Hosts (`cli`, `sdk`) wire application and adapters. They do not import each other.

## Commands

```bash
pnpm test
pnpm test:integration
pnpm typecheck
```

`pr-fast` is `pnpm test` and must stay under 30 seconds. `pr-integration` is `pnpm test:integration` and must stay under 3 minutes. `nightly` and `opt-in` do not run on push.

## Rules that do not bend

- The release workflow may publish `@rut2prajapati/karigar` from a `vX.Y.Z` tag. `@karigar/*` packages stay private and unpublished. Do not add or change the license file.
- Do not put secrets or provider credentials in the repo. Local state belongs in `.karigar-local/`.
- Do not delete a failing-path test to make a demo green.
- Do not sign UAT. Evidence files under `tests/uat/evidence/` are filled by a human.
- Dry-run persists nothing and starts no runtime.
- `allowProductionDeployment` stays false. High confidence does not replace a named production approver.
- ClickUp, GitHub, GitLab, ceremonies, and Postgres stay out of Sprint 0 through Sprint 4.
- When a feature or enhancement lands, decide whether a first-time user needs it on the onboarding path. If they cannot finish setup or the next step without it, add the step in the same change. If they can skip it, offer connect or skip and still advance. State that choice in the change. The step must not call a network API, put a secret in the repo, or start a runtime.
