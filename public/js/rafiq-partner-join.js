(function () {
  'use strict';

  // Public publishable key only; RLS restricts anonymous access to INSERT.
  const SUPABASE_URL = 'https://qmuxaehrahfsnabyjens.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_AYoQSOTwTF1w3RT6CglKmA_WVcYUVlD';
  const TABLE_URL = SUPABASE_URL + '/rest/v1/rafiq_partner_applications';
  const $ = (id) => document.getElementById(id);
  const form = $('partnerJoinForm');
  if (!form) return;

  const status = $('status');
  const button = $('submitPartner');
  const originalButtonText = button ? button.textContent : 'إرسال طلب الانضمام';
  const val = (id) => {
    const field = $(id);
    return field ? field.value.trim() : '';
  };

  function say(message, kind) {
    if (!status) return;
    status.textContent = message;
    status.className = kind || '';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
  }

  function validUrl(value) {
    if (!value) return true;
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch (_) {
      return false;
    }
  }

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (val('companySite')) return;

    if (!form.reportValidity()) return;

    const contactEmail = val('contactEmail');
    const staffEmail = val('staffEmail');
    const billingEmail = val('billingEmail');

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(contactEmail) || !emailPattern.test(staffEmail) ||
        (billingEmail && !emailPattern.test(billingEmail))) {
      say('تحقق من عناوين البريد الإلكتروني ثم حاول مجدداً.', 'error');
      return;
    }

    if (!validUrl(val('website')) || !validUrl(val('logoUrl'))) {
      say('روابط الموقع والشعار يجب أن تبدأ بـ http:// أو https://', 'error');
      return;
    }

    const row = {
      category: val('category'),
      name: val('name'),
      region: val('region'),
      address: val('address'),
      public_phone: val('publicPhone'),
      public_whatsapp: val('publicWhatsapp') || null,
      website: val('website') || null,
      logo_url: val('logoUrl') || null,
      description: val('description') || null,
      services: val('services').split(/[،,]/).map((item) => item.trim()).filter(Boolean),
      contact_name: val('contactName'),
      contact_email: contactEmail,
      contact_phone: val('contactPhone'),
      staff_email: staffEmail,
      billing_contact_name: val('billingName') || null,
      billing_email: billingEmail || null,
      billing_whatsapp: val('billingWhatsapp') || null,
      notes: val('notes') || null
    };

    if (button) {
      button.disabled = true;
      button.textContent = 'جارٍ إرسال الطلب...';
    }
    say('جارٍ إرسال الطلب بأمان...', '');

    try {
      const response = await fetch(TABLE_URL, {
        method: 'POST',
        mode: 'cors',
        headers: {
          'apikey': SUPABASE_KEY,
          'Authorization': 'Bearer ' + SUPABASE_KEY,
          'Content-Type': 'application/json',
          'Prefer': 'return=minimal'
        },
        body: JSON.stringify(row)
      });

      if (!response.ok) {
        // Do not expose raw database details to public visitors.
        const detail = await response.text().catch(() => '');
        console.error('RAFIQ partner application rejected:', response.status, detail);
        if (response.status === 401 || response.status === 403) {
          say('تعذر التحقق من صلاحية الإرسال حالياً. يرجى التواصل مع إدارة RAFIQ.', 'error');
        } else if (response.status === 400 || response.status === 422) {
          say('تعذر قبول بعض البيانات. راجع الحقول المطلوبة ثم حاول مجدداً.', 'error');
        } else {
          say('تعذر إرسال الطلب حالياً. حاول بعد قليل أو تواصل مع إدارة RAFIQ.', 'error');
        }
        return;
      }

      form.reset();
      say('تم استلام طلبكم بنجاح. سيقوم فريق RAFIQ بمراجعته والتواصل مع المسؤول. لم يتم إنشاء حساب دخول بعد.', 'success');
    } catch (error) {
      console.error('RAFIQ partner application network error:', error);
      say('تعذر الاتصال بخدمة التسجيل. تحقق من الإنترنت وحاول مجدداً؛ لم يتم إرسال الطلب.', 'error');
    } finally {
      if (button) {
        button.disabled = false;
        button.textContent = originalButtonText;
      }
    }
  });
})();
