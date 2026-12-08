"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  UserRound, Mail, LockKeyhole, Phone, ArrowLeft, ShieldCheck,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { createClient } from "@/lib/supabase/client";

type FormState = {
  firstName: string;
  fatherName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
};

function normalizeLibyanPhone(input: string): string {
  const digits = input
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)));
  const compact = digits.replace(/[\s()-]/g, "");

  let normalized = "";
  if (/^09[1-5]\d{7}$/.test(compact)) {
    normalized = `+218${compact.slice(1)}`;
  } else if (/^\+2189[1-5]\d{7}$/.test(compact)) {
    normalized = compact;
  } else {
    throw new Error("رقم الهاتف غير صالح. استخدم 091 أو 092 أو 093 أو 094 أو 095 متبوعة بسبعة أرقام.");
  }

  if (/^(\d)\1{6}$/.test(normalized.slice(-7))) {
    throw new Error("رقم الهاتف يبدو وهمياً. أدخل رقم هاتف حقيقياً.");
  }

  return normalized;
}

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState<FormState>({
    firstName: "", fatherName: "", lastName: "", email: "", phone: "", password: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  function update(e: React.ChangeEvent<HTMLInputElement>) {
    setForm((current) => ({ ...current, [e.target.name]: e.target.value }));
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const firstName = form.firstName.trim().replace(/\s+/g, " ");
      const fatherName = form.fatherName.trim().replace(/\s+/g, " ");
      const lastName = form.lastName.trim().replace(/\s+/g, " ");
      const email = form.email.trim().toLowerCase();
      const phone = normalizeLibyanPhone(form.phone);

      if (!firstName || !fatherName || !lastName) {
        throw new Error("يرجى إدخال الاسم الأول واسم الأب واللقب.");
      }

      const supabase = createClient();
      const { data, error: signupError } = await supabase.auth.signUp({
        email,
        password: form.password,
        options: {
          data: {
            first_name: firstName,
            father_name: fatherName,
            last_name: lastName,
            full_name: `${firstName} ${fatherName} ${lastName}`,
            phone,
            account_type: "patient",
          },
        },
      });

      if (signupError) {
        if (signupError.message.toLowerCase().includes("already registered")) {
          throw new Error("هذا البريد الإلكتروني مستخدم بالفعل.");
        }
        if (signupError.message.toLowerCase().includes("database error")) {
          throw new Error("رقم الهاتف أو الاسم الثلاثي مستخدم بالفعل، أو أن البيانات غير صالحة.");
        }
        throw signupError;
      }

      if (data.session) router.push("/dashboard");
      else setSuccess(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إنشاء الحساب حالياً.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="auth-shell">
      <aside className="auth-aside">
        <Brand light />
        <div className="auth-aside-content">
          <span className="section-kicker light-kicker">مرحباً بك في يشفين</span>
          <h1>رعايتك الصحية<br />تبدأ بخطوة.</h1>
          <p>أنشئ حسابك كمريض لتتمكن من استكشاف الأطباء وتنظيم مواعيدك ومعلوماتك الصحية.</p>
          <div className="auth-aside-foot"><ShieldCheck /> بياناتك الصحية تستحق الخصوصية</div>
        </div>
        <span className="auth-watermark">YASHFFIN</span>
      </aside>

      <section className="auth-main">
        <div className="auth-form-wrap">
          <Link href="/" className="back-home">العودة للرئيسية <ArrowLeft /></Link>
          <span className="section-kicker">حساب جديد</span>
          <h2>إنشاء حساب مريض</h2>
          <p className="auth-subtitle">أدخل بياناتك الأساسية للبدء.</p>

          {success ? (
            <div className="success-box">
              <ShieldCheck />
              <b>تحقق من بريدك الإلكتروني</b>
              <p>أرسلنا رابط تأكيد إلى بريدك. افتح الرسالة لتفعيل الحساب ثم سجّل الدخول.</p>
              <Link className="btn btn-primary" href="/login">الانتقال لتسجيل الدخول</Link>
            </div>
          ) : (
            <form onSubmit={submit} className="auth-form">
              <label htmlFor="firstName">الاسم الأول</label>
              <div className="field"><UserRound /><input id="firstName" name="firstName" value={form.firstName} onChange={update} placeholder="الاسم الأول" required autoComplete="given-name" /></div>

              <label htmlFor="fatherName">اسم الأب</label>
              <div className="field"><UserRound /><input id="fatherName" name="fatherName" value={form.fatherName} onChange={update} placeholder="اسم الأب" required /></div>

              <label htmlFor="lastName">اللقب</label>
              <div className="field"><UserRound /><input id="lastName" name="lastName" value={form.lastName} onChange={update} placeholder="اسم العائلة" required autoComplete="family-name" /></div>

              <label htmlFor="email">البريد الإلكتروني</label>
              <div className="field"><Mail /><input id="email" name="email" type="email" value={form.email} onChange={update} placeholder="name@example.com" required autoComplete="email" dir="ltr" /></div>

              <label htmlFor="phone">رقم الهاتف الليبي</label>
              <div className="field"><Phone /><input id="phone" name="phone" type="tel" value={form.phone} onChange={update} placeholder="0912345678 أو +218912345678" required autoComplete="tel" dir="ltr" /></div>
              <p className="auth-legal">الصيغة المقبولة: 091–095 متبوعة بسبعة أرقام، أو مع مفتاح ليبيا +218.</p>

              <label htmlFor="password">كلمة المرور</label>
              <div className="field"><LockKeyhole /><input id="password" name="password" type="password" value={form.password} onChange={update} placeholder="8 أحرف على الأقل" required minLength={8} autoComplete="new-password" /></div>

              {error && <p className="form-error">{error}</p>}
              <button className="btn btn-primary btn-full" disabled={loading}>
                {loading ? "جارٍ إنشاء الحساب..." : "إنشاء حساب المريض"} <ArrowLeft />
              </button>
              <p className="auth-legal">بإنشاء الحساب، أنت توافق على شروط الاستخدام وسياسة الخصوصية.</p>
            </form>
          )}

          <p className="auth-switch">لديك حساب بالفعل؟ <Link href="/login">تسجيل الدخول</Link></p>
          <div className="doctor-notice">
            <ShieldCheck />
            <span><b>هل أنت طبيب؟</b> حسابات الأطباء تُنشأ حصرياً من خلال إدارة يشفين بعد التواصل والتحقق من البيانات المهنية.</span>
          </div>
        </div>
      </section>
    </main>
  );
}
