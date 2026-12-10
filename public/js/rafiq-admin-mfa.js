/* RAFIQ admin gate: Google OAuth only. Database authorization independently enforces
   Google-linked identity + OAuth session + active admin profile. No browser-stored secrets. */
(function () {
  "use strict";

  const byId = (id) => document.getElementById(id);

  function showError(box, message) {
    if (!box) return;
    box.replaceChildren();
    const heading = document.createElement("h2");
    heading.textContent = "التحقق من صلاحية حساب الإدارة";
    const paragraph = document.createElement("p");
    paragraph.className = "err";
    paragraph.textContent = message;
    box.append(heading, paragraph);
    box.classList.remove("hidden");
    box.setAttribute("aria-live", "polite");
  }

  async function ensure(db, options) {
    const box = byId(options && options.containerId);
    const login = options && options.loginContainerId ? byId(options.loginContainerId) : null;
    const { data: userData, error: userError } = await db.auth.getUser();
    const user = userData && userData.user;

    if (userError || !user) {
      if (box) {
        box.replaceChildren();
        box.classList.add("hidden");
      }
      if (login) login.classList.remove("hidden");
      return false;
    }

    const { data: claimsData, error: claimsError } = await db.auth.getClaims();
    const claims = claimsData && claimsData.claims;
    const providers = claims && claims.app_metadata && Array.isArray(claims.app_metadata.providers)
      ? claims.app_metadata.providers : [];
    const methods = claims && Array.isArray(claims.amr) ? claims.amr : [];
    const googleOAuthSession = !claimsError && providers.includes("google") &&
      methods.some((item) => item && item.method === "oauth");

    if (!googleOAuthSession) {
      await db.auth.signOut();
      if (login) login.classList.remove("hidden");
      showError(box, "يجب الدخول باستخدام حساب Google المصرّح به. تم إنهاء الجلسة.");
      return false;
    }

    const { data: profile, error: profileError } = await db
      .from("profiles")
      .select("role,status")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      showError(box, "تعذر التحقق من صلاحية حساب الإدارة. أعد المحاولة.");
      return false;
    }

    if (!profile || profile.role !== "admin" || profile.status !== "active") {
      await db.auth.signOut();
      if (login) login.classList.remove("hidden");
      showError(box, "هذا الحساب ليس حساب مدير نشطاً. تم إنهاء الجلسة.");
      return false;
    }

    if (box) {
      box.replaceChildren();
      box.classList.add("hidden");
    }
    return true;
  }

  window.RAFIQAdminMFA = { ensure };
})();
