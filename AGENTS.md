# Repository Guidelines

## Project Structure & Module Organization

- `ReelStreamer.slnx` contains the .NET 10 projects. Under `src/`, `ReelStreamer.Server` hosts the ASP.NET Core API, `ReelStreamer.Core` holds shared logic, and `ReelStreamer.Desktop` contains the desktop app.
- Find bundled plugins in `src/Plugins/`, plugin contracts in `src/ReelStreamer.PluginSdk/`, and shared streamer code in `src/ReelStreamer.Streamer/`. Use `templates/plugin/` as a starting point for new plugins.
- The active React/Vite client lives in `web/src/` with static assets in `web/public/`. `web-old/` contains the previous client.

## Build, Test, and Development

Install the .NET 10 SDK, Node.js 24 with npm, and PowerShell 7.

- `pwsh ./start.ps1` starts the API on port 8100 and the frontend on port 5173. Use `-Alleen server` or `-Alleen web` to start one.
- `pwsh ./build.ps1` runs the full local checks.
- In `web/`, run `npm ci` to install dependencies, `npm run lint` to check ESLint, and `npm run build` to type-check and bundle the client.

## Coding Style & Naming

Use four-space indentation and PascalCase for C# types and public members. Follow existing Dutch domain names where they match the surrounding code. Use PascalCase for React components and apply the settings in `web/.prettierrc.json`, including two-space indentation and single quotes.

## Testing

Add tests for new behavior and regressions. Run `dotnet test -c Release` for NUnit tests in `tests/ReelStreamer.Tests/`. Name fixtures `*Tests.cs` and use `testdata/` within that project for test assets. Keep frontend Vitest tests near the code as `*.test.ts` or `*.test.tsx` and run `npm test` from `web/`. Use `dotnet test -c Release --collect "XPlat Code Coverage"` to collect .NET coverage.

## Commits & Pull Requests

Work on a branch and keep commits focused. Start commit messages with a verb, for example `Voeg test toe voor importvalidatie`. Describe behavior changes and checks in the PR and link related issues when available. Keep secrets, `test.json`, private data, and release output out of commits.

## Code Graph

Use `graphify query "<question>" --graph graphify-out/graph.json` for repository questions. For shared dependencies across projects, query `D:/Project/graphify-merged/graphify-out/graph.json` and consult `D:/Project/project-links.json` for link evidence.
