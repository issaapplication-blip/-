# Production Data Model Findings — Read-only Review

Project inspected: the existing production Supabase project. This document records schema observations and a proposed model only. No SQL migration has been applied.

## Existing tables and constraints

### `rafig_discount_offers`
- Stores center name and contact fields as text; no provider-registry foreign key was found in the inspected columns.
- Has `service_type`, offer title/description, discount type, proposed discount value/label, approved discount label, currency, branches, regions, terms, start/end dates, reviewer fields, manager decision fields, review status, and publication status.
- Has checks for review/publication consistency and date validity.
- Does not provide a complete base price for every center-specific service/test/device, nor a stable service-line ID. It cannot alone calculate the requested final price for each exact service.

### `rafiq_provider_registry`
- Has a UUID ID, member type, status, name, area/address, phone/WhatsApp/Telegram contact fields, specialty, a text `services` field, approval identity/time, and a barcode code.
- It is the existing provider registry candidate for center identity, but its service field is not a normalized price catalogue.

### `rafig_discount_audit`
- Stores offer ID, actor ID, action, JSON details, and timestamp. It audits discount-offer changes; it does not by itself provide a patient request lifecycle or center settlement ledger.

### `rafig_public_discounts`
- Contains denormalized public discount fields such as center name, service type, offer title, discount label, currency, branches, regions, terms, and validity dates.
- RLS is currently disabled. Do not read it from public clients or expose it as a public catalogue until a separate access-control design is approved and verified.

### `barcodes` and `issued_barcodes`
- `barcodes` contains several existing member/service relationships (family, patient, caregiver, nurse, physiotherapist, public member, service order), token hash, active state, and expiry.
- `issued_barcodes` links to an intake ID and stores code/hash, member type, status, issuer and timestamps.
- These are existing membership/intake structures. Their current foreign-key relationships and business semantics must be reviewed before any reuse for a center-bound patient service coupon. Do not create or issue a code through this prototype.

### `rafiq_telegram_request_sessions`
- Has request/chat/user IDs, language, service type, area, case type, schedule, notes, status, timestamps, and test flag.
- It lacks dedicated full name, age, customer phone, selected center, service-line price snapshots, manager decision, and approval version fields.
- It has service-role-only access in the inspected policies. Do not repurpose it for patient data without a separately approved schema/privacy review.

## Proposed normalized model (design only)

1. **Center service catalogue** — one row per provider + specialty + exact service/test/device + currency, with base price, approved aliases, active/approved status, effective dates, and manager audit fields. Use a stable FK to `rafiq_provider_registry.id`; never join by free-text center name.
2. **Patient service request** — one row per request with channel, channel conversation ID, customer contact/name/age/area, selected provider, status, request version, and timestamps. Keep medical details limited to customer-entered service names; no file or image storage.
3. **Request line items** — one row per exact requested test/service/device, linked to the request and catalogue row, with immutable base-price, discount, currency, and proposed-price snapshots. Multiple tests must be priced independently and summed only when all lines are valid and currencies match.
4. **Manager decision and audit** — record manager identity, decision, request version, approved total and line items, notes, timestamp, and any superseded decision. Every price/center/service change invalidates prior approval.
5. **Barcode binding** — only after manager approval, link the exact approved request/version to an active barcode belonging to the selected center. Do not reuse membership barcodes until their existing constraints and redemption behavior are fully understood.
6. **Reconciliation** — manager-only report over request line items, center completion confirmations, issued codes, approved amounts, and discrepancies. Do not automate settlement or netting.

## Required security model
- Public users read only a safe projection of currently approved, published center service and discount data.
- Customers never read or write the internal request/approval/audit tables directly.
- Server-side service role may create/update intake state and manager reports; secrets remain server-side.
- Only a Google-authenticated active RAFIQ administrator may approve, change a quote, reject, issue a barcode, or review reconciliation.
- RLS must be enabled and tested for every new table; no public policy may expose patient contact or request details.
- Add idempotency keys and unique constraints for inbound message IDs, request versions, approval actions, and barcode issuance.

## Explicitly not done
- No DDL, indexes, constraints, RLS policies, grants, views, RPCs, or production data changes.
- No free-tier capacity claim: current Supabase storage/row headroom was not available from the read-only checks.
- No patient records, attachments, or test centers were inserted.
