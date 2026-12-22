# Runtime capability matrix

| Field | Value |
|---|---|
| Recorded | 21 December 2026 |
| Method | Read-only `command -v` probe. No model call. |

| Runtime | Command | Probe | Shipped |
|---|---|---|---|
| Mock | in process | available | yes, CI default |
| Codex | `codex` | not selected until a contract probe passes | no |
| Cursor Agent CLI | `cursor-agent` only | `karigar develop` launches one fresh headless process per llm task. Push CI does not call it. | develop, opt-in |
| Claude Code | `claude` | not selected until a contract probe passes | no |

M1 `karigar run` uses the mock runtime. `karigar develop` calls Cursor Agent. A missing install stays `failureClass: capability`, and a failed `cursor-agent status` stays `failureClass: auth`. Push CI does not call Cursor. Codex and Claude Code stay unshipped.
