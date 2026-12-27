import { describe, expect, test } from "bun:test";
import { buildWhatsAppHandoffUrl } from "../../supabase/functions/telegram-webhook/whatsapp-handoff.ts";

const BASE = "https://wa.me/96181506299";

describe("RAFIQ customer-controlled WhatsApp handoff", () => {
  test("uses only the existing RAFIQ WhatsApp destination", () => {
    expect(buildWhatsAppHandoffUrl(BASE, "", "ar").startsWith(BASE + "?text=")).toBe(true);
    expect(() => buildWhatsAppHandoffUrl("https://wa.me/96170600157", "hello", "en")).toThrow();
  });

  test("prefills customer-entered Telegram details without sending them", () => {
    const url = buildWhatsAppHandoffUrl(BASE, "CBC test in Tripoli", "en");
    const parsed = new URL(url);
    expect(parsed.origin + parsed.pathname).toBe(BASE);
    expect(parsed.searchParams.get("text")).toContain("CBC test in Tripoli");
    expect(parsed.searchParams.get("text")).toContain("Full name:");
  });

  test("provides Arabic, English, and French request templates", () => {
    expect(decodeURIComponent(buildWhatsAppHandoffUrl(BASE, "", "ar"))).toContain("الاسم الكامل");
    expect(decodeURIComponent(buildWhatsAppHandoffUrl(BASE, "", "en"))).toContain("Full name:");
    expect(decodeURIComponent(buildWhatsAppHandoffUrl(BASE, "", "fr"))).toContain("Nom complet");
  });

  test("bounds copied message length and warns against sending clinical files", () => {
    const decoded = new URL(buildWhatsAppHandoffUrl(BASE, "x".repeat(3000), "ar")).searchParams.get("text") || "";
    expect(decoded.length).toBeLessThan(1300);
    expect(decoded).toContain("لا ترسل ملفات طبية");
  });
});
