# RAFIQ Pharmacy and Medication Directory

## Scope
An informational directory for Lebanon, inspired by IdkRx but adapted to local pharmacy verification. The feature is not a booking, stock reservation, dispensing, or clinical recommendation system.

## Data model
- `rafiq_pharmacies`: pharmacy identity, public contact details, governorate/district/locality, verification and publication state.
- `rafiq_medication_catalog`: medication name, brand, active ingredient, strength, dosage form, and source provenance.
- `rafiq_pharmacy_availability_reports`: availability status, report channel, approval state, reporter/verifier, timestamp, and expiry.

## Publication and trust rules
1. A pharmacy is public only after management verification and publication.
2. A medication catalog entry is public only after source review and publication.
3. Availability reports are public only after approval and before `valid_until`.
4. The UI distinguishes pharmacy-verified reports from community reports.
5. No result is not evidence of unavailability.
6. The directory must not recommend changing a medicine or dosage and must not promise stock or reserve medicines.

## Security boundary
- RLS is enabled on every table.
- Anonymous and authenticated clients receive SELECT only.
- No client-side INSERT/UPDATE/DELETE policy is created.
- A future reporting/admin workflow must use an authenticated Edge Function that verifies admin or pharmacy authorization server-side. Never expose a service-role key in browser code.
- The migration is prepared on a feature branch only. Do not apply it to the production Supabase project until review, source mapping, and a tested admin-write path are complete.

## Launch prerequisites
- Verify the authoritative Lebanese medication registration and pricing sources and record provenance for each imported dataset.
- Confirm the pharmacy identity and contact information with the pharmacy or an authorized source.
- Implement and test a secure report-submission and moderation Edge Function.
- Add expiry and stale-report handling tests.
- Test the page on mobile and desktop, including empty/error states.
