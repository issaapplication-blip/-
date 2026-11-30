# RAFIQ discount workflow

This directory contains templates and operating guidance only. The GitHub repository is public: never add live coupon codes, centre contact details, customer names, phone numbers, recipient identifiers, quotations, or redemption records here.

## Approval and publication
1. A centre proposal is imported from the internal Jotform form into the private RAFIQ discounts register.
2. Every proposal starts as pending review and remains unpublished.
3. A manager or designated reviewer can inspect the proposal. Reviewers can add recommendations; only the manager can approve/reject and decide whether or when to publish.
4. The manager confirms the provider, service, exact discount value, currency, eligibility, branches/regions, dates, and terms.
5. The final coupon code must be unique to that offer. Unique per offer does not mean one-time use.
6. Only approved and explicitly published offers within their validity dates appear on the public RAFIQ site.
7. The public listing exposes only approved display fields. Internal centre contact information, review notes, and Jotform submission metadata remain private.

## Redemption status
- No max-use limit has been approved in the current requirements.
- Redemption counting, centre-side QR validation, and automatic usage tracking are deferred.
- Do not claim a coupon was used until the centre confirms redemption.
- A scheduled publication time is stored for later automation; automatic scheduled publishing is not active in this phase.
- Offers outside their start/end date range are hidden from the public listing. Automatic status transitions and reminder notifications are future work.

## Security
- Jotform API key and Supabase service-role key must remain in Supabase Edge Function secrets.
- The webhook re-fetches the submission from Jotform and verifies that it belongs to the configured form; webhook payload fields are not trusted.
- The Jotform form itself still needs an access restriction configured in Jotform. Do not share its direct fill URL publicly until access protection is enabled.
- The public Pages endpoint reads only the safe public view and must never use a service-role key.
- Do not add secrets, live codes, contact details, or customer data to this repository.

The adjacent CSV is an empty schema template, not a live register. Keep actual offers and redemption data in private admin-controlled storage.
