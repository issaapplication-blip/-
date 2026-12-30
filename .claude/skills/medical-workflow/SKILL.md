---
name: medical-workflow
description: "Specify and validate RAFIQ patient service-request workflows across laboratories, imaging, physiotherapy, and medical equipment."
---

# RAFIQ Medical Workflow

## Supported service categories
- Laboratories and laboratory tests
- Radiology and medical imaging
- Physiotherapy
- Medical equipment

## Patient intake
Collect only the minimum information required for the requested service, following the approved form and privacy policy. The current workflow may request full name, age, district/residential area, requested specialty, service details, and contact channel. Do not infer missing details.

## Manager approval and pricing
- Never provide a price, discount, center recommendation, or payment QR before manager approval.
- Route the complete request summary to the authorized manager channel only.
- Manager decision is authoritative for discount, final price, and eligible center.
- The patient receives only the approved final price and center details.
- Include the center name and full address outside the QR payload when sending a center QR.
- Do not invent catalog prices, discounts, center capabilities, addresses, or QR codes.

## Privacy
- Do not retain prescriptions, prescription images, reports, diagnoses, or clinical attachments under the current RAFIQ constraints.
- Patient follow-up data is restricted to the administration page and authorized manager. Enforce this at the server/database layer.
- Do not create production test patients or fake service requests.

## Workflow states
Use explicit states such as `received`, `needs_manager_review`, `approved`, `rejected`, `awaiting_patient_action`, and `completed` only if the existing implementation supports them. Never silently introduce incompatible state names or alter a live workflow.

## Validation
Test incomplete intake, unsupported service, duplicate submissions, manager unavailability, rejection, changed center choice, invalid QR, and patient cancellation. Use synthetic data only in isolated non-production tests.
