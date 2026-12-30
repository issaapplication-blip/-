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

These are the currently approved service categories for this workflow. Do not add other categories to public forms, agent menus, or intake routing without explicit launch approval.

## Service catalog lifecycle
- Keep future specialties and services internal until the owner explicitly confirms that each one is approved and launched.
- Do not reveal the names, descriptions, prices, centers, or launch dates of unannounced services.
- If a customer asks what is coming next, use only the approved general announcement: more pleasant surprises and services will be added soon; follow RAFIQ's official WhatsApp channels/groups and Telegram channel/bot.
- Do not create a request, promise availability, or route a customer as though an unlaunched service is already available.
- Do not invent official channel URLs or invite links; use only verified links already approved for publication.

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
