-- Pin SECURITY DEFINER functions to a controlled search_path.
-- All non-system relations/functions referenced by these bodies are schema-qualified.
ALTER FUNCTION public._application_card_json(uuid) SET search_path = '';
ALTER FUNCTION public._resolve_intake(text) SET search_path = '';
ALTER FUNCTION public.admin_dashboard_counts() SET search_path = '';
ALTER FUNCTION public.admin_delete_application_intake(uuid) SET search_path = '';
ALTER FUNCTION public.admin_get_member_card(text) SET search_path = '';
ALTER FUNCTION public.admin_institution_review(uuid,text,text) SET search_path = '';
ALTER FUNCTION public.admin_mark_outbox_failed(uuid,text) SET search_path = '';
ALTER FUNCTION public.admin_mark_outbox_sent(uuid,text) SET search_path = '';
ALTER FUNCTION public.admin_review_application(uuid,text,text) SET search_path = '';
ALTER FUNCTION public.issue_provider_warning(text,uuid,text,integer,text,text) SET search_path = '';
ALTER FUNCTION public.manager_assign_case(text,text,text,text) SET search_path = '';
ALTER FUNCTION public.manager_folder_counts() SET search_path = '';
ALTER FUNCTION public.manager_get_application(text) SET search_path = '';
ALTER FUNCTION public.manager_list_applications(text,text,integer) SET search_path = '';
ALTER FUNCTION public.public_lookup_issued_barcode(text) SET search_path = '';
ALTER FUNCTION public.rafiq_submit_partner_application(jsonb) SET search_path = '';
ALTER FUNCTION public.request_worker_role(text) SET search_path = '';
ALTER FUNCTION public.claim_telegram_update(bigint,integer) SET search_path = '';
