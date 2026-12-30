---
name: supabase-postgres-best-practices
description: "Apply current Supabase and PostgreSQL security, schema, RLS, indexing, and query-performance practices before database work."
---

# Supabase PostgreSQL Best Practices

Use this skill before any RAFIQ task that creates, alters, queries, indexes, or diagnoses PostgreSQL objects.

## Required preparation
- Read the current Supabase changelog and the current documentation for the exact feature before implementation.
- Prefer the official Supabase MCP documentation search when available; otherwise use official Supabase docs.
- Verify the target project and environment. Default to read-only inspection.
- Never assume a migration, extension, CLI flag, or API signature from memory.

## Security requirements
- Enable and verify RLS for every table in exposed schemas.
- Design policies around the actual roles and row ownership; `TO authenticated` alone is not authorization.
- Never use user-editable JWT metadata for authorization. Use trusted app metadata or server-validated roles.
- Treat views as privileged surfaces; on supported PostgreSQL versions use `security_invoker = true`, or restrict access through an unexposed schema/grants.
- Avoid `SECURITY DEFINER` unless strictly necessary. If needed, isolate it from exposed schemas, validate the caller, and review execute grants.
- UPDATE policies require both `USING` and `WITH CHECK`; verify SELECT policies as well.
- Never expose service-role or secret keys to browser code or public environment variables.
- Pin dependency versions and commit lockfiles.

## Query and performance workflow
1. Inspect table sizes, indexes, query plans, constraints, and workload evidence.
2. Use `EXPLAIN (ANALYZE, BUFFERS)` only when safe for the target query and environment.
3. Check index selectivity and write overhead before adding indexes.
4. Review connection pooling, transaction duration, locking, and N+1 access patterns.
5. Do not add indexes or change schema based only on generic recommendations.

## RAFIQ-specific guardrails
- Patient follow-up records are manager-only by default; verify server-side and database enforcement.
- Do not store prescriptions, prescription images, medical reports, or diagnoses under current RAFIQ constraints.
- Do not seed dummy patient, center, or transaction rows in production.
- Never change production schema, RLS, grants, functions, storage, or secrets without explicit approval for the exact operation.

## Completion report
Separate observed facts, risks, proposed SQL, changes actually applied, and test evidence. A reviewed SQL proposal is not an applied migration.
