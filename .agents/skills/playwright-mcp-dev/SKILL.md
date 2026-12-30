---
name: playwright-mcp-dev
description: "Guidance for contributing to and extending Microsoft's Playwright MCP tools and CLI, including implementation, registration, configuration, testing, and linting."
---

# Playwright MCP Development

Use this skill only when changing or debugging the Playwright MCP implementation or its CLI. For ordinary RAFIQ browser QA, use the existing `qa-multilingual` skill and Playwright's documented testing APIs; this skill describes contribution workflows inside Microsoft's Playwright repository.

## MCP tools

When adding a browser MCP tool:
1. Create the implementation in `packages/playwright/src/mcp/browser/tools/your-tool.ts`.
2. Register it in `packages/playwright/src/mcp/browser/tools.ts`.
3. Add the corresponding `ToolCapability` in `packages/playwright/src/mcp/config.d.ts`.
4. Add tests under `tests/mcp/mcp-<category>.spec.ts`.

## CLI commands

CLI commands are based on MCP tools. Implement the corresponding MCP tool first when needed. If adding a CLI category:
- Add the category in `packages/playwright/src/mcp/terminal/command.ts`.
- Update the documentation generator in `packages/playwright/src/mcp/terminal/helpGenerator.ts`.
- Register the command in `packages/playwright/src/mcp/terminal/commands.ts`.
- Update `packages/playwright/src/skill/SKILL.md` and relevant files under `packages/playwright/src/skill/references/`.
- Add tests under `tests/mcp/cli-<category>.spec.ts`.

## CLI and configuration options

When adding or changing configuration:
- Add the CLI option and its documentation in `packages/playwright/src/mcp/program.ts`.
- Define and document the option in `packages/playwright/src/mcp/config.d.ts`.
- Update `packages/playwright/src/mcp/config.ts`, including `FullConfig` or `CLIOptions` where needed and its `configFromEnv` mapping.

## Build, test, and lint

- Assume the repository watch process is already running; use lint to detect type errors.
- Run MCP tool tests with `npm run ctest-mcp <category>`.
- Run CLI tests with `npm run ctest-mcp cli-<category>`.
- Do not run tests with `--debug`.
- Run `npm run flint` before committing to lint the full repository.
- Run `npm run playwright-cli -- --help` to inspect current CLI commands when updating command documentation.

## RAFIQ safety boundary

This is a development reference for Microsoft's Playwright repository, not authorization to modify RAFIQ production. Do not install Playwright packages, add MCP server configuration, change dependencies, create browser sessions against authenticated production areas, or run production tests unless separately approved. Preserve RAFIQ URLs, routes, account settings, secrets, databases, and deployment configuration. Prefer free, local, non-production checks. Never use real patient data or create test records in production.

## Source

Official upstream skill: https://github.com/microsoft/playwright
Install reference: `npx skills add https://github.com/microsoft/playwright --skill playwright-mcp-dev`
