import { describe, expect, test } from "bun:test";

const admin = await Bun.file(new URL("../public/admin.html", import.meta.url)).text();
const manager = await Bun.file(new URL("../public/manager.html", import.meta.url)).text();
const partnerManagement = await Bun.file(new URL("../public/partner-management.html", import.meta.url)).text();

describe("RAFIQ partner QR issuance command", () => {
  test("manager and partner-management pages use the database-approved non-personal reference format", () => {
    for (const source of [manager, partnerManagement]) {
      expect(source).toContain("function createRafiqCustomerReference()");
      expect(source).toContain("return 'RFQ-'+date+'-'+suffix;");
      expect(source).not.toContain("('RAF-'+crypto.randomUUID()");
      expect(source).not.toContain("('RF-'+new Date()");
    }
  });

  test("QR library availability is checked before a coupon is issued", () => {
    const guard = "if(!window.QRCode)";
    const rpc = "db.rpc('rafiq_issue_partner_coupon'";
    for (const source of [admin, manager, partnerManagement]) {
      expect(source.indexOf(guard)).toBeGreaterThanOrEqual(0);
      expect(source.indexOf(guard)).toBeLessThan(source.indexOf(rpc));
    }
  });

  test("partner-management page offers only supported one-time QR expiry windows", () => {
    for (const days of ["1", "3", "7", "14", "30"]) {
      expect(partnerManagement).toContain('value="' + days + '"');
    }
    expect(partnerManagement).toContain("const days=Number($('cExpiry').value||7);");
  });
});
