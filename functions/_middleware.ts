const PRIVATE_PAGE_PATHS = new Set([
  "/admin.html",
  "/dashboard.html",
  "/manager.html",
  "/partner-management.html",
  "/partner-portal.html",
  "/agent.html",
]);

export const onRequest = async (context: {
  request: Request;
  next: () => Promise<Response>;
}): Promise<Response> => {
  const pathname = new URL(context.request.url).pathname;
  const response = await context.next();

  if (!PRIVATE_PAGE_PATHS.has(pathname)) return response;

  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  headers.set("X-RAFIQ-Private-Page", "protected");
  headers.set("Pragma", "no-cache");
  headers.set("Expires", "0");
  headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  headers.set("Referrer-Policy", "no-referrer");

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};
