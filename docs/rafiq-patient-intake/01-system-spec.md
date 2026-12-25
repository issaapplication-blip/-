# RAFIQ Patient Intake, Center Pricing & Manager Approval

Status: the medical-service intake workflow remains a preparation specification and is not live. On 2026-12-25, the English/French/Arabic language-recognition layer was deployed to the existing WhatsApp and Telegram directory assistants. No patient intake session storage, manager-approval workflow, price catalogue, QR issuance, or patient-data persistence was deployed.

## Owner-approved scope\nThe owner explicitly approved a separate patient-service inquiry flow limited to laboratories, radiology/imaging, physiotherapy, and medical equipment. This does not authorize home-care/caregiver requests, nursing intake, diagnosis, bookings, or admissions. The live bilingual language layer is separate from this not-yet-live intake workflow.\n\n## Fixed invariants
- Production site remains https://rafiq-lebanon.pages.dev/.
- Keep all existing public routes, admin paths, partner portal routes, WhatsApp number connections, Worker secrets, and Telegram webhook configuration unchanged.
- No Render fallback.
- Never diagnose, prescribe, interpret medical findings, or claim service availability.
- Never accept or retain prescription images, medical reports, identity files, or other attachments. Ask the customer to describe the requested service in text and tell them not to send documents.
- Never disclose a final price, confirm a discount, issue a barcode/QR, or promise a booking before explicit manager approval.
- No default, sample, fabricated, or reusable QR/barcode.
- No live customer testing.

## Required patient intake
Collect one field at a time and retain only the minimum text needed for the request:
1. Full name.
2. Age.
3. Residential area.
4. Requested specialty: laboratory, radiology/imaging, physiotherapy, or medical equipment.
5. Chosen center (customer selects among approved centers and their published approved offers).
6. Service details:
   - Laboratory: exact test names and requested panels.
   - Radiology: exact imaging modality/body area stated by the customer or prescription text; do not interpret the prescription or image.
   - Physiotherapy: requested therapy/service and body area or stated reason, without diagnosis.
   - Equipment: exact device/equipment and purchase or rental intent.
7. Contact phone, only if it is not already reliably available from the channel.
8. Optional schedule/contact preference only if needed by the selected center.

Do not request age/date of birth beyond age. Do not request national ID, full medical history, or attachments.

## Center-specific catalogue
Every approved center owns its own service catalogue:
- center/provider ID and verified public name
- specialty and exact service/test/equipment
- center's own base price and currency
- approved discount type/value/label and validity period
- branches/areas and terms
- manager-approved/publication state

No global price is inferred from another center. The customer chooses a center based on its approved services and published discount. A discount label is not enough to calculate a final amount unless the center's matching service base price and currency are present and valid.

## Price calculation
- Fixed discount: final = max(0, base_price - discount_amount).
- Percentage discount: final = base_price * (1 - percentage / 100).
- Enforce currency equality, validity dates, applicable branch/service, and configured minimum/maximum.
- Round using the currency's configured minor-unit precision.
- If any input is missing, expired, ambiguous, or inconsistent, do not calculate a customer-facing final price; mark it for manager review.
- The agent may put a clearly labelled proposed calculation in the internal manager report only. Manager approval is mandatory.

## Approval and fulfillment state machine
draft_intake -> intake_complete -> manager_review -> approved | changes_requested | rejected
approved -> price_sent -> barcode_issued -> fulfilled -> reconciliation_reviewed

Rules:
- Only the manager can transition manager_review to approved/changes_requested/rejected.
- Approval binds to the exact center, service, base price, discount, currency, final price, validity, and customer request version.
- Any change to those values invalidates the prior approval and requires reapproval.
- Issue the center's own approved barcode/QR only after manager approval and verification that the center and code are active and match the selected center.
- A barcode is not a booking confirmation. RAFIQ does not book appointments or collect the customer's payment.
- Keep a manager-only audit trail for every decision, price change, barcode issuance, status change, and reconciliation.
- Reconciliation report: date range, center, service, requests, approved prices, applied discounts, issued codes, completion status, and amounts reported by the center. Flag mismatches; do not silently net or settle funds.

## Channel-specific behavior
### WhatsApp
- Collect the required text fields progressively.
- On completion, send the full internal report directly to manager WhatsApp +96170600157, using the existing RAFIQ WhatsApp sender +96181506299.
- Wait for the manager's explicit decision.
- Only after approval, send the approved price/discount and the matching center barcode/QR to the customer.
- Do not alter the existing WhatsApp connection or Worker secrets.

### Telegram
- Collect the same required text fields progressively.
- On completion, create a wa.me link to the official RAFIQ WhatsApp number +96181506299 with the report text prefilled.
- The customer must open the link and press Send themselves.
- Never forward Telegram reports automatically to the manager, and never use Telegram as a transport to the manager's WhatsApp.
- Do not claim a report was sent until the customer has sent it.

## Privacy and storage
- Preferred initial preparation: ephemeral conversation state only.
- Do not store images or files.
- Persisting patient text is blocked until free-tier usage/storage and RLS design are verified and separately approved.
- Never put patient details, secrets, tokens, API keys, or real contact records in GitHub training files or test fixtures.
