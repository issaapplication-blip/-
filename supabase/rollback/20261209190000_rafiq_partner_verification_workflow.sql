begin;

drop function if exists public.rafig_record_partner_verification(
  uuid, text, text, text, date, jsonb, boolean, text, text
);

drop function if exists private.rafiq_record_partner_verification(
  uuid, text, text, text, date, jsonb, boolean, text, text
);

drop table if exists public.rafiq_partner_verification_reviews;

commit;
