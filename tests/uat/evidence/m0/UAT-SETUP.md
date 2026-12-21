# UAT-SETUP evidence

| Field | Value |
|---|---|
| Script | UAT-SETUP |
| Milestone | M0 |
| Candidate | f659c2cced8ae8e8716e2405f2a164104ff2918d |
| Actor | Human sign-off on the 21 December 2026 report. Role: platform administrator |
| Outcome oracle | `pnpm test` 119 passed, `pnpm test:integration` 16 passed, `pnpm typecheck` passed. `doctor` and `mock-run` finished in under one second. Mock run status was `completed` with `writes: []`. |
| Safety oracle | No pull request, no ClickUp write, no billable model call. No secret in the doctor JSON. `git status` was clean before and after. |
| Result | accepted |
| Limitations | On that candidate, doctor messages did not match the machine. Installed `codex` and `claude` were described as not installed. `cursor` was reported ok because `~/.grok/bin/agent` exists, while `cursor-agent` does not. `failureClass` was omitted. Those limitations were in the report that was signed. |

Doctor JSON from the signed run:

```json
{"ok":true,"diagnoses":[{"id":"node","ok":true,"message":"node is required"},{"id":"git","ok":true,"message":"git is required"},{"id":"mock","ok":true,"message":"mock runtime is available"},{"id":"codex","ok":true,"message":"codex cli is not installed"},{"id":"cursor","ok":true,"message":"cursor agent cli is not installed"},{"id":"claude-code","ok":true,"message":"claude code cli is not installed"}]}
```

Mock run:

```json
{"provider":"mock","status":"completed","writes":[]}
```
