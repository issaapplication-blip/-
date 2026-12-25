# Kapso Multi-turn Workflow Architecture — Draft

This is a design blueprint only. It is not a live workflow and has no active trigger.

## WhatsApp intake within one execution
Kapso documents that workflow variables persist throughout one execution and that `wait_for_response` pauses until the next user message. The wait node supports an optional timeout from 10 seconds to 604800 seconds (7 days).

Proposed path inside the existing RAFIQ customer-care workflow:
1. Keep the existing institution classifier and institution-manager branch unchanged.
2. Add a patient-intent router before the existing free-reply webhook.
3. Non-patient requests continue through the current free-reply and escalation path unchanged.
4. Patient-service requests enter a dedicated intake path and use `vars.patient_intake_session`.
5. Send one question, wait for one response, call the deterministic intake engine, update `vars.patient_intake_session`, and repeat until all fields are complete.
6. Use a bounded wait timeout and explicit timeout/cancel handling.
7. On completion, send the internal report to +96170600157 from the existing RAFIQ sender +96181506299, then send the fixed receipt acknowledgement to the customer.

No new Supabase row is needed just to carry intake state while the same WhatsApp workflow execution is waiting. However, Kapso stores execution context; its retention/access policy must be confirmed before patient text is placed in workflow variables.

## Why manager approval still needs a shared request record
The manager receives the report in a different WhatsApp conversation from the patient's conversation. A manager reply starts a separate inbound execution. The patient's waiting execution cannot safely infer that the separate manager reply belongs to its request without a shared request ID and approval record.

Before enabling manager approval, design and approve a protected server-side request record that binds:
- request ID and customer conversation/phone;
- selected center and exact service lines;
- base-price and discount snapshots, currency and validity;
- proposed quote and request version;
- manager decision, approved amount/discount, decision timestamp and manager identity;
- center-bound barcode ID and issuance status;
- audit events and reconciliation status.

Only a manager-whitelisted sender may approve. A manager response must name a valid request ID and must match the exact request version. Price/service/center changes invalidate approval. A barcode is issued only after approval and only if it belongs to the selected center.

No such production table or endpoint is created by this draft. The existing discount/audit/barcode tables still need relationship and policy review before choosing whether to extend them or create dedicated records.

## Telegram remains a separate adapter
Telegram's webhook receives independent updates. It does not share WhatsApp workflow variables. Multi-turn Telegram intake needs an approved session store; do not reuse the legacy session table for patient data until schema, RLS, privacy, and free-tier headroom are approved. The final customer action remains a prefilled wa.me link to +96181506299; the customer must press Send.

## Production release gates
- Confirm Kapso execution context retention and access controls.
- Verify all center catalogue entries and service-specific price lines.
- Complete the shared request/approval/audit model and manager sender allowlist.
- Verify barcode-to-center binding and one-time/expiry semantics.
- Test all transitions with synthetic records and sandbox only.
- Preserve the current workflow's institution branch, existing CV pricing replies, platform links, sender number and webhook configuration.
- No live trigger, production graph edit, DDL, RLS change, or deployment until separately authorized.
