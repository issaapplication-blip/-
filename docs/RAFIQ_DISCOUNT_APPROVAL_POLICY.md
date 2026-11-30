# RAFIQ — Discount Approval Policy

Last reviewed: 2026-12-01

## No fixed discount schedule

RAFIQ does not publish a universal discount percentage, fixed amount, or calculation formula. The value depends on the exact service and the current price agreed with the approved provider.

Examples include:
- Laboratory: routine panels, hormone tests, vitamins, oncology-related tests, and individual tests.
- Imaging: X-ray, ultrasound/echo, MRI, CT/scanner, ECG, EEG, and other modalities.

## Approval and publication sequence

1. Record the exact service, provider, branches, and eligible geographic areas.
2. Management confirms the provider's current price and the provider's proposed discount.
3. The centre may propose the discount basis, amount, minimum/maximum values, dates, terms, and a coupon code.
4. Management reviews and may approve, adjust, or reject every proposal. The final coupon code must be unique to that offer.
5. An offer becomes public only after management approval and an explicit publication decision. The public site displays only approved, published, currently valid offers.
6. The public listing may show the centre name, approved discount value, offer title, validity, terms, and approved coupon code. Internal contacts, review notes, and submission metadata are never public.

## Validity and redemption

- Each offer has its own start and end dates. Expired offers are excluded from the public listing.
- A unique code per offer does not mean that the code is restricted to a single redemption. No max-use limit has been approved in the current requirements.
- Redemption counting, QR validation at centres, and automatic usage tracking are deferred until a later technical phase.
- Do not mark a code as redeemed without confirmation from the provider. Do not infer redemption from a customer message or from displaying/copying the code.

## Prohibited behavior

- Do not invent or estimate a provider price, discount, code, expiry, or availability.
- Do not promise or publish a discount before management approval.
- Do not commit live codes, customer identifiers, centre contact details, quotations, or redemption records to this public repository.
- Do not place Jotform API keys, Supabase service-role keys, webhook secrets, or other credentials in frontend files, GitHub, or chat.
- Do not enable WhatsApp auto-replies, automated WhatsApp sending, or Telegram broadcasts as part of this integration.

## Operational storage

Live offers and internal review records belong in private, access-controlled Supabase storage. The public view must expose only the explicitly approved public fields. This document defines policy; it is not a live discount ledger.
