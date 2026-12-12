"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, Users, UserRound, Stethoscope, CalendarDays, ClipboardList,
  Star, Search, LayoutDashboard, LogOut, ArrowUpLeft, ShieldCheck,
  RefreshCw, Menu, X, Database, FlaskConical
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Profile = { id: string; full_name: string | null; phone: string | null; created_at: string };
type PatientRecord = { user_id: string; birth_date: string | null; gender: string | null; blood_type: string | null; profiles: { full_name: string | null; phone: string | null } | null };
type DemoPatient = { id: string; full_name: string; email: string; phone: string | null; birth_date: string | null; gender: string | null; blood_type: string | null; city_id: number | null; created_at: string };
type Doctor = { user_id: string; display_name: string; verification_status: string; years_experience: number; consultation_price: number };
type Appointment = { id: string; status: string; starts_at: string; price: number; patient_id: string; doctor_id: string };

const money = (value: number) => new Intl.NumberFormat("ar-LY", { maximumFractionDigits: 0 }).format(value) + " د.ل";
const countFormat = (value: number) => new Intl.NumberFormat("ar-LY").format(value);
const date = (value: string) => new Intl.DateTimeFormat("ar-LY", { day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
const statusLabel: Record<string, string> = { verified: "موثّق", pending: "قيد المراجعة", rejected: "مرفوض", confirmed: "مؤكد", pending_approval: "قيد الانتظار", completed: "مكتمل", cancelled: "ملغي", no_show: "لم يحضر" };

export default function AdminDashboard() {
  const supabase = useMemo(() => createClient(), []);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [demoPatients, setDemoPatients] = useState<DemoPatient[]>([]);
  const [realPatients, setRealPatients] = useState<PatientRecord[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [stats, setStats] = useState({ users: 0, patients: 0, doctors: 0, appointments: 0, pendingDoctors: 0, reviews: 0 });
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [signedInEmail, setSignedInEmail] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<"overview" | "patients" | "doctors" | "appointments">("overview");
  const [mobileNav, setMobileNav] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true); setError(""); setAccessDenied(false);
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) {
      setAccessDenied(true);
      setLoading(false);
      return;
    }
    setSignedInEmail(authData.user.email ?? "");
    const { data: adminRole, error: roleError } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", authData.user.id)
      .eq("role", "admin")
      .maybeSingle();
    if (roleError) {
      setError("تعذّر التحقق من صلاحيات الحساب: " + roleError.message);
      setLoading(false);
      return;
    }
    if (!adminRole) {
      setAccessDenied(true);
      setLoading(false);
      return;
    }
    const [profileRes, demoRes, realPatientRes, doctorRes, appointmentRes, userCount, patientCount, doctorCount, appointmentCount, pendingCount, reviewCount] = await Promise.all([
      supabase.from("profiles").select("id,full_name,phone,created_at").order("created_at", { ascending: false }).limit(8),
      supabase.from("admin_demo_patients").select("id,full_name,email,phone,birth_date,gender,blood_type,city_id,created_at").order("created_at", { ascending: false }),
      supabase.from("patients").select("user_id,birth_date,gender,blood_type,profiles!patients_user_id_fkey(full_name,phone)"),
      supabase.from("doctors").select("user_id,display_name,verification_status,years_experience,consultation_price").order("created_at", { ascending: false }).limit(8),
      supabase.from("appointments").select("id,status,starts_at,price,patient_id,doctor_id").order("created_at", { ascending: false }).limit(8),
      supabase.from("profiles").select("*", { count: "exact", head: true }),
      supabase.from("patients").select("*", { count: "exact", head: true }),
      supabase.from("doctors").select("*", { count: "exact", head: true }),
      supabase.from("appointments").select("*", { count: "exact", head: true }),
      supabase.from("doctors").select("*", { count: "exact", head: true }).eq("verification_status", "pending"),
      supabase.from("reviews").select("*", { count: "exact", head: true }),
    ]);
    const firstError = [profileRes, demoRes, realPatientRes, doctorRes, appointmentRes].find((r) => r.error)?.error;
    if (firstError) setError(firstError.message);
    setProfiles(profileRes.data ?? []);
    setDemoPatients(demoRes.data ?? []);
    setRealPatients((realPatientRes.data ?? []) as unknown as PatientRecord[]);
    setDoctors(doctorRes.data ?? []);
    setAppointments(appointmentRes.data ?? []);
    setStats({
      users: userCount.count ?? 0, patients: (patientCount.count ?? 0) + (demoRes.data?.length ?? 0),
      doctors: doctorCount.count ?? 0, appointments: appointmentCount.count ?? 0,
      pendingDoctors: pendingCount.count ?? 0, reviews: reviewCount.count ?? 0
    });
    setLoading(false);
  }, [supabase]);

  useEffect(() => { void loadDashboard(); }, [loadDashboard]);

  const filteredDemo = demoPatients.filter((p) => (p.full_name + " " + p.email + " " + (p.phone ?? "")).toLowerCase().includes(query.toLowerCase()));

  if (loading) return <main className="admin-shell" dir="rtl"><section className="admin-main"><div className="admin-content"><div className="admin-panel"><h2>جارٍ التحقق من صلاحيات الإدارة…</h2><p>يتم التحقق من الحساب قبل تحميل بيانات المنصة.</p></div></div></section></main>;
  if (accessDenied) return <main className="admin-shell" dir="rtl"><section className="admin-main"><div className="admin-content"><div className="admin-panel" style={{maxWidth: 620, margin: "10vh auto", padding: 32, textAlign: "center"}}><ShieldCheck size={42}/><h1>لا تملك صلاحية الوصول</h1><p>الحساب الحالي ليس حساب مدير في يشفين.</p><p dir="ltr">{signedInEmail || "لم يتم تسجيل الدخول"}</p><p>سجّل الخروج ثم ادخل باستخدام حساب الإدارة المعتمد: abdulathim@elqantri.ly</p><form action="/auth/signout" method="post"><button className="admin-refresh" type="submit">تسجيل الخروج</button></form></div></div></section></main>;
  const nav = [
    { id: "overview", label: "نظرة عامة", icon: LayoutDashboard },
    { id: "patients", label: "المرضى", icon: Users },
    { id: "doctors", label: "الأطباء", icon: Stethoscope },
    { id: "appointments", label: "المواعيد", icon: CalendarDays },
  ] as const;

  return <main className="admin-shell" dir="rtl">
    <aside className={`admin-sidebar ${mobileNav ? "admin-sidebar-open" : ""}`}>
      <div className="admin-brand"><span className="admin-brand-mark">ي</span><span><b>يشفين</b><small>لوحة الإدارة</small></span><button className="admin-mobile-close" onClick={() => setMobileNav(false)} aria-label="إغلاق القائمة"><X size={19}/></button></div>
      <div className="admin-side-label">القائمة الرئيسية</div>
      <nav className="admin-nav">{nav.map((item) => { const Icon = item.icon; return <button key={item.id} className={section === item.id ? "active" : ""} onClick={() => { setSection(item.id); setMobileNav(false); }}><Icon size={18}/>{item.label}{item.id === "doctors" && stats.pendingDoctors > 0 && <em>{stats.pendingDoctors}</em>}</button>; })}</nav>
      <div className="admin-side-spacer"/>
      <div className="admin-secure"><ShieldCheck size={17}/><span><b>جلسة إدارية آمنة</b><small>صلاحيات مدير النظام</small></span></div>
      <form action="/auth/signout" method="post"><button className="admin-logout"><LogOut size={17}/> تسجيل الخروج</button></form>
      <div className="admin-sidebar-foot">YASHFFIN · ADMIN</div>
    </aside>
    {mobileNav && <button className="admin-backdrop" onClick={() => setMobileNav(false)} aria-label="إغلاق القائمة"/>}
    <section className="admin-main">
      <header className="admin-topbar"><button className="admin-mobile-menu" onClick={() => setMobileNav(true)} aria-label="فتح القائمة"><Menu/></button><div className="admin-breadcrumb">يشفين <span>/</span> <b>{nav.find(n => n.id === section)?.label}</b></div><div className="admin-top-actions"><span className="admin-live"><i/> قاعدة البيانات متصلة</span><button className="admin-icon-btn" onClick={loadDashboard} title="تحديث البيانات"><RefreshCw size={17}/></button><span className="admin-user-avatar">م</span></div></header>
      <div className="admin-content">
        <div className="admin-heading"><div><span className="admin-eyebrow">مركز التحكم</span><h1>{section === "overview" ? "نظرة عامة" : nav.find(n => n.id === section)?.label}</h1><p>إدارة ومتابعة منصة يشفين من مكان واحد.</p></div><button className="admin-refresh" onClick={loadDashboard}><RefreshCw size={16}/> تحديث البيانات</button></div>
        {error && <div className="admin-alert"><Database size={17}/><span>تعذّر تحميل بعض البيانات: {error}. تحقق من سياسات RLS والصلاحيات.</span></div>}
        {section === "overview" && <>
          <div className="admin-welcome"><div><span>لوحة إدارة يشفين</span><h2>مرحباً بك في مركز التحكم</h2><p>هذه نظرة مباشرة على بيانات المنصة المسجلة في Supabase.</p><div className="admin-welcome-meta"><i/> يتم تحديث البيانات عند فتح الصفحة أو الضغط على تحديث</div></div><div className="admin-welcome-art"><Activity size={66}/><span/><span/></div></div>
          <div className="admin-stat-grid">
            <Stat icon={<Users/>} label="إجمالي الحسابات" value={countFormat(stats.users)} hint="ملفات المستخدمين المسجلة" tone="teal"/>
            <Stat icon={<UserRound/>} label="المرضى" value={countFormat(stats.patients)} hint="حقيقيون + سجلات تجريبية" tone="blue"/>
            <Stat icon={<Stethoscope/>} label="الأطباء" value={countFormat(stats.doctors)} hint={`${stats.pendingDoctors} طلب توثيق قيد المراجعة`} tone="purple"/>
            <Stat icon={<CalendarDays/>} label="المواعيد" value={countFormat(stats.appointments)} hint="جميع حالات الحجز" tone="orange"/>
          </div>
          <div className="admin-secondary-grid">
            <div className="admin-panel"><div className="admin-panel-head"><div><h3>آخر المستخدمين</h3><p>أحدث الحسابات المسجلة فعلياً</p></div><button onClick={() => setSection("patients")}>عرض الكل <ArrowUpLeft size={15}/></button></div>
              <div className="admin-table-wrap"><table><thead><tr><th>المستخدم</th><th>رقم الهاتف</th><th>تاريخ التسجيل</th></tr></thead><tbody>{profiles.map(p => <tr key={p.id}><td><span className="admin-person"><i>{(p.full_name || "م").slice(0,1)}</i><b>{p.full_name || "مستخدم بدون اسم"}</b></span></td><td>{p.phone || "—"}</td><td>{date(p.created_at)}</td></tr>)}{profiles.length === 0 && <tr><td colSpan={3} className="admin-empty">لا توجد حسابات لعرضها.</td></tr>}</tbody></table></div>
            </div>
            <div className="admin-panel"><div className="admin-panel-head"><div><h3>ملخص الخدمات</h3><p>حجم البيانات في الأقسام الرئيسية</p></div><span className="admin-panel-icon"><Activity size={18}/></span></div>
              <div className="admin-service-list"><Service icon={<ClipboardList/>} label="طلبات توثيق الأطباء" value={stats.pendingDoctors}/><Service icon={<Stethoscope/>} label="الأطباء المسجلون" value={stats.doctors}/><Service icon={<Star/>} label="تقييمات الأطباء" value={stats.reviews}/><Service icon={<CalendarDays/>} label="المواعيد" value={stats.appointments}/></div>
            </div>
          </div>
          <div className="admin-panel admin-panel-gap"><div className="admin-panel-head"><div><h3>طلبات توثيق الأطباء</h3><p>مراجعة حالة مقدمي الخدمة الطبية</p></div><button onClick={() => setSection("doctors")}>إدارة الأطباء <ArrowUpLeft size={15}/></button></div>
            <div className="admin-doctor-grid">{doctors.slice(0,4).map(d => <div className="admin-doctor-card" key={d.user_id}><span className="admin-doctor-avatar"><Stethoscope/></span><div className="admin-doctor-info"><b>{d.display_name}</b><small>{d.years_experience} سنوات خبرة · {money(Number(d.consultation_price))}</small></div><span className={`admin-status status-${d.verification_status}`}>{statusLabel[d.verification_status] || d.verification_status}</span></div>)}{doctors.length === 0 && <p className="admin-empty">لا توجد سجلات أطباء.</p>}</div>
          </div>
        </>}
        {section === "patients" && <><div className="admin-panel"><div className="admin-panel-head"><div><h3>المرضى المسجلون فعلياً</h3><p>ملفات المرضى المرتبطة بحسابات المصادقة الحقيقية.</p></div><span className="admin-count-pill">{realPatients.length} مريض</span></div><div className="admin-table-wrap"><table><thead><tr><th>المريض</th><th>الهاتف</th><th>تاريخ الميلاد</th><th>الجنس</th><th>فصيلة الدم</th></tr></thead><tbody>{realPatients.map(p => <tr key={p.user_id}><td><b>{p.profiles?.full_name || "مستخدم بدون اسم"}</b></td><td>{p.profiles?.phone || "—"}</td><td>{p.birth_date || "—"}</td><td>{p.gender === "male" ? "ذكر" : p.gender === "female" ? "أنثى" : "—"}</td><td>{p.blood_type || "—"}</td></tr>)}{realPatients.length === 0 && <tr><td colSpan={5} className="admin-empty">لا توجد ملفات مرضى حقيقية بعد.</td></tr>}</tbody></table></div></div><div className="admin-panel admin-panel-gap"><div className="admin-panel-head"><div><h3>سجلات مرضى تجريبية</h3><p>10 سجلات وهمية للاختبار — ليست حسابات دخول حقيقية.</p></div><span className="admin-demo-tag"><FlaskConical size={14}/> بيانات تطوير</span></div><div className="admin-search"><Search size={17}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="ابحث بالاسم أو البريد أو الهاتف..."/></div><div className="admin-table-wrap"><table><thead><tr><th>الاسم</th><th>البريد التجريبي</th><th>الهاتف</th><th>فصيلة الدم</th><th>الجنس</th></tr></thead><tbody>{filteredDemo.map(p => <tr key={p.id}><td><span className="admin-person"><i>{p.full_name.slice(0,1)}</i><b>{p.full_name}</b></span></td><td dir="ltr">{p.email}</td><td>{p.phone}</td><td><span className="admin-blood">{p.blood_type || "—"}</span></td><td>{p.gender === "male" ? "ذكر" : "أنثى"}</td></tr>)}{filteredDemo.length === 0 && <tr><td colSpan={5} className="admin-empty">لا توجد نتائج مطابقة.</td></tr>}</tbody></table></div><div className="admin-demo-note"><FlaskConical size={16}/> هذه السجلات محفوظة في جدول منفصل ولا تنشئ مستخدمين أو كلمات مرور في نظام المصادقة.</div></div></>}{section === "doctors" && <div className="admin-panel"><div className="admin-panel-head"><div><h3>الأطباء المسجلون</h3><p>بيانات مباشرة من جدول doctors</p></div><span className="admin-count-pill">{stats.doctors} طبيب</span></div><div className="admin-table-wrap"><table><thead><tr><th>الطبيب</th><th>سنوات الخبرة</th><th>سعر الاستشارة</th><th>حالة التوثيق</th></tr></thead><tbody>{doctors.map(d => <tr key={d.user_id}><td><b>{d.display_name}</b></td><td>{d.years_experience}</td><td>{money(Number(d.consultation_price))}</td><td><span className={`admin-status status-${d.verification_status}`}>{statusLabel[d.verification_status] || d.verification_status}</span></td></tr>)}{doctors.length === 0 && <tr><td colSpan={4} className="admin-empty">لا توجد سجلات أطباء.</td></tr>}</tbody></table></div></div>}
        {section === "appointments" && <div className="admin-panel"><div className="admin-panel-head"><div><h3>المواعيد</h3><p>بيانات مباشرة من جدول appointments</p></div><span className="admin-count-pill">{stats.appointments} موعد</span></div><div className="admin-table-wrap"><table><thead><tr><th>رقم الحجز</th><th>المريض</th><th>الطبيب</th><th>التاريخ</th><th>الحالة</th><th>السعر</th></tr></thead><tbody>{appointments.map(a => <tr key={a.id}><td dir="ltr">{a.id.slice(0,8)}</td><td>{a.patient_id.slice(0,8)}…</td><td>{a.doctor_id.slice(0,8)}…</td><td>{date(a.starts_at)}</td><td><span className={`admin-status status-${a.status}`}>{statusLabel[a.status] || a.status}</span></td><td>{money(Number(a.price))}</td></tr>)}{appointments.length === 0 && <tr><td colSpan={6} className="admin-empty"><CalendarDays size={24}/><b>لا توجد مواعيد حتى الآن</b><small>ستظهر الحجوزات هنا بمجرد أن يبدأ المرضى في حجز المواعيد.</small></td></tr>}</tbody></table></div></div>}
        <footer className="admin-footer"><span>يشفين © {new Date().getFullYear()}</span><span><ShieldCheck size={14}/> لوحة الإدارة · متصلة بقاعدة البيانات</span></footer>
      </div>
    </section>
  </main>;
}

function Stat({icon,label,value,hint,tone}:{icon:React.ReactNode;label:string;value:string;hint:string;tone:string}) {
  return <article className="admin-stat-card"><span className={`admin-stat-icon tone-${tone}`}>{icon}</span><div className="admin-stat-copy"><small>{label}</small><strong>{value}</strong><em>{hint}</em></div></article>;
}
function Service({icon,label,value}:{icon:React.ReactNode;label:string;value:number}) {
  return <div className="admin-service-row"><span>{icon}</span><b>{label}</b><strong>{value}</strong></div>;
}
