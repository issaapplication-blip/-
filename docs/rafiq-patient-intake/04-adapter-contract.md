# Patient Intake Adapter Contract

This module is an isolated deterministic state machine. It is not connected to production messaging and does not persist state itself.

## Required trusted input per turn
```ts
{
  message: string,
  channel: "whatsapp" | "telegram",
  language?: "en" | "fr" | "ar",     // trusted channel/profile hint when available
  session: object | null,              // server-supplied prior state only
  customer_phone?: string,            // provider-resolved channel identity, not user text
  message_id?: string,                // provider message ID for deduplication
  request_id?: string,                // server-generated ID, optional
  now_iso: string,                    // trusted server clock
  approved_centers: Array<{
    id: string,
    name: string,
    approved: true,
    published: true,
    active: true,
    specialty: string,
    services: Array<{
      specialty: string,
      name: string,
      approved: true,
      published: true,
      base_price?: number,
      currency?: string,
      discount_type?: "none" | "fixed" | "percentage",
      discount_value?: number,
      public_discount_label?: string,
      valid_from?: string,
      valid_until?: string
    }>
  }>
}
```

Pass the detected or explicitly selected customer language as `language` when the channel provides it. The module stores the selected language in the returned session and uses it for every subsequent prompt and safety response. If no language hint is available, Arabic script is detected as Arabic, recognizable French wording as French, and other Latin-script input defaults to English. Do not infer language from the requested medical abbreviation alone when a trusted language hint exists.\n\nThe customer must never be allowed to supply or override `session`, `approved_centers`, prices, discounts, approval flags, or manager decisions. The adapter must load these from trusted server-side sources. For WhatsApp, the preferred design is one Kapso workflow execution using `wait_for_response` nodes; the session object can remain in `vars.patient_intake_session` for that execution, avoiding new Supabase writes. Kapso documents that variables persist throughout one execution and a wait step can pause for up to 7 days. This still stores the execution context on Kapso; confirm data-retention and privacy terms before production. Do not assume variables persist across separate executions.

## Output handling
- `handled:false`: let the existing non-patient informational assistant handle the message.
- `action:ask_next_field`, `choose_center`, or `validation_retry`: send only `reply` to the customer and keep the returned session in the same waiting Kapso execution's `vars.patient_intake_session`; do not write it to Supabase for this WhatsApp flow.
- `action:manager_review_required`: send `manager_report` only to manager WhatsApp +96170600157 through the existing RAFIQ sender. The customer receives only the fixed receipt acknowledgement.
- `action:customer_initiated_whatsapp_link`: Telegram sends the prepared wa.me link to the customer; do not call any manager-notification API. The customer must press Send.
- Never send `manager_report`, internal pricing, or the proposed price to the customer.
- Never issue a barcode from this module. Barcode issuance is a separate post-approval operation requiring manager-authenticated approval and center-bound code verification.
- Do not use this module with the current WhatsApp workflow until an adapter has been added to supply trusted state and center catalogue on every turn. The current workflow only forwards `message`.

## Persistence gate
The returned `session` contains patient contact and service-request text. Do not persist it until the owner approves the storage design, the Supabase free-tier headroom is verified, and RLS policies are reviewed. Until then this remains a tested state-transition module, not a live intake service.


## Language and medical terminology
- English and French are the primary customer-facing languages; Arabic remains supported.
- Load `02-agent-training-en.md`, `02-agent-training-fr.md`, and `07-medical-terminology-en-fr.md` into the agent's approved knowledge source when a live agent is available.
- Terminology synonyms support intent recognition and clarification only. They must not be injected as center price aliases. Price matching continues to require an exact center catalogue name or an explicitly approved alias.
- Preserve original test names, abbreviations, imaging modality, body region, laterality, and device model in `service_details`.
- This documentation and module change do not publish or train a live Kapso/Meta Agent.
