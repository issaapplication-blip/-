# RAFIQ WhatsApp service-request intake — owner authorization

Date: 2026-12-26

The RAFIQ owner explicitly authorized this narrowly scoped WhatsApp service-request workflow.

## Authorized scope

- Customer inquiries for laboratories, radiology/imaging, physiotherapy, and medical equipment.
- Collect full name, age, residence area, requested service details, and whether a prescription exists plus its type.
- Do not interpret prescriptions or medical results. Do not store prescription images.
- Keep request state in the existing Cloudflare KV namespace with automatic expiry after seven days. Do not write patient-request data to Supabase.
- Send completed request reports only to the manager WhatsApp number +96170600157.
- Never disclose a price before management approval.
- Management supplies each center's base price, discount percentage, currency, full address, and authorized QR image URL. The Worker calculates the final price and returns the calculation to the manager for review only.
- The manager must explicitly approve the calculated options before any price/discount/center is disclosed to the customer. The customer then chooses one approved center and receives only that center's final price, discount, address, and QR.
- Telegram reporting and Telegram reply relay are disabled.

## Explicit exclusions

This workflow is a service-request and approved-offer handoff only. It does not book appointments, diagnose, interpret medical documents, prescribe treatment, confirm clinical availability, or replace a healthcare professional. It does not collect caregiver, nursing, home-care, family-care, or hospital-admission requests.

## Verification boundary

Offline tests must use mocks/fixtures and must not send real WhatsApp or Telegram messages. Production deployment and webhook status are separate from offline test evidence.
