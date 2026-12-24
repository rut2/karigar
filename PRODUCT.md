# Karigar

Karigar keeps a small Scrum team of agents on one repository. It runs on your machine. Your code stays in the repo. Notes stay in `.karigar-local/`, which you do not commit.

## Who it is for

A person who wants a team to carry one piece of software work, and who wants to see that team without learning command flags.

## What the board is for

After setup, a local page at `127.0.0.1` is the place you watch the team. You set a mission and a sprint goal, see who is active, queued, waiting on you, or idle, and you answer when the run is waiting.

## What is true

- One run at a time. A role looks active only when a queued line names that role and its started run is the current run.
- The page submits commands. It does not pass a gate, merge a pull request, or deploy.
- Production deployment stays off. High confidence does not replace a named approver.
- If a provider does not report spend, the page says spend was not reported. It does not invent a number.
- A wake can start the next queued requirement. It never answers a person.
- Connect or skip still advances. The board does not ask for a token.

## What this product is not

It is not a company of many products, a hire screen, or a chat with the agents. Idle roles are idle. They are not drawn as if they were working.
