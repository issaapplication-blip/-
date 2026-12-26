# RAFIQ third-party security scanners

The `.github/workflows/rafiq-third-party-security.yml` workflow adds Snyk and Aikido checks to the RAFIQ production branch and pull requests targeting it. It does not deploy, modify Cloudflare, or access Supabase production data.

## Required GitHub Actions secrets

Create these in the RAFIQ repository under Settings → Secrets and variables → Actions:

- `SNYK_TOKEN`: an API token from the Snyk account.
- `AIKIDO_CLIENT_API_KEY`: a CI API key from Aikido → Integrations → Continuous Integration.

Tokens are read only by their respective CI jobs and are never printed or committed. If a token is absent, its scanner job is skipped and the preflight summary says which secret is missing. Do not paste tokens into chat, source files, workflow YAML, or issue comments.

## Scan coverage

- Snyk CLI is pinned to `1.1310.0`; it runs Snyk Code (high severity and above) and Snyk Secrets. Snyk Secrets must be enabled in the Snyk organization, and Workspaces must be enabled for repository scanning.
- Aikido CI client is pinned to `1.0.28`; it runs pull-request scans and branch/release scans with SAST, SCA/dependency, IaC, and secrets checks. The Aikido dependency scanner supports the repository's `bun.lock`.
- A token-free Bun audit job also checks `bun.lock` for high and critical advisories on the production branch, security branches, and pull requests. It uses `bun audit --audit-level=high` and does not modify the lockfile.
- Snyk Open Source dependency scanning is intentionally not invoked here: Snyk's currently documented JavaScript lockfile support does not list Bun's `bun.lock`. Do not treat Snyk Code/Secrets as a substitute for dependency scanning. Aikido provides the Bun-lock SCA coverage in this workflow.
- Existing Gitleaks and CodeQL workflows remain in place.

## Enforcement and release safety

The workflow uses read-only GitHub permissions, pinned checkout, bounded timeouts, and no production secrets. It does not change branch protection. Until the owner makes the relevant scanner checks required in GitHub branch protection, the scans are advisory for merge gating. Cloudflare Pages continues to deploy only from its configured production branch; this workflow never invokes a deployment.

## Manual setup

1. Create/activate Snyk and Aikido accounts under their current free/paid terms; do not upgrade a plan without owner approval.
2. Add the two repository secrets above.
3. Open a test pull request or run the workflow manually.
4. Review results in GitHub Actions and the corresponding vendor dashboards.
5. Only after confirming stable, low-noise results, decide whether to require the scanner checks in branch protection.
