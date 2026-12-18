# RAFIQ Complete Archive

## Archive identity
- Repository: https://github.com/issaapplication-blip/-
- Archive branch: `archive/rafiq-complete-2026-12-18`
- Snapshot base: `main` at commit `7053dfbed7d28c60059cbb2787e75e43606c975f` (2026-12-18)
- Archive index commit before image inventory update: `0a3336b818d8139744fb5a66977e561d500ed128`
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

## Updated visual assets — 2026-12-18
A binary package was assembled from all 35 image files in the ChatGPT Library modified between 2026-12-14 and 2026-12-18. The package contains the original image bytes and an internal manifest; no images were recompressed or altered.

- Package name: `RAFIQ_updated_images_2026-12-18.zip`
- Package size: 26,931,633 bytes
- SHA-256: `9a740ebf8b4f67a648ef7972a979f037c4694df89abfb597b36890202d183cf8`
- Included files: 35
- Package is available as a conversation attachment for download. The GitHub archive branch currently contains this inventory and checksum, but the 26.9 MB ZIP itself has not been committed as a Git binary because the available GitHub connector accepts text/base64 payloads only and cannot transfer this binary package reliably. Do not claim the binary ZIP is present in GitHub until its presence is verified from the repository tree.

### Exact image inventory
1. `1118520.webp`
2. `rafiq-mobile-cover.webp`
3. `1118170(1).jpg`
4. `1118170.jpg`
5. `1118170.webp`
6. `1117772.webp`
7. `RAFIQ-complete-review-sheet.jpg`
8. `rafig-home-hero-logo-enlarged-review.png`
9. `rafiq-family-pass-benefits-review.png`
10. `rafiq-family-pass-front-review.png`
11. `chart-2(2).png`
12. `chart-1(10).png`
13. `1117353.webp`
14. `1115741.webp`
15. `بطاقة رفيق العائلية السنوية.png`
16. `بطاقة عضوية رفيق العائلية.png`
17. `RAFIQ_FAMILY_PASS_preview(1).png`
18. `RAFIQ_FAMILY_PASS_preview.png`
19. `منظر جبال لبنان مع العلم اللبناني.png`
20. `منصة رفيق للرعاية الصحية في لبنان(1).png`
21. `1113612(2).webp`
22. `1004563(3).webp`
23. `chart-1(9).png`
24. `chart-1(8).png`
25. `1113612(1).webp`
26. `1113612.webp`
27. `1113547.webp`
28. `منصة رفيق للرعاية الصحية العائلية في لبنان.png`
29. `منصة رفيق للرعاية الصحية في لبنان.png`
30. `واجهة رفيق الصحية وسط جبال لبنان.png`
31. `rafiq-preview-A-revised.jpg`
32. `chart-1(7).png`
33. `chart-2(1).png`
34. `chart-1(6).png`
35. `منصة رفيق الصحية بتصميم لبناني.png`

## Legacy and reference assets
Older RAFIQ assets remain useful as historical design references. In particular:
- `واجهة رفيق للرعاية المنزلية(1).png` — Library file ID: `file_0000000083ac81f483877a31136ca0eb`
- `واجهة رفيق للرعاية المنزلية.png` — Library file ID: `file_0000000020a4820aad2e3eff95f9d63e`
- Some older interface images show retired Render hostnames and legacy home-care product wording. Treat them as historical design references only, never as current routing or deployment instructions.
- Membership-card mockups may include illustrative member data and/or sample QR graphics. They are design references only, not live credentials.

## Related technical reference found in Library
- `README(2).md` — describes member-card generation, manager folders, Telegram manager workflow, and a Supabase migration tested in a rolled-back transaction. Library file ID: `file_00000000877482108771815273498686`.
- `RAFIQ_File_Storage_and_Security_Map.docx` — documents storage separation and RLS/security handling. Library file ID: `file_00000000d314820abd6d1fcf688f23ba`.

## Backup scope and known limitations
This branch preserves the repository state by branching from the recorded `main` commit and stores this archive index plus the exact image inventory and package checksum. The 35 original image files are packaged in the attached ZIP, but the ZIP is not yet committed as a binary file in GitHub. This does not constitute a verified Supabase database backup or Cloudflare deployment export. No production database, Cloudflare project, production URL, or `main` branch was modified.

## Future maintenance procedure
1. Read this file before changing archive contents.
2. Develop and validate changes on a normal feature branch and pull request.
3. Keep all canonical URLs unchanged unless the owner explicitly authorizes a URL change.
4. After a release is accepted, refresh the archive snapshot from the accepted release commit and update this index with the exact commit SHA/date.
5. Commit the ZIP under `docs/archive/assets/` only through a verified binary-capable upload path; then update this document to record its exact Git blob/commit.
6. Keep Supabase backups separate, encrypted, access-controlled, and restorable; never place service-role keys, passwords, access tokens, private member data, or raw production secrets in Git.


## Five approved visual assets archived — 2026-12-18
The archive contains exactly these five RAFIQ visual assets copied by Git blob SHA from the verified merged artwork/image branches. These are archive copies; this change does not alter production files, URLs, Cloudflare configuration, or the deployment branch.

1. Mobile background: `1797596663414.jpg`
2. Tablet background: `1797600625846.jpg`
3. Desktop background: `1797600634568.jpg`
4. Official approved logo: `rafig-logo.png`
5. RAFIQ FAMILY PASS card artwork: `1797537132635.jpg`

The FAMILY PASS image is an artwork/reference asset only. Any sample member details or QR graphic shown in the design must not be treated as a live membership credential.

The earlier 35-image Library inventory is not the approved RAFIQ asset set and is not part of this five-file archive package. Existing PWA icons and functional application assets remain separate and must not be deleted.
