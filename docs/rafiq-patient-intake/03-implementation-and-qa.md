# Implementation Plan and QA Gates

## Observed current state (read-only inspection)
- Supabase production project is ACTIVE_HEALTHY; organization plan is Free. Available quota/storage headroom was not exposed by the checks performed, so no new persistence is approved.
- Existing tables include `rafig_discount_offers`, `rafig_discount_audit`, `rafig_discount_reviewers`, `rafig_public_discounts`, `rafiq_provider_registry`, `barcodes`, `issued_barcodes`, and `rafiq_telegram_request_sessions`.
- `rafig_discount_offers` has review/publication fields and center/service/discount fields. It does not provide a complete per-center base-price catalogue for every test/service/device.
- `rafig_public_discounts` currently has RLS disabled. Do not expose or use it for public reads until its access model is secured.
- Provider registry and request-session tables are RLS-enabled with service-role-only policies in the inspected policy list.
- Barcode tables are RLS-enabled with authenticated admin-only management policies in the inspected policy list.
- Telegram request sessions currently lack dedicated full-name, age, contact, selected-center, service-detail, quote, and manager-approval fields.
- Kapso project is on Free plan. The current overview showed 1,937 free messages remaining at inspection time; this is a snapshot and may change.
- Existing WhatsApp workflow is active and uses an institution-classifier webhook, free-reply function, decision router, customer reply, manager notification for institution messages, and handoff. It is not yet a complete patient intake state machine.
- Existing WhatsApp free-reply function is deployed and currently classifies/responds to one message at a time; it has no verified durable multi-turn patient intake.
- No Meta Agent is registered in the connected Kapso project. Therefore Meta Agent knowledge/FAQ training cannot be published against an agent ID at this time.

- The current prototype's quote calculation is tested for one exact catalogue service line. Multi-test/multi-service line-item matching, per-line discounts, and same-currency total aggregation are not yet implemented; combined requests must remain manager-review-only and must never receive a partial automated quote.
- Telegram webhook code currently disables automatic manager forwarding. Preserve this behavior.

## Required engineering work before production enablement
1. Complete schema and relationship review for provider registry, discount offers, audit, barcode tables, center directory and all service categories.
2. Design a center-owned service-price catalogue and request/approval/reconciliation records. Do not overload caregiver tables or patient care-request tables.
3. Define strict RLS: customer can access only their own request; manager-only pricing decisions and reconciliation; service-role-only internal mutations; public read limited to approved and currently published offers with safe columns only.
4. Fix the public-discount exposure issue before public use; do not query or expose the RLS-disabled view/table from public clients.
5. Implement atomic quote calculation and approval binding to request version, center, service, price, discount, currency and validity.
6. Add idempotent state transitions, audit events, rate limits, expiry, and duplicate-message protection.
7. Keep WhatsApp and Telegram adapters separate; no Telegram-to-manager forwarding.
8. Build synthetic test fixtures only. Never use real patient records or send tests to real customers.
9. Verify free-tier quota and expected write volume before any new patient-data persistence.
10. Require explicit production-change authorization before DDL, RLS/policy changes, workflow/function edits, or deployment.

## Bilingual English/French QA cases
- Start an intake in English and French for each of the four specialties; verify the first question and every subsequent question remain in the selected language.
- Recognize common laboratory panels, analytes and acronyms (CBC/FBC, CMP/BMP, LFT/RFT, HbA1c, TSH, CRP, coagulation, cultures, urine/stool tests) in English and French.
- Recognize X-ray/radiography, ultrasound/échographie, Doppler, CT/scanner, MRI/IRM, mammography/mammographie, DEXA, PET-CT/TEP-TDM and functional diagnostics without making clinical modality recommendations.
- Recognize physiotherapy/kinésithérapie, neurological, orthopedic, post-operative, pediatric, geriatric, cardiorespiratory, pelvic-floor and vestibular rehabilitation requests.
- Recognize mobility, respiratory, monitoring, hospital-bed, orthopedic and rehabilitation equipment requests in both languages.
- Verify French and English emergency phrases stop intake and produce the localized emergency redirect.
- Verify medical terminology synonyms do not become pricing aliases and cannot cause a price match unless explicitly approved in that center's catalogue.

## Synthetic QA cases
- Collect each mandatory field one by one; ensure already-provided values are not asked again.
- Lab request with multiple test names and center-specific price.
- Imaging request with modality and body area typed by user; reject file/image upload and do not interpret prescription.
- Physiotherapy request with service details; no diagnosis inference.
- Equipment request distinguishes purchase vs rental.
- Center A and Center B have different base prices and discounts; quote only from the selected center.
- Percentage and fixed discounts calculate correctly; currency mismatch blocks quote.
- Expired discount, unpublished offer, unapproved center, missing price, unknown service, or invalid range blocks customer quote.
- Manager rejects: no price or QR is sent.
- Manager requests more details: intake resumes with only missing fields.
- Manager changes discount/price: old approval becomes invalid.
- Manager approves: send only the exact approved price and the center's own active QR.
- QR belongs to a different center: block issuance.
- Duplicate webhook/update: no duplicate manager report or barcode.
- Telegram completion: wa.me link is created with encoded report; no automatic forwarding; customer must press Send.
- WhatsApp completion: manager report routes to +96170600157 from the existing RAFIQ sender; no live customer test.
- Reconciliation identifies amount or count mismatches without silently settling.

## Release gates
- All synthetic QA passes.
- Security/RLS review passes and public exposure is safe.
- Free-tier headroom is verified or persistence remains disabled.
- Manager approval and barcode ownership checks pass.
- WhatsApp and Telegram channel-isolation tests pass.
- No production route, secret, phone-number connection, or webhook URL changed.
