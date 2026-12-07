/* RAFIQ admin gate: email/password or Google sign-in; no mandatory TOTP on phone.
   Admin authorization remains enforced by the active-admin profile check and public.is_admin(). */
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
