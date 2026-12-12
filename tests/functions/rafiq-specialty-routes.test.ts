import { describe, expect, test } from "bun:test";
import { onRequest } from "../../functions/_middleware";

describe("RAFIQ preserved specialty HTML routes", () => {
  for (const path of ["/laboratories.html", "/radiology.html", "/physiotherapy.html", "/medical-equipment.html"]) {
    test(`serves ${path} without changing the browser path or query`, async () => {
      let assetRequest: Request | null = null;
      let nextCalled = false;
      const original = new Request("https://rafiq-lebanon.pages.dev" + path + "?utm_source=chatgpt.com");
      const response = await onRequest({
        request: original,
        env: { ASSETS: { fetch: async (request: Request) => { assetRequest = request; return new Response("page", { status: 200 }); } } },
        next: async () => { nextCalled = true; return new Response("next", { status: 200 }); }
      } as any);
      expect(response.status).toBe(200);
      expect(await response.text()).toBe("page");
      expect(assetRequest).not.toBeNull();
      expect(new URL((assetRequest as Request).url).pathname).toBe(path.replace(/\.html$/, ""));
      expect(new URL((assetRequest as Request).url).search).toBe("?utm_source=chatgpt.com");
      expect(nextCalled).toBe(false);
    });
  }

  test("passes unrelated routes and non-read methods through unchanged", async () => {
    let assetCalls = 0;
    let nextCalls = 0;
    const response = await onRequest({
      request: new Request("https://rafiq-lebanon.pages.dev/admin.html", { method: "GET" }),
      env: { ASSETS: { fetch: async () => { assetCalls++; return new Response("asset"); } } },
      next: async () => { nextCalls++; return new Response("next", { status: 204 }); }
    } as any);
    expect(response.status).toBe(204);
    expect(assetCalls).toBe(0);
    expect(nextCalls).toBe(1);
  });

  test("does not rewrite POST requests to specialty pages", async () => {
    let assetCalls = 0;
    const response = await onRequest({
      request: new Request("https://rafiq-lebanon.pages.dev/laboratories.html", { method: "POST", body: "test" }),
      env: { ASSETS: { fetch: async () => { assetCalls++; return new Response("asset"); } } },
      next: async () => new Response("next", { status: 204 })
    } as any);
    expect(response.status).toBe(204);
    expect(assetCalls).toBe(0);
  });
});
