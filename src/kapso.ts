// WhatsApp outbound automation remains retired. Only restore the shared secret
// needed to authenticate inbound Kapso webhooks before forwarding to Telegram.
export const kapsoWebhookSecret = () =>
  (process.env.KAPSO_WEBHOOK_SECRET ?? "").trim() || null;

// This flag describes inbound webhook verification availability, not outbound sending.
export const kapsoConfigured = () => Boolean(kapsoWebhookSecret());

export async function kapsoSendText(
  _destination: string | { to?: string; recipient?: string },
  _body: string,
): Promise<never> {
  throw new Error("whatsapp_automation_retired");
}
