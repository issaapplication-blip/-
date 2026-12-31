---
name: github-engineering
description: "Safely inspect and maintain RAFIQ GitHub repositories, branches, commits, pull requests, and CI."
---

# GitHub Engineering

## Scope

The canonical RAFIQ application repository is `issaapplication-blip/-` (repository name is a single hyphen), targeting `ui-rafiq-global-header-and-s` for production. The separate `issaapplication-blip/rafiq-agent-skills` repository is the canonical Codex/Claude skills package.
Use the connected GitHub integration or authenticated Git tooling to inspect and maintain RAFIQ source repositories.

## Rules
- Confirm the exact owner/repository and target branch before every write.
- Default to read-only inspection. Check branch, recent commits, working tree/diff, PR status, and relevant workflows before proposing changes.
- Never assume the repository selected for a task is `rafiq-support-hub`; verify it.
- Keep RAFIQ production code separate from operational skills and documentation unless the owner explicitly chooses otherwise.
- Use a dedicated feature branch for changes. Never commit directly to `main` for implementation work.
- Do not rewrite history, force-push, delete branches, change repository visibility, or alter branch protection without explicit approval.
- Do not merge a PR or trigger a production release without explicit approval.
- Never commit secrets, `.env` files, tokens, private keys, patient data, or real customer records.
- Review generated diffs for unrelated files and accidental configuration changes.
- Preserve existing CI/security checks. Do not disable Gitleaks, CodeQL, tests, or required checks to make a change pass.

## Workflow
1. Verify repository identity and default branch.
2. Inspect relevant files and current CI state.
3. Create an isolated branch for approved edits.
4. Make scoped changes and run applicable tests.
5. Review the complete diff and scan for secrets.
6. Open a PR with a concise summary, test evidence, risks, and deployment impact.
7. Wait for owner approval before merge or release.

## Completion evidence
Report repository, branch, commit SHA, PR URL if created, changed paths, checks run, and whether anything was merged or deployed. Never claim a PR or CI check exists without retrieving it.
