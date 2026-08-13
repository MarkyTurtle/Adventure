# Adventure

A real-time multiplayer text adventure. Players connect over WebSockets to explore a cave system, solve
skill-gated puzzles, and pick up (or steal) treasure, all narrated through a terminal-style client.

> A cave. Some friends. Whatever you make of it.

## Stack

- **Server**: Node.js, Express, Socket.IO, SQLite (`node:sqlite`)
- **Client**: Vite, vanilla TypeScript (no framework), `socket.io-client`
- **Shared**: TypeScript types and Socket.IO event contracts used by both

All three live in one npm-workspaces monorepo under `packages/`.

## Getting started

```
npm install
npm run dev
```

This starts the server on `http://localhost:3001` and the client on `http://localhost:5173`. Open the
client URL, pick a username and password — an account is created automatically on first login.

See [docs/getting-started.md](docs/getting-started.md) for environment variables, build/typecheck
commands, and common gotchas (e.g. `shared` needs a manual rebuild after edits during `npm run dev`).

## Documentation

- [docs/getting-started.md](docs/getting-started.md) — running the project, scripts, environment variables
- [docs/architecture.md](docs/architecture.md) — how the packages fit together and why
- [docs/protocol.md](docs/protocol.md) — the Socket.IO events and payloads that connect client and server
- [docs/game-content.md](docs/game-content.md) — how to add rooms, items, commands, and puzzles
- [docs/persistence.md](docs/persistence.md) — how accounts and character data are stored
- [docs/extension-notes.md](docs/extension-notes.md) — where today's design will need to change as the game grows, and the trigger for each

For instructions aimed at Claude Code specifically, see [CLAUDE.md](CLAUDE.md).

## Project status

Hobby project, in active development. Server and shared packages have a `vitest` test suite (`npm test`);
there is still no lint/formatter configuration.
