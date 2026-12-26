-- Public directory reads remain available to anon, but authenticated users
-- must use partner-scoped or admin policies for internal partner metadata.
ALTER POLICY "rafiq_partners_public_read" ON public.rafiq_partners TO anon;
ALTER POLICY "rafiq_offers_public_read" ON public.rafiq_partner_offers TO anon;
ALTER POLICY "rafiq_partner_ads_public_read" ON public.rafiq_partner_ads TO anon;
ALTER POLICY "Public can read published verified RAFIQ pharmacies" ON public.rafiq_pharmacies TO anon;
ALTER POLICY "Public can read verified marketed RAFIQ medication catalog" ON public.rafiq_medication_catalog TO anon;
ALTER POLICY "Public can read approved current verified RAFIQ availability" ON public.rafiq_pharmacy_availability_reports TO anon;
ALTER POLICY "Public can read current published GSDP warehouses" ON public.rafiq_gsdp_warehouses TO anon;

-- The public directory currently displays the center-agreed discount; preserve that
-- explicit public field while keeping platform_fee_percent private.
GRANT SELECT (agreed_discount_percent) ON TABLE public.rafiq_partner_offers TO anon;

CREATE POLICY rafiq_pharmacies_admin_all ON public.rafiq_pharmacies
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY rafiq_pharmacy_availability_admin_all ON public.rafiq_pharmacy_availability_reports
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY rafiq_gsdp_warehouses_admin_all ON public.rafiq_gsdp_warehouses
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
