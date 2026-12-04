import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const jsonHeaders = { ...cors, "Content-Type": "application/json" };

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") {
    return Response.json({ error: "method_not_allowed" }, { status: 405, headers: jsonHeaders });
  }
  return Response.json({
    ok: false,
    error: "retired",
    message: "Legacy RAFIQ intake agent is retired. Use the approved RAFIQ information directory and administrator-managed channels.",
  }, { status: 410, headers: jsonHeaders });
});
