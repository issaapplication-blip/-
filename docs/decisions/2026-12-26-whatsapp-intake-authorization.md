# RAFIQ WhatsApp service-request intake — owner authorization

Date: 2026-12-26

The RAFIQ owner explicitly authorized this narrowly scoped WhatsApp service-request workflow.

## Authorized scope

- Customer inquiries for laboratories, radiology/imaging, physiotherapy, and medical equipment.
- Collect full name, age, residence area, requested service details, and whether a prescription exists plus its type.
- Do not interpret prescriptions or medical results. Do not store prescription images.
- Keep request state in the existing Cloudflare KV namespace with automatic expiry after seven days. Do not write patient-request data to Supabase.
- Send completed request reports only to the manager WhatsApp number +96170600157.
- Never disclose prices before management approval.
- Management may approve up to five center options. Each approved option includes the center name, discount, final price, full address, and manager-authorized QR image URL. The customer chooses one option; the Worker sends only the selected center's details and QR.
- Telegram reporting and Telegram reply relay are disabled.

## Explicit exclusions

This workflow is a service-request and approved-offer handoff only. It does not book appointments, diagnose, interpret medical documents, prescribe treatment, confirm clinical availability, or replace a healthcare professional. It does not collect caregiver, nursing, home-care, family-care, or hospital-admission requests.

## Verification boundary

Offline tests must use mocks/fixtures and must not send real WhatsApp or Telegram messages. Production deployment and webhook status are separate from offline test evidence.
