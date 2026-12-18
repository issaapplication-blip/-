# RAFIQ Complete Archive

## Archive identity
- Repository: https://github.com/issaapplication-blip/-
- Archive branch: `archive/rafiq-complete-2026-12-18`
- Snapshot base: `main` at commit `7053dfbed7d28c60059cbb2787e75e43606c975f` (2026-12-18)
- Production URL: https://rafiq-lebanon.pages.dev/
- This branch is an archive/reference branch. Do not connect it to Cloudflare Pages production deployments.
- Do not rename or replace any production, service, admin, or partner-portal URL.

## Why this branch exists
Keep a stable, accessible reference point for RAFIQ source code, approved platform decisions, membership-card requirements, interface references, and future maintenance notes. Future updates should be made on the normal development branch/PR workflow; when a release is accepted, refresh this archive deliberately with a new dated snapshot or documented merge. Never use this archive branch as the production deployment source.

## Canonical platform links
- Home: https://rafiq-lebanon.pages.dev/
- Admin: https://rafiq-lebanon.pages.dev/admin?utm_source=chatgpt.com
- Pharmacies: https://rafiq-lebanon.pages.dev/pharmacies.html?utm_source=chatgpt.com
- Medical equipment: https://rafiq-lebanon.pages.dev/medical-equipment.html?utm_source=chatgpt.com
- Physiotherapy: https://rafiq-lebanon.pages.dev/physiotherapy.html?utm_source=chatgpt.com
- Laboratories: https://rafiq-lebanon.pages.dev/laboratories.html?utm_source=chatgpt.com
- Radiology: https://rafiq-lebanon.pages.dev/radiology.html?utm_source=chatgpt.com
- Join medical equipment: https://rafiq-lebanon.pages.dev/join-medical-equipment?utm_source=chatgpt.com
- Join radiology: https://rafiq-lebanon.pages.dev/join-radiology?utm_source=chatgpt.com
- Join laboratories: https://rafiq-lebanon.pages.dev/join-laboratory?utm_source=chatgpt.com
- Health calculator: https://rafiq-lebanon.pages.dev/health-calculator.html

## RAFIQ FAMILY PASS — approved business rules
- Annual family membership.
- No numerical cap on family members included in the membership.
- Membership remains valid until the annual subscription expires.
- People without a paid FAMILY PASS may continue using RAFIQ partner services, subject to a lower discount than the FAMILY PASS discount.
- Discount availability and percentage depend on the participating, verified, and administration-approved center/service.
- QR codes must be verification-only tokens and must not expose member names, phone numbers, or other personal information.
- Never use sample names, fake membership numbers, or demo QR codes as real production member credentials.
- Preserve the official RAFIQ logo and the established green/gold/white brand palette in card assets.

## Interface and visual reference assets
The following files were located in the ChatGPT Library during archive preparation. Their Library file IDs are recorded so they can be retrieved for later packaging; they are not yet committed as binary files in this Git branch.

| Asset | Library file ID | Purpose |
|---|---|---|
| RAFIQ-complete-review-sheet.jpg | `file_00000000eb28820a892a9b3455a7b326` | Consolidated visual review sheet |
| rafiq-family-pass-front-review.png | `file_000000006cec821096d370c0abfe4ab1` | FAMILY PASS front design reference |
| rafiq-family-pass-benefits-review.png | `file_00000000f8c482108b2d99a0188358f9` | FAMILY PASS benefits/back reference |
| بطاقة عضوية رفيق العائلية.png | `file_00000000d8348210b2d8a7180a923622` | Two-sided family membership card concept |
| منصة رفيق للرعاية الصحية في لبنان(1).png | `file_00000000a968820aa86b2ec99553d684` | Platform interface visual reference |
| بطاقة رفيق العائلية السنوية.png | `file_00000000181882108173ca5281725664` | Earlier annual family card concept |
| واجهة رفيق للرعاية المنزلية(1).png | `file_0000000083ac81f483877a31136ca0eb` | Legacy interface reference |
| واجهة رفيق للرعاية المنزلية.png | `file_0000000020a4820aad2e3eff95f9d63e` | Legacy home/admin/install UI reference |

### Visual asset cautions
- Some older interface images show retired Render hostnames and legacy home-care product wording. Treat them as historical design references only, never as current routing or deployment instructions.
- Membership-card mockups include illustrative member data and/or sample QR graphics. They are design references only, not live credentials.
- The official production hostname remains `rafiq-lebanon.pages.dev`.

## Related technical reference found in Library
- `README(2).md` — describes member-card generation, manager folders, Telegram manager workflow, and a Supabase migration tested in a rolled-back transaction. Library file ID: `file_00000000877482108771815273498686`.
- `RAFIQ_File_Storage_and_Security_Map.docx` — documents storage separation and RLS/security handling. Library file ID: `file_00000000d314820abd6d1fcf688f23ba`.

## Backup scope and known limitations
This commit preserves the repository state by branching from the recorded `main` commit and stores this archive index. It does not constitute a verified Supabase database backup, Cloudflare deployment export, or complete binary-asset archive. The listed visual assets remain in the ChatGPT Library pending a supported binary transfer into GitHub. No production database, Cloudflare project, production URL, or `main` branch was modified.

## Future maintenance procedure
1. Read this file before changing archive contents.
2. Develop and validate changes on a normal feature branch and pull request.
3. Keep all canonical URLs unchanged unless the owner explicitly authorizes a URL change.
4. After a release is accepted, refresh the archive snapshot from the accepted release commit and update this index with the exact commit SHA/date.
5. Package the visual reference files into the repository under `docs/archive/assets/` when a supported binary upload path is available.
6. Keep Supabase backups separate, encrypted, access-controlled, and restorable; never place service-role keys, passwords, access tokens, private member data, or raw production secrets in Git.
