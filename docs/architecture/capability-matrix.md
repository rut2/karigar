# Runtime capability matrix

| Field | Value |
|---|---|
| Recorded | 21 December 2026 |
| Method | Read-only `command -v` probe. No model call. |

| Runtime | Command | Probe | Shipped |
|---|---|---|---|
| Mock | in process | available | yes, CI default |
| Codex | `codex` | not selected until a contract probe passes | no |
| Cursor Agent CLI | `cursor-agent` or `agent` | not selected until a contract probe passes | no |
| Claude Code | `claude` | not selected until a contract probe passes | no |

M1 uses the mock runtime. A real runtime is wired only on the opt-in lane, and a missing install stays `blocked` with `failureClass: capability`. The first real probe that passes the runtime contract becomes the M1 candidate. The other two stay unshipped.
