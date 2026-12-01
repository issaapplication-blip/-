import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const migration = readFileSync(
  resolve(import.meta.dir, "../../supabase/migrations/20261201083859_revoke_unused_public_member_rpc_access.sql"),
  "utf8",
);

test("unused public member lookup SECURITY DEFINER RPCs are not executable by public roles", () => {
  expect(migration).toContain("revoke all on function public.public_member_barcode(text) from public, anon, authenticated");
  expect(migration).toContain("revoke all on function public.public_member_count() from public, anon, authenticated");
});
