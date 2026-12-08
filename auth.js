/* فاضل - الحسابات (Supabase Auth)
   الملف ده فيه كل حاجة ليها علاقة بتسجيل الدخول والخروج.
   الجلسة بتتحفظ في المتصفح، و supabase-js بيرجّعها لوحده في كل صفحة. */

// بنجيب المستخدم الحالي، أو null لو مفيش حد مسجل
async function getSessionUser() {
  const { data, error } = await db.auth.getSession();
  if (error || !data.session) return null;
  return data.session.user;
}

// حساب جديد
async function signUpUser(email, password) {
  const { data, error } = await db.auth.signUp({ email: email, password: password });

  if (error) return { error: authErrorText(error) };

  // لو المشروع فيه "تأكيد الإيميل" شغال، مش بيرجع جلسة على طول
  if (!data.session) return { needsConfirm: true };

  return { user: data.user };
}

// تسجيل دخول
async function signInUser(email, password) {
  const { data, error } = await db.auth.signInWithPassword({ email: email, password: password });

  if (error) return { error: authErrorText(error) };

  return { user: data.user };
}

// تسجيل خروج
async function signOutUser() {
  await db.auth.signOut();
}

// بنترجم أكواد أخطاء Supabase لعربي مفهوم للمستخدم
function authErrorText(error) {
  const code = error.code || "";

  if (code === "invalid_credentials") return "الإيميل أو الباسورد غلط.";
  if (code === "email_not_confirmed") return "لازم تأكد إيميلك الأول من اللينك اللي اتبعتلك.";
  if (code === "user_already_exists" || code === "email_exists") return "الإيميل ده متسجل قبل كده، جرّب تدخل بيه.";
  if (code === "weak_password") return "الباسورد ضعيف، خليه 8 حروف أو أكتر.";
  if (code === "email_address_invalid") return "الإيميل ده مش صحيح.";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit") {
    return "حاولنا كتير في وقت قصير، استنى شوية وجرّب تاني.";
  }

  return error.message || "حصلت مشكلة، جرّب تاني.";
}
