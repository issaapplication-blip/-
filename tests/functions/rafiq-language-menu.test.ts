import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (path: string) => readFileSync(resolve(import.meta.dir, "../../" + path), "utf8");

test("shared language menu presents languages as a vertical, scrollable dropdown", () => {
  const css = read("public/css/device.css");
  const menu = css.slice(css.indexOf(".ra-lang-menu {"), css.indexOf(".ra-lang-menu[hidden]"));
  expect(menu).toContain("display: flex");
  expect(menu).toContain("flex-direction: column");
  expect(menu).toContain("max-height:");
  expect(menu).toContain("overflow-y: auto");
  expect(css).toContain(".ra-lang-menu button");
  expect(css).toContain("width: 100%");
});

test("homepage language dropdown matches the settings menu and is not hidden by the header", () => {
  const page = read("public/index.html");
  expect(page).toContain(".topbar .ra-lang .ra-lang-menu{");
  expect(page).toContain("flex-direction:column");
  expect(page).toContain("right:0");
  expect(page).toContain("z-index:10002");
  expect(page).toContain(".ra-lang-menu[hidden]{display:none}");
});

test("pages using the shared language stylesheet request the refreshed version", () => {
  for (const path of [
    "public/caregivers.html",
    "public/agent.html",
    "public/nursing-work.html",
    "public/caregiver-work.html",
    "public/home-physiotherapy.html"
  ]) {
    expect(read(path)).toContain("device.css?v=20261207-vertical-menu");
  }
});