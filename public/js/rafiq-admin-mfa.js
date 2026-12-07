/* RAFIQ admin-only TOTP gate. No secrets are stored in browser storage. */
(function () {
  "use strict";
  let inflight = null;
  let pendingChallenge = null;

  const byId = (id) => document.getElementById(id);
  const node = (tag, text, className) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (className) el.className = className;
    return el;
  };

  function setGate(box, visible) {
    if (!box) return;
    box.classList.toggle("hidden", !visible);
    box.setAttribute("aria-live", "polite");
  }

  function renderError(box, message) {
    box.replaceChildren();
    box.append(node("h2", "التحقق الأمني لحساب الإدارة"));
    box.append(node("p", message, "err"));
    setGate(box, true);
  }

  async function showCodeForm(db, box, factorId, challengeId, title, qrCode, secret) {
    box.replaceChildren();
    box.append(node("h2", "التحقق بخطوتين مطلوب لدخول الإدارة"));
    box.append(node("p", title));
    if (qrCode) {
      if (typeof qrCode !== "string" || !qrCode.startsWith("data:image/svg+xml")) {
        renderError(box, "تعذر عرض رمز المصادقة. أعد المحاولة أو تواصل مع إدارة المشروع.");
        return;
      }
      const img = node("img");
      img.src = qrCode;
      img.alt = "رمز إعداد تطبيق المصادقة";
      img.width = 220;
      img.height = 220;
      img.style.cssText = "display:block;max-width:100%;height:auto;margin:12px auto;background:#fff;padding:8px;border-radius:10px";
      box.append(img);
    }
    if (secret) {
      const label = node("p", "المفتاح اليدوي البديل (لا تشاركه مع أحد):");
      const code = node("code", secret);
      code.style.cssText = "display:block;direction:ltr;word-break:break-all;padding:10px;background:#f3f8f5;border-radius:8px";
      box.append(label, code);
    }
    box.append(node("p", "افتح تطبيق مصادقة مثل Google Authenticator أو Aegis، ثم أدخل الرمز المكوّن من 6 أرقام."));
    const form = node("form");
    const input = node("input");
    input.type = "text";
    input.inputMode = "numeric";
    input.autocomplete = "one-time-code";
    input.maxLength = 6;
    input.pattern = "[0-9]{6}";
    input.placeholder = "000000";
    input.setAttribute("aria-label", "رمز التحقق المكوّن من ستة أرقام");
    input.required = true;
    input.style.cssText = "display:block;width:100%;max-width:260px;padding:12px;margin:8px 0;border:1px solid #9ab8a8;border-radius:9px;font-size:22px;letter-spacing:6px;text-align:center";
    const submit = node("button", "تأكيد الرمز وفتح لوحة الإدارة", "btn");
    submit.type = "submit";
    const feedback = node("p", "");
    feedback.setAttribute("role", "status");
    form.append(input, submit, feedback);
    box.append(form);
    const logout = node("button", "إلغاء وتسجيل الخروج", "btn alt");
    logout.type = "button";
    logout.style.marginTop = "10px";
    logout.addEventListener("click", async () => {
      await db.auth.signOut();
      window.location.reload();
    });
    box.append(logout);
    setGate(box, true);
    input.focus();
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const code = input.value.replace(/\D/g, "");
      if (!/^\d{6}$/.test(code)) {
        feedback.textContent = "أدخل رمزاً صحيحاً من 6 أرقام.";
        return;
      }
      submit.disabled = true;
      feedback.textContent = "جارٍ التحقق…";
      const { error } = await db.auth.mfa.verify({ factorId, challengeId, code });
      if (error) {
        feedback.textContent = "لم يُقبل الرمز. تحقق من ساعة الهاتف وحاول مجدداً.";
        submit.disabled = false;
        input.select();
        return;
      }
      pendingChallenge = null;
      await db.auth.refreshSession();
      setGate(box, false);
      const passed = await ensure(db, { containerId: box.id, loginContainerId: null });
      if (!passed) feedback.textContent = "تعذر إكمال التحقق. أعد تحميل الصفحة وحاول مرة أخرى.";
      else window.dispatchEvent(new CustomEvent("rafiq-admin-mfa-verified"));
    });
  }

  async function ensure(db, options) {
    if (inflight) return inflight;
    inflight = (async () => {
      const box = byId(options.containerId);
      const login = options.loginContainerId ? byId(options.loginContainerId) : null;
      const { data: userData, error: userError } = await db.auth.getUser();
      const user = userData && userData.user;
      if (userError || !user) {
        setGate(box, false);
        if (login) login.classList.remove("hidden");
        return false;
      }
      const { data: profile, error: profileError } = await db
        .from("profiles")
        .select("role,status")
        .eq("id", user.id)
        .maybeSingle();
      if (profileError) {
        renderError(box, "تعذر التحقق من صلاحية حساب الإدارة.");
        return false;
      }
      if (!profile || profile.role !== "admin" || profile.status !== "active") {
        await db.auth.signOut();
        if (login) login.classList.remove("hidden");
        renderError(box, "هذا الحساب ليس حساب مدير نشطاً. تم إنهاء الجلسة.");
        return false;
      }
      if (login) login.classList.add("hidden");

      const { data: aalData, error: aalError } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalError || !aalData) {
        renderError(box, "تعذر قراءة مستوى التحقق الأمني من Supabase Auth.");
        return false;
      }
      if (aalData.currentLevel === "aal2") {
        if (box) box.replaceChildren();
        setGate(box, false);
        return true;
      }

      const { data: factorData, error: factorError } = await db.auth.mfa.listFactors();
      if (factorError || !factorData) {
        renderError(box, "تعذر قراءة عوامل المصادقة. تحقق من إعدادات MFA في Supabase.");
        return false;
      }
      const verified = (factorData.totp || []).filter((factor) => factor.status === "verified");
      if (verified.length) {
        const factor = verified[0];
        let challengeId;
        if (pendingChallenge && pendingChallenge.factorId === factor.id) {
          challengeId = pendingChallenge.challengeId;
        } else {
          const { data: challengeData, error: challengeError } = await db.auth.mfa.challenge({ factorId: factor.id });
          if (challengeError || !challengeData) {
            renderError(box, "تعذر بدء تحدي المصادقة. سجّل الخروج ثم حاول مجدداً.");
            return false;
          }
          challengeId = challengeData.id;
          pendingChallenge = { factorId: factor.id, challengeId };
        }
        await showCodeForm(db, box, factor.id, challengeId, "أدخل الرمز الحالي من تطبيق المصادقة المرتبط بحساب المدير.", null, null);
        return false;
      }

      // Remove only unfinished, unverified TOTP setup attempts; never remove a verified factor.
      for (const factor of (factorData.totp || []).filter((item) => item.status !== "verified")) {
        const { error } = await db.auth.mfa.unenroll({ factorId: factor.id });
        if (error) {
          renderError(box, "يوجد إعداد مصادقة غير مكتمل وتعذر إعادة تهيئته. افتح إعدادات MFA في Supabase لإكماله أو إزالته.");
          return false;
        }
      }
      let { data: enrollment, error: enrollError } = await db.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "RAFIQ Admin"
      });

      // A stale factor can remain registered even when listFactors() does not
      // return it. If Supabase rejects the fixed friendly name, retry once with
      // a unique recovery label instead of trapping the administrator in a loop.
      if (enrollError && (
        enrollError.code === "mfa_factor_name_conflict" ||
        /friendly name.*already exists/i.test(enrollError.message || "")
      )) {
        const suffix = (window.crypto && typeof window.crypto.randomUUID === "function")
          ? window.crypto.randomUUID().slice(0, 8)
          : String(Date.now());
        ({ data: enrollment, error: enrollError } = await db.auth.mfa.enroll({
          factorType: "totp",
          friendlyName: "RAFIQ Admin Recovery " + suffix
        }));
      }

      if (enrollError || !enrollment || !enrollment.id || !enrollment.totp) {
        const detail = enrollError && enrollError.code === "mfa_totp_enroll_not_enabled"
          ? "تسجيل عامل TOTP غير مفعّل في إعدادات Supabase Auth. لا تحذف عوامل المصادقة؛ يلزم تفعيل Enrollment لـ TOTP."
          : "تعذر إنشاء عامل تحقق جديد. لم تُحذف عوامل المصادقة الموجودة. أعد المحاولة مرة واحدة، وإذا استمر الخطأ أرسل نصه للدعم.";
        renderError(box, detail);
        return false;
      }
      const { data: challengeData, error: challengeError } = await db.auth.mfa.challenge({ factorId: enrollment.id });
      if (challengeError || !challengeData) {
        renderError(box, "تم إنشاء إعداد المصادقة لكن تعذر بدء التحقق. أعد المحاولة.");
        return false;
      }
      await showCodeForm(
        db,
        box,
        enrollment.id,
        challengeData.id,
        "هذه خطوة إعداد أول مرة. امسح الرمز بتطبيق المصادقة، ثم أدخل الرمز الحالي لتفعيل الحماية.",
        enrollment.totp.qr_code,
        enrollment.totp.secret
      );
      return false;
    })();
    try {
      return await inflight;
    } finally {
      inflight = null;
    }
  }

  window.RAFIQAdminMFA = { ensure };
})();