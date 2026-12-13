-- These two functions use pgcrypto functions in the trusted extensions schema.
ALTER FUNCTION public.admin_approve_application_intake(uuid,text,text) SET search_path = 'extensions';
ALTER FUNCTION public.admin_approve_public_member(uuid,text,text) SET search_path = 'extensions';

-- The webhook secret helper references vault.decrypted_secrets explicitly.
ALTER FUNCTION public.get_rafiq_kapso_webhook_secret() SET search_path = '';
