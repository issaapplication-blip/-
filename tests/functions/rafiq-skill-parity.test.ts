import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const skills = [
  "accessibility-testing",
  "cloudflare-operations",
  "github-engineering",
  "medical-workflow",
  "messaging-agent",
  "playwright-e2e-testing",
  "playwright-mcp-dev",
  "production-release",
  "qa-multilingual",
  "rafiq-bookkeeping",
  "rafiq-governance",
  "rafiq-payment-reconciliation",
  "rafiq-revenue-settlement",
  "rafiq-ui-design",
  "semgrep-code-security",
  "supabase-postgres-best-practices",
  "supabase-security",
];

test("all RAFIQ skills exist and Codex/Claude copies are identical", () => {
  expect(skills).toHaveLength(17);
  for (const skill of skills) {
    const codex = readFileSync(join(process.cwd(), ".agents", "skills", skill, "SKILL.md"), "utf8");
    const claude = readFileSync(join(process.cwd(), ".claude", "skills", skill, "SKILL.md"), "utf8");
    expect(codex).toBe(claude);
    expect(codex).toMatch(new RegExp("^---\\nname: " + skill + "\\ndescription: .+\\n---\\n"));
  }
});

test("medical and messaging skills enforce the approved RAFIQ service scope", () => {
  const medical = readFileSync(join(process.cwd(), ".agents", "skills", "medical-workflow", "SKILL.md"), "utf8");
  const messaging = readFileSync(join(process.cwd(), ".agents", "skills", "messaging-agent", "SKILL.md"), "utf8");
  const governance = readFileSync(join(process.cwd(), ".agents", "skills", "rafiq-governance", "SKILL.md"), "utf8");

  expect(medical).toContain("Do not reveal the names, descriptions, prices, centers, or launch dates of unannounced services");
  expect(messaging).toContain("Do not disclose unannounced services");
  expect(medical).toContain("Do not add other categories to public forms");
  expect(messaging).toContain("Do not claim that home nursing");
  expect(governance).toContain("Treat future specialties, services, launch dates");
  expect(governance).toContain("Do not speculate about upcoming RAFIQ services");
});


test("the WhatsApp agent has one authoritative inbound responder and current approved service scope", () => {
  const messaging = readFileSync(join(process.cwd(), ".agents", "skills", "messaging-agent", "SKILL.md"), "utf8");
  const governance = readFileSync(join(process.cwd(), "AGENTS.md"), "utf8");
  expect(messaging).toContain("Require exactly one active customer-message responder");
  expect(messaging).toContain("Do not re-enable it while the Worker webhook remains active");
  expect(governance).toContain("The only currently approved customer service-request categories are laboratories, radiology/imaging, physiotherapy, and medical equipment");
  expect(governance).toContain("Exactly one inbound responder may be active");
  expect(governance).not.toContain("Keep physiotherapy informational unless the owner explicitly reauthorizes");
});
