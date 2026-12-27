import { describe, test } from "bun:test";

/**
 * Acceptance contract for the RAFIQ request-routing workflow.
 *
 * These cases are intentionally marked TODO: the current production handlers
 * do not implement the approved manager-WhatsApp workflow. This branch is
 * test-only; do not make these tests pass by changing production code here.
 */
describe("RAFIQ request routing — approved workflow contract", () => {
  test.todo("Telegram customer requests provide the existing RAFIQ WhatsApp handoff link in Arabic, English, and French");
  test.todo("Telegram never forwards customer messages, reports, or manager notifications to Telegram manager chats");
  test.todo("WhatsApp intake routes manager review reports only to +96170600157");
  test.todo("No manager report is sent to any alternate phone number, Telegram chat, or group");
  test.todo("Customer-facing replies never disclose a price, discount, center selection, or QR before explicit manager approval");
  test.todo("After manager approval, the customer receives only the approved price, selected center, and authorized QR");
  test.todo("The center name and complete address accompany the QR outside the QR payload");
  test.todo("No prescription, prescription image, medical report, diagnosis, or test result is persisted");
  test.todo("Only the manager-authorized patient follow-up fields are retained, with server-side access enforcement and the approved retention period");
  test.todo("A completed service triggers the configured satisfaction follow-up after 72 hours without exposing the patient record to centers or staff");
  test.todo("The existing production website, service, admin, partner, WhatsApp, and Telegram URLs remain unchanged");
});
