---
name: rafiq-revenue-settlement
description: "Use when RAFIQ needs to calculate and review platform revenue, medical-center payable amounts, approved discounts, commissions, or periodic settlement statements from documented agreements and verified transactions."
---

# RAFIQ Revenue and Center Settlement

## Purpose
Prepare transparent calculations for RAFIQ's revenue share and amounts payable to participating centers. This skill does not set commercial terms or authorize a settlement.

## Required approved inputs
- Current signed/approved agreement and its effective dates.
- Approved center price list and discount rules for the relevant service.
- Manager-approved transaction decision.
- Evidence that the service was completed and payment was actually collected.
- Refund, cancellation, reversal, and payment-fee evidence.
- Explicit rule for whether fees, taxes, or discounts are borne by RAFIQ, the center, or another party.

If any required term is missing or conflicting, stop the calculation and flag the gap. Never infer a commission or split.

## Calculation controls
1. Identify the center, service category, service date, agreement version, currency, and non-identifying transaction reference.
2. Show list price, approved discount, patient amount due, amount collected, refunds, fees, center share, and RAFIQ share as separate lines.
3. Apply only the documented contractual formula and effective dates.
4. Keep amounts due, amounts collected, and amounts settled in separate columns.
5. Do not count uncollected invoices, unredeemed QR codes, or manager approvals as cash revenue.
6. Prevent duplicate settlement by checking transaction and remittance identifiers.
7. Keep currencies separate; show FX only with a documented rate and source.
8. Produce a period statement by center and a consolidated summary with a traceable transaction-level audit trail.

## RAFIQ-specific restrictions
- The manager alone approves prices, discounts, eligible centers, and QR issuance under the current operating model.
- The skill must not issue or validate a payment QR as proof of payment, execute transfers, pay centers, or alter a partner's commercial agreement.
- Do not expose patient data to centers in finance reports. Use aggregate service type and a random/non-identifying transaction reference.
- Do not recognize FAMILY PASS or upcoming-service revenue until the owner formally launches the service and actual payment evidence exists.
- Do not create production transactions or test settlements.

## Output
Return the agreement reference, period, currency, formula, calculation table, center payable, RAFIQ share, collected/settled status, exceptions, and approval required. Label calculations **PROPOSED — SUBJECT TO MANAGER AND ACCOUNTANT APPROVAL**.

## Common errors
- Treating discounted list price as cash collected.
- Counting a generated QR as a completed payment.
- Applying a new commission rate retroactively.
- Paying a center twice for a duplicated service record.
- Recording gross collections as platform revenue without verifying the contractual principal/agent treatment.
