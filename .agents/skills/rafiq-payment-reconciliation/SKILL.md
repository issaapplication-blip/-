---
name: rafiq-payment-reconciliation
description: "Use when RAFIQ needs to match payment-provider reports, bank statements, approved receipts, refunds, or center remittances and investigate unmatched or duplicate transactions."
---

# RAFIQ Payment Reconciliation

## Purpose
Reconcile financial movements from independent source records. A match is an evidence-backed conclusion, not a guess based only on similar amounts.

## Inputs
Use available bank statements, payment-provider settlement exports, approved receipts, center remittance statements, refund records, and the corresponding approved transaction register. Record source file, statement period, account or provider label, currency, and completeness.

## Matching procedure
1. Preserve source rows and original identifiers; never overwrite source data.
2. Normalize dates and descriptions while retaining original values.
3. Match using provider transaction ID, bank reference, receipt number, amount, currency, and date window.
4. Use exact identifier + amount + currency as the strongest match. Amount/date similarity alone is only a candidate.
5. Detect duplicates, partial captures, split settlements, refunds, chargebacks, fees, FX conversions, and timing differences.
6. Reconcile gross receipts, fees, refunds, net payout, and bank deposit separately.
7. For center settlements, match the approved settlement statement to actual remittance evidence; a QR scan or manager approval alone is not proof of settlement.
8. Report unmatched, partially matched, duplicated, reversed, and stale items with evidence and next action.

## RAFIQ controls
- Never fabricate a match or mark a payment received based solely on a WhatsApp message, QR image, patient assertion, or center confirmation without supporting transaction evidence.
- Do not send payment requests, initiate transfers, issue refunds, or change provider/bank records.
- Do not include patient names, phone numbers, prescriptions, or clinical details in reconciliation output. Use a non-identifying transaction reference.
- Keep USD and LBP ledgers separate. FX differences require the actual applied rate, date, and source.
- Escalate any discrepancy affecting a center's payable or RAFIQ revenue to the owner/accountant.

## Output
Provide a reconciliation table with source A reference, source B reference, amount/currency, match status, variance, evidence, and action owner. Summarize opening balance, gross inflows, fees, refunds, net deposits, transfers/remittances, and closing balance where supported.

All unresolved matches remain **UNRECONCILED**. Do not silently force-balance a statement.

## Approval boundary
Reconciliation is read-only analysis. Any journal posting, balance adjustment, refund, write-off, transfer, or update to a live payment/accounting platform requires explicit owner approval and appropriate accountant review.
