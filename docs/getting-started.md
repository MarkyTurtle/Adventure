# Getting started

## Prerequisites

- Node.js with a built-in `node:sqlite` module (used by `packages/server` — no external SQLite
  dependency is installed).

## Install

```
npm install
```

This installs dependencies for all three workspaces (`packages/shared`, `packages/server`,
`packages/client`) from the root.

## Run everything

```
npm run dev
```

This builds `shared` once, then runs the server (`tsx watch`, auto-restarts on server source changes)
and the client (`vite`, hot module reload) concurrently:

- Server: `http://localhost:3001`
- Client: `http://localhost:5173`

Open the client URL in a browser, enter a username (3+ chars, letters/numbers/underscore) and password
(4+ chars). Accounts are created automatically on first login — there's no separate signup form.

## Important: `shared` is not watched

`npm run dev` builds `packages/shared` **once** before starting the server and client watch processes.
If you edit anything under `packages/shared/src`, rebuild it manually or your changes won't show up:

```
npm run build --workspace=packages/shared
```

(The server/client dev processes will then pick up the new `dist` output — `tsx watch` and Vite both
watch their own `node_modules` resolution, so no restart is needed for the server; the client's Vite dev
server may need a manual browser refresh.)

## Other commands

| Command | What it does |
|---|---|
| `npm run build` | Builds `shared`, `server`, then `client`, in order. |
| `npm run typecheck` | Typechecks all three packages (`tsc --noEmit`). |
| `npm run start --workspace=packages/server` | Runs the built server (`dist/index.js`) — use after `npm run build`. |
| `npm run build --workspace=packages/client` | Production client build (output in `packages/client/dist`). |

There is currently no test suite and no lint/formatter configuration in this repo.

## Environment variables

| Variable | Package | Default | Purpose |
|---|---|---|---|
| `PORT` | server | `3001` | HTTP/Socket.IO listen port. |
| `CLIENT_ORIGIN` | server | `http://localhost:5173` | Allowed CORS origin for Socket.IO. |
| `VITE_SERVER_URL` | client | `http://localhost:3001` | Server URL the client connects to. |

## Data directory

The server stores its SQLite database at `packages/server/data/adventure.sqlite`, created automatically
on first run. This directory is gitignored — delete it to reset all accounts and character progress.
