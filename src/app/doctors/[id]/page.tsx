import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  ArrowRight, BadgeCheck, BriefcaseMedical, CalendarDays, Clock3,
  MapPin, Phone, ShieldCheck, Star, Stethoscope, UserRound
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { Brand } from "@/components/brand";
import { DoctorBooking } from "./booking";

type Props = { params: Promise<{ id: string }> };

const weekdays = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

export default async function DoctorProfilePage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", user.id);
  const roleNames = (roles ?? []).map((item) => item.role);
  if (roleNames.includes("admin")) redirect("/admin");
  if (roleNames.includes("doctor")) redirect("/doctor");
  if (!roleNames.includes("patient")) redirect("/login");

  const { data: doctor } = await supabase
    .from("doctors")
    .select("user_id,display_name,specialty_id,city_id,years_experience,consultation_price,bio,rating_avg,rating_count,verification_status,contact_phone")
    .eq("user_id", id)
    .eq("verification_status", "verified")
    .maybeSingle();

  if (!doctor) notFound();

  const [specialtyResult, cityResult, availabilityResult, reviewsResult] = await Promise.all([
    supabase.from("specialties").select("name_ar").eq("id", doctor.specialty_id).maybeSingle(),
    supabase.from("cities").select("name_ar").eq("id", doctor.city_id).maybeSingle(),
    supabase.from("availability").select("weekday,start_time,end_time,slot_minutes").eq("doctor_id", id).order("weekday"),
    supabase.from("reviews").select("rating,comment,created_at").eq("doctor_id", id).order("created_at", { ascending: false }).limit(6),
  ]);

  const availability = availabilityResult.data ?? [];
  const reviews = reviewsResult.data ?? [];
  const phone = doctor.contact_phone?.replace(/[^+\d]/g, "") || "";

  return (
    <main className="doctor-profile-page" dir="rtl">
      <header className="doctors-header">
        <div className="doctors-header-inner">
          <Brand />
          <div className="doctors-header-links">
            <span><ShieldCheck size={16}/> ملف طبي موثّق</span>
            <Link href="/doctors"><ArrowRight size={16}/> العودة إلى دليل الأطباء</Link>
          </div>
        </div>
      </header>

      <section className="doctor-profile-hero">
        <div className="doctor-profile-container">
          <div className="doctor-profile-identity">
            <div className="doctor-profile-avatar"><UserRound size={54}/></div>
            <div className="doctor-profile-name">
              <span className="doctor-profile-verified"><BadgeCheck size={15}/> طبيب معتمد من يشفين</span>
              <h1>{doctor.display_name || "طبيب يشفين"}</h1>
              <p>{specialtyResult.data?.name_ar || "تخصص طبي"} <span>•</span> {cityResult.data?.name_ar || "المدينة غير محددة"}</p>
              <div className="doctor-profile-rating"><Star size={17} fill="currentColor"/><b>{Number(doctor.rating_avg ?? 0).toFixed(1)}</b><span>({doctor.rating_count ?? 0} تقييم)</span></div>
            </div>
          </div>
          <div className="doctor-profile-actions">
            {phone ? <a className="doctor-action-secondary" href={`tel:${phone}`}><Phone size={17}/> اتصل بالطبيب</a> : <button className="doctor-action-secondary" disabled title="لم يضف الطبيب رقم تواصل عاماً بعد"><Phone size={17}/> التواصل غير متاح</button>}
            <a className="doctor-action-primary" href="#booking"><CalendarDays size={17}/> حجز موعد</a>
          </div>
        </div>
      </section>

      <div className="doctor-profile-container doctor-profile-layout">
        <div className="doctor-profile-main">
          <section className="doctor-profile-panel">
            <div className="doctor-panel-heading"><span><UserRound size={18}/></span><div><h2>نبذة عن الطبيب</h2><p>تعرف على الطبيب وخبرته المهنية</p></div></div>
            <p className="doctor-profile-bio">{doctor.bio?.trim() || "لم يضف الطبيب نبذة تعريفية حتى الآن. يمكنك الاطلاع على تخصصه وخبرته ومواعيد عمله من هذه الصفحة."}</p>
            <div className="doctor-profile-stats">
              <div><BriefcaseMedical/><b>{doctor.years_experience ?? 0}</b><span>سنوات الخبرة</span></div>
              <div><Star/><b>{Number(doctor.rating_avg ?? 0).toFixed(1)}</b><span>التقييم</span></div>
              <div><CalendarDays/><b>{doctor.rating_count ?? 0}</b><span>عدد التقييمات</span></div>
            </div>
          </section>

          <section className="doctor-profile-panel">
            <div className="doctor-panel-heading"><span><Clock3 size={18}/></span><div><h2>أوقات العمل</h2><p>المواعيد الأسبوعية المسجلة لدى الطبيب</p></div></div>
            {availability.length ? <div className="doctor-hours-list">{availability.map((slot) => <div key={slot.weekday}><b>{weekdays[slot.weekday]}</b><span>{String(slot.start_time).slice(0,5)} – {String(slot.end_time).slice(0,5)}</span><small>{slot.slot_minutes} دقيقة للموعد</small></div>)}</div> : <p className="doctor-profile-muted">لم يحدد الطبيب أوقات استقبال بعد.</p>}
          </section>

          <section className="doctor-profile-panel">
            <div className="doctor-panel-heading"><span><Star size={18}/></span><div><h2>آراء المرضى</h2><p>تقييمات مرتبطة بمواعيد مكتملة</p></div></div>
            {reviews.length ? <div className="doctor-review-list">{reviews.map((review, index) => <article key={index}><div><span className="doctor-review-stars">{"★".repeat(review.rating)}{"☆".repeat(5-review.rating)}</span><time>{new Date(review.created_at).toLocaleDateString("ar-LY")}</time></div><p>{review.comment || "تقييم بدون تعليق."}</p></article>)}</div> : <p className="doctor-profile-muted">لا توجد تقييمات منشورة لهذا الطبيب حتى الآن.</p>}
          </section>
        </div>

        <aside className="doctor-profile-sidebar">
          <section className="doctor-profile-panel doctor-price-panel">
            <span className="doctor-sidebar-kicker">تكلفة الاستشارة</span>
            <strong>{Number(doctor.consultation_price ?? 0).toLocaleString("ar-LY")} <small>د.ل</small></strong>
            <p>السعر المحدد من الطبيب للاستشارة الواحدة.</p>
            <a href="#booking" className="doctor-action-primary doctor-action-full"><CalendarDays size={17}/> احجز موعدك الآن</a>
          </section>
          <section className="doctor-profile-panel doctor-location-panel">
            <div className="doctor-panel-heading"><span><MapPin size={18}/></span><div><h2>معلومات الطبيب</h2><p>بيانات الملف المهني</p></div></div>
            <div className="doctor-info-row"><span>التخصص</span><b>{specialtyResult.data?.name_ar || "غير محدد"}</b></div>
            <div className="doctor-info-row"><span>المدينة</span><b>{cityResult.data?.name_ar || "غير محددة"}</b></div>
            <div className="doctor-info-row"><span>حالة التوثيق</span><b className="doctor-verified-label"><BadgeCheck size={14}/> معتمد</b></div>
          </section>
          <section className="doctor-profile-trust"><ShieldCheck/><b>ملف موثّق</b><p>يظهر هذا الملف ضمن دليل الأطباء بعد اعتماد الحساب من إدارة يشفين.</p></section>
        </aside>

        <section id="booking" className="doctor-profile-panel doctor-booking-panel">
          <div className="doctor-panel-heading"><span><CalendarDays size={18}/></span><div><h2>احجز موعداً مع الطبيب</h2><p>اختر يوماً ووقتاً من المواعيد المتاحة</p></div></div>
          <DoctorBooking doctorId={doctor.user_id} price={Number(doctor.consultation_price ?? 0)} availability={availability}/>
        </section>
      </div>
      <footer className="doctors-footer"><div className="doctors-container"><Brand light/><span>© {new Date().getFullYear()} يشفين — الرعاية الصحية أقرب إليك.</span></div></footer>
    </main>
  );
}
