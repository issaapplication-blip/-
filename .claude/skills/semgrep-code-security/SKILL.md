---
name: semgrep-code-security
description: "Run free local Semgrep Community Edition checks and review RAFIQ code for common injection, XSS, secrets, and insecure configuration patterns."
---

# Semgrep Code Security

Use Semgrep as a local static-analysis aid for RAFIQ. This skill does not authorize code changes or paid platform activation.

## Free-only boundary
- Use the open-source Semgrep CLI and locally available community rules.
- Do not sign up for, enable, or depend on a paid Semgrep AppSec Platform feature.
- Explain the limits of Community Edition: findings are useful signals, not proof of absence; advanced cross-file and cross-function dataflow coverage may be limited.
- Do not upload RAFIQ source, secrets, or patient data to an external service without explicit approval.

## Scan workflow
1. Identify languages, framework, and existing CI conventions.
2. Check whether Semgrep is already installed and inspect its version.
3. Prefer a read-only local scan against the changed files, then the full repository if practical.
4. Use only maintained, relevant rulesets; document the exact ruleset and CLI version.
5. Review each finding manually for reachability, exploitability, and false positives.
6. Do not auto-apply fixes or suppress findings without review.

## RAFIQ focus
- SQL injection and unsafe query construction.
- XSS, unsafe DOM insertion, and untrusted HTML.
- Command injection and unsafe process execution.
- SSRF, path traversal, insecure file handling, and weak validation.
- Hard-coded credentials, tokens, and private keys.
- Insecure authorization checks and client-only access restrictions.
- Unsafe logging of phone numbers, patient details, or message bodies.

## Safety
- Never print secret values in reports. Redact matching lines and provide file/line references only.
- Do not disable existing Gitleaks, CodeQL, or other required security checks.
- Do not change production configuration, secrets, database policies, or deployment settings as a response to a finding without explicit approval.

## Report
Include scanner version, command, ruleset, files scanned, findings with severity and file/line, false-positive assessment, limitations, and remediation proposals. A clean scan is not a security certification.
