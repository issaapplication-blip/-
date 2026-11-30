# RAFIQ — Environment Variables Template

ضع هذه المتغيرات في إعدادات الاستضافة المناسبة. لا تضع قيمًا حقيقية أو أسرارًا في المستودع.

## Supabase — المشروع الحالي فقط
- `SUPABASE_URL` — https://qmuxaehrahfsnabyjens.supabase.co
- `SUPABASE_ANON_KEY` — المفتاح العام؛ للواجهة فقط مع سياسات RLS سليمة.
- `SUPABASE_SERVICE_ROLE_KEY` — سري للخادم فقط. لا يوضع في الواجهة أو GitHub.
- `SUPABASE_DB_URL` — رابط اتصال قاعدة البيانات؛ لا تنشره.

## Jotform — خصومات RAFIQ (عند اعتماد PR وتفعيل التكامل)
- `JOTFORM_API_KEY` — مفتاح API للقراءة فقط، يُحفظ في Supabase Edge Function Secrets حصراً.
- `JOTFORM_FORM_ID=263336649985071` — نموذج إدارة العروض والخصومات.
- Webhook endpoint: `https://qmuxaehrahfsnabyjens.supabase.co/functions/v1/jotform-discount-webhook`.
- انشر الدالة مع `verify_jwt=false` لأنها تستقبل Webhook من Jotform، وتتحقق بنفسها من كل Submission عبر API.
- لا تضع مفتاح Jotform في Cloudflare Pages أو الواجهة أو GitHub أو المحادثات.

## Telegram — البوت الحالي
- `TELEGRAM_BOT_TOKEN` — سر البوت الحالي `@RAFIQ_Care_Bot`.
- `TELEGRAM_WEBHOOK_SECRET` — سر التحقق من Telegram، بطول 32–256 حرفاً من الأحرف التي يدعمها Telegram.
- `TELEGRAM_MANAGER_CHAT_IDS` — غير مطلوب لمسار دليل المراكز الحالي؛ لا تضفه إلا عند اعتماد ميزة إشعار إداري جديدة.
- رابط الدالة الحالي: `https://qmuxaehrahfsnabyjens.supabase.co/functions/v1/telegram-webhook`.
- لا تعِد تسجيل Webhook قبل نشر نسخة الدالة والتحقق من عملها وتأكيد `getWebhookInfo`.
- لا تسجل Webhook إلى Cloudflare D1 أو Render.

## WhatsApp ↔ Telegram — استقبال إداري فقط
- رقم WhatsApp Business الحالي متصل في Kapso، مع قناة WhatsApp ومجموعات التواصل المنشورة على الموقع.
- المسار المقصود للرسائل الواردة فقط: Kapso `whatsapp.message.received` → Supabase Edge Function `kapso-telegram-relay` → إشعار إلى محادثات الإدارة المحددة في `TELEGRAM_MANAGER_CHAT_IDS`.
- الدالة تتحقق من توقيع HMAC، وتقبل رقم RAFIQ التجاري المحدد، وتتجاهل الرسائل الصادرة. لا ترسل ردود WhatsApp تلقائية ولا تنفذ حملات أو بثاً.
- عنوان الاستقبال المقصود: `https://qmuxaehrahfsnabyjens.supabase.co/functions/v1/kapso-telegram-relay`.
- **حالة الربط الحالية:** إعداد Kapso لا يزال يشير إلى عنوان Render القديم، وسجل التسليم يحتوي على إخفاقات 401. لم يُحدّث العنوان لأن اتصال Kapso الحالي لا يملك صلاحية `mcp:webhooks:write`. يلزم إعادة تفويض Kapso بهذه الصلاحية قبل تعديل الرابط.
- لا تغيّر Webhook ولا تختبر بإرسال رسالة عميل قبل إعادة التفويض ومراجعة إعداد التوقيع. لا تفعّل `meta-whatsapp-webhook` أو `rafiq-agent` كمسار رد تلقائي لـ WhatsApp.
- روابط القناة والمجموعات على الموقع هي روابط انضمام/تواصل؛ لا يعني ذلك وجود نشر متبادل أو بث تلقائي بين القنوات والمجموعات.

## AI — مساعد الموقع وTelegram
- `CLOUDFLARE_ACCOUNT_ID` و`CLOUDFLARE_API_TOKEN` مطلوبان لتشغيل إجابات Workers AI في مساعد الموقع `/agent.html`، ويستخدمهما Telegram عند تفعيل الميزة هناك.
- `CLOUDFLARE_AI_MODEL` اختياري؛ القيمة الافتراضية هي `@cf/meta/llama-3.1-8b-instruct`.
- أضف القيم إلى Cloudflare Pages Environment Variables (Production وPreview حسب الحاجة)، وإلى Supabase Edge Function Secrets لنسخة Telegram. لا تضعها في GitHub أو ملفات `public/` أو المحادثة.
- إذا لم تكن متغيرات Cloudflare Pages متاحة، يرجع endpoint بخطأ إعداد ويستخدم مساعد الموقع قاعدة الإجابات المحلية بدلاً من ادعاء أن الذكاء الاصطناعي يعمل.
- المساعد معلوماتي فقط: لا ينشئ حجوزات أو طلبات عامة، ولا يرسل رسائل WhatsApp للعملاء، ولا يخزن نص المحادثة.

## Runtime
- `PLATFORM_URL` أو `RAFIQ_PUBLIC_BASE_URL` — عنوان HTTPS الفعلي للواجهة بعد نشرها. لا تستخدم Render.
- `RAFIQ_PUBLIC_SITE_URL` — أصل الواجهة العام عند الحاجة لقائمة CORS الخاصة بخدمة CV ورفع ملفاتها.
- `PORT=7860`, `HOST=0.0.0.0`, `NODE_ENV=production`.

## قواعد أمان
- الأسرار تبقى في إعدادات Secrets لدى مزود الاستضافة فقط.
- لا تضع مفاتيح أو Tokens في ملفات `public/` أو السجلات أو محادثات الدعم.
- لا تستخدم مشروع Supabase القديم `nyrwfxqitxrspfvshejb`.
- لا تنشئ مشروع Supabase جديداً أو قاعدة D1 بديلة.
- وجود أسماء المتغيرات هنا لا يعني أن البيئة مهيأة أو أن التكامل يعمل.
