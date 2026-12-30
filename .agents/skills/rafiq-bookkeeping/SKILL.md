---
name: rafiq-bookkeeping
description: "Use when RAFIQ needs to organize finance records, classify income and expenses, maintain an evidence-backed ledger, prepare management accounts, or perform a period close without changing live financial systems."
---

# RAFIQ Bookkeeping

## Purpose
Provide controlled bookkeeping support for RAFIQ's platform operations. Produce reviewable ledgers and management summaries from source documents; never invent transactions or treat a draft as posted accounting data.

## Scope
- Record platform income, operating expenses, approved refunds, fees, and liabilities from supplied evidence.
- Maintain a proposed chart of accounts with separate categories for service revenue, center settlements/payables, platform commissions, payment fees, operating expenses, refunds, and deferred/unearned amounts where applicable.
- Prepare income-and-expense summaries, cash movement summaries, and month-end close checklists.
- Keep cash-basis and accrual-basis views distinct; do not choose an accounting basis without owner/accountant confirmation.

## Required evidence
For every proposed entry capture source reference, transaction date, posting date if known, currency, gross amount, fees, net amount, counterparty, category, description, and confidence. Preserve the original amount and currency. Flag missing invoices, receipts, approvals, or unclear counterparties.

## RAFIQ-specific controls
- Keep patient identity, phone number, prescriptions, diagnoses, and clinical details out of accounting records. Use aggregate service category and non-identifying transaction references only.
- Do not create fictitious patient transactions, test centers, or sample entries in production.
- Distinguish amounts collected for a medical center from RAFIQ's own earned revenue. Do not classify the full patient payment as RAFIQ revenue unless the documented contract and accountant-approved policy support that treatment.
- Do not recognize FAMILY PASS income, subscriptions, or future-service revenue before an approved launch and evidence of an actual transaction.
- Never infer prices, discounts, commissions, taxes, exchange rates, or partner terms.

## Procedure
1. Identify the reporting period, entity, currency, accounting basis, and source set. Ask only for missing facts that affect treatment.
2. Inventory source records and identify duplicates, gaps, reversals, and unverified items.
3. Draft classifications and entries with a source link/reference and confidence note.
4. Reconcile opening balance + movements = closing balance where statements support it.
5. Produce separate totals by currency; do not combine currencies without a dated, documented exchange rate and disclosed conversion method.
6. List unresolved items and proposed adjustments separately from verified records.
7. Obtain owner/accountant approval before any posting, payment, write-off, refund, tax treatment, or change to an accounting system.

## Output
Return: period and basis; source inventory; proposed ledger; income/expense summary; cash summary; exceptions; assumptions; approvals required. Mark all unapproved entries **DRAFT — NOT POSTED**.

## Tax and statutory boundary
RAFIQ operates in Lebanon, but this skill does not encode current Lebanese tax, VAT, payroll, social-security, or statutory filing rules. Do not apply another country's rules or provide a filing position. Refer jurisdiction-specific treatment to a qualified Lebanese accountant and current official sources.

## Common errors to prevent
- Counting center collections as RAFIQ revenue without contractual support.
- Netting payment fees against revenue without showing gross and fees separately.
- Mixing USD and LBP or using an undocumented exchange rate.
- Treating a manager approval as proof that cash was received.
- Posting from chat text without an invoice, receipt, settlement report, or bank evidence.
