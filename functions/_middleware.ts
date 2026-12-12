const PRESERVED_HTML_ROUTES = new Set([
  "/laboratories.html",
  "/radiology.html",
  "/physiotherapy.html",
  "/medical-equipment.html"
]);

/**
 * Cloudflare Pages automatically redirects .html requests to extensionless URLs.
 * These four URLs are explicitly retained as public RAFIQ routes. Rewrite only
 * the internal asset request so the browser keeps the original .html URL and
 * query string. All other traffic follows the normal Pages pipeline.
 */
export async function onRequest(context: any): Promise<Response> {
  const incoming = context.request as Request;
  const url = new URL(incoming.url);

  if ((incoming.method === "GET" || incoming.method === "HEAD") && PRESERVED_HTML_ROUTES.has(url.pathname)) {
    const assetUrl = new URL(url);
    assetUrl.pathname = url.pathname.slice(0, -".html".length);
    const assetRequest = new Request(assetUrl.toString(), incoming);
    return context.env.ASSETS.fetch(assetRequest);
  }

  return context.next();
}
