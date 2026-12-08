"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight, Search, MapPin, Stethoscope, Star, BadgeCheck,
  BriefcaseMedical, SlidersHorizontal, UserRound, HeartPulse,
  ChevronDown, ShieldCheck, Clock3
} from "lucide-react";
import { Brand } from "@/components/brand";
import { createClient } from "@/lib/supabase/client";

type Doctor = {
  user_id: string;
  display_name: string | null;
  specialty_id: number | null;
  city_id: number | null;
  years_experience: number | null;
  consultation_price: number | string | null;
  bio: string | null;
  rating_avg: number | string | null;
  rating_count: number | null;
  verification_status: string;
};
type Lookup = { id: number; name_ar: string };

export default function DoctorsPage() {
  const router = useRouter();
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [specialties, setSpecialties] = useState<Lookup[]>([]);
  const [cities, setCities] = useState<Lookup[]>([]);
  const [search, setSearch] = useState("");
  const [specialty, setSpecialty] = useState("all");
  const [city, setCity] = useState("all");
  const [loading, setLoading] = useState(true);
  const [accessReady, setAccessReady] = useState(false);
  const [error, setError] = useState("");

  const loadDoctors = useCallback(async () => {
    setLoading(true);
    setError("");
    const supabase = createClient();
    const [doctorResult, specialtyResult, cityResult] = await Promise.all([
      supabase.from("doctors")
        .select("user_id,display_name,specialty_id,city_id,years_experience,consultation_price,bio,rating_avg,rating_count,verification_status")
        .eq("verification_status", "verified")
        .order("rating_avg", { ascending: false }),
      supabase.from("specialties").select("id,name_ar").order("name_ar"),
      supabase.from("cities").select("id,name_ar").order("name_ar"),
    ]);

    if (doctorResult.error || specialtyResult.error || cityResult.error) {
      setError("تعذّر تحميل دليل الأطباء. تحقق من اتصالك ثم حاول مرة أخرى.");
      setLoading(false);
      return;
    }
    setDoctors((doctorResult.data ?? []) as Doctor[]);
    setSpecialties((specialtyResult.data ?? []) as Lookup[]);
    setCities((cityResult.data ?? []) as Lookup[]);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    const checkAccess = async () => {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!active) return;
      if (!user) { router.replace("/login"); return; }

      const { data: roleRows, error: roleError } = await supabase
        .from("user_roles").select("role").eq("user_id", user.id);
      if (!active) return;
      if (roleError) {
        setError("تعذّر التحقق من صلاحية الحساب. أعد تسجيل الدخول.");
        setLoading(false);
        return;
      }
      const roles = (roleRows ?? []).map((row: { role: string }) => row.role);
      if (roles.includes("admin")) { router.replace("/admin"); return; }
      if (roles.includes("doctor")) { router.replace("/doctor"); return; }
      if (!roles.includes("patient")) { router.replace("/login"); return; }
      setAccessReady(true);
    };
    checkAccess();
    return () => { active = false; };
  }, [router]);

  useEffect(() => {
    if (accessReady) loadDoctors();
  }, [accessReady, loadDoctors]);

  const specialtyNames = useMemo(
    () => new Map(specialties.map((item) => [item.id, item.name_ar])),
    [specialties]
  );
  const cityNames = useMemo(
    () => new Map(cities.map((item) => [item.id, item.name_ar])),
    [cities]
  );
  const filteredDoctors = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("ar");
    return doctors.filter((doctor) => {
      const name = (doctor.display_name ?? "").toLocaleLowerCase("ar");
      const specialtyName = (specialtyNames.get(doctor.specialty_id ?? -1) ?? "").toLocaleLowerCase("ar");
      const cityName = (cityNames.get(doctor.city_id ?? -1) ?? "").toLocaleLowerCase("ar");
      const matchesSearch = !term || name.includes(term) || specialtyName.includes(term) || cityName.includes(term);
      const matchesSpecialty = specialty === "all" || String(doctor.specialty_id) === specialty;
      const matchesCity = city === "all" || String(doctor.city_id) === city;
      return matchesSearch && matchesSpecialty && matchesCity;
    });
  }, [doctors, search, specialty, city, specialtyNames, cityNames]);

  const clearFilters = () => {
    setSearch("");
    setSpecialty("all");
    setCity("all");
  };

  return (
    <main className="doctors-page" dir="rtl">
      <header className="doctors-header">
        <div className="doctors-header-inner">
          <div className="doctors-brand"><Brand /></div>
          <div className="doctors-header-links">
            <span><ShieldCheck size={16} /> دليل الأطباء المعتمدين</span>
            <Link href="/dashboard">العودة إلى لوحة المريض <ArrowRight size={16} /></Link>
          </div>
        </div>
      </header>

      <section className="doctors-hero">
        <div className="doctors-container">
          <div className="doctors-hero-copy">
            <span className="doctors-eyebrow"><i /> اكتشف الرعاية المناسبة لك</span>
            <h1>اعثر على الطبيب<br /><em>الذي تحتاجه.</em></h1>
            <p>تصفّح الأطباء المعتمدين على منصة يشفين، وابحث حسب الاسم أو التخصص أو المدينة.</p>
          </div>
          <div className="doctors-hero-symbol"><div><Stethoscope size={66} /></div><span><HeartPulse size={20} /></span></div>
          <div className="doctors-hero-bottom">
            <span><BadgeCheck size={16} /> أطباء تم التحقق من حساباتهم</span>
            <span><Clock3 size={16} /> معلومات محدثة من المنصة</span>
          </div>
        </div>
      </section>

      <section className="doctors-content doctors-container">
        <div className="doctors-title-row">
          <div>
            <span className="doctors-section-kicker">دليل مقدمي الرعاية</span>
            <h2>الأطباء المتاحون</h2>
            <p>اختر الطبيب وفق احتياجك وموقعك.</p>
          </div>
          <div className="doctors-total"><b>{loading ? "—" : doctors.length}</b><span>طبيب معتمد</span></div>
        </div>

        <div className="doctors-filter-panel">
          <label className="doctors-search">
            <Search size={19} />
            <input value={search} onChange={(event) => setSearch(event.target.value)}
              placeholder="ابحث باسم الطبيب أو التخصص أو المدينة..." aria-label="البحث عن طبيب" />
          </label>
          <label className="doctors-select">
            <span>التخصص</span>
            <select value={specialty} onChange={(event) => setSpecialty(event.target.value)}>
              <option value="all">كل التخصصات</option>
              {specialties.map((item) => <option key={item.id} value={String(item.id)}>{item.name_ar}</option>)}
            </select>
            <ChevronDown size={15} />
          </label>
          <label className="doctors-select">
            <span>المدينة</span>
            <select value={city} onChange={(event) => setCity(event.target.value)}>
              <option value="all">كل المدن</option>
              {cities.map((item) => <option key={item.id} value={String(item.id)}>{item.name_ar}</option>)}
            </select>
            <ChevronDown size={15} />
          </label>
          <button type="button" className="doctors-clear" onClick={clearFilters}><SlidersHorizontal size={16} /> مسح الفلاتر</button>
        </div>

        <div className="doctors-results-line">
          <span>نتائج البحث</span>
          {!loading && <b>{filteredDoctors.length} طبيب</b>}
        </div>

        {error && <div className="doctors-error">{error}<button onClick={loadDoctors}>إعادة المحاولة</button></div>}
        {loading ? (
          <div className="doctors-grid">
            {[1, 2, 3, 4, 5, 6].map((item) => <div className="doctor-skeleton" key={item}><i /><span /><span /><span /></div>)}
          </div>
        ) : !error && filteredDoctors.length === 0 ? (
          <div className="doctors-empty">
            <span><Search size={30} /></span>
            <h3>{doctors.length === 0 ? "لا يوجد أطباء معتمدون حالياً" : "لم نعثر على نتائج مطابقة"}</h3>
            <p>{doctors.length === 0 ? "سيظهر الأطباء هنا بعد اعتماد ملفاتهم من إدارة المنصة." : "جرّب تغيير كلمات البحث أو إزالة بعض الفلاتر."}</p>
            <button type="button" onClick={clearFilters}>عرض جميع الأطباء</button>
          </div>
        ) : (
          <div className="doctors-grid">
            {filteredDoctors.map((doctor) => (
              <Link href={`/doctors/${doctor.user_id}`} className="patient-doctor-card doctor-card-link" key={doctor.user_id}>
                <div className="patient-doctor-card-top">
                  <div className="patient-doctor-avatar"><UserRound size={29} /></div>
                  <span className="patient-doctor-verified"><BadgeCheck size={14} /> معتمد</span>
                </div>
                <h3>{doctor.display_name || "طبيب يشفين"}</h3>
                <p className="patient-doctor-specialty">{specialtyNames.get(doctor.specialty_id ?? -1) || "تخصص طبي"}</p>
                <div className="patient-doctor-meta">
                  <span><MapPin size={15} /> {cityNames.get(doctor.city_id ?? -1) || "غير محدد"}</span>
                  <span><BriefcaseMedical size={15} /> {doctor.years_experience ?? 0} سنة خبرة</span>
                </div>
                {doctor.bio && <p className="patient-doctor-bio">{doctor.bio}</p>}
                <div className="patient-doctor-footer">
                  <div className="patient-doctor-rating">
                    <Star size={15} fill="currentColor" />
                    <b>{Number(doctor.rating_avg ?? 0).toFixed(1)}</b>
                    <small>({doctor.rating_count ?? 0} تقييم)</small>
                  </div>
                  <div className="patient-doctor-price">
                    <b>{doctor.consultation_price == null ? "—" : Number(doctor.consultation_price).toLocaleString("ar-LY") + " د.ل"}</b>
                    <small>سعر الاستشارة</small>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        <div className="doctors-disclaimer"><ShieldCheck size={17} /><p>تعرض يشفين الأطباء الذين اجتازوا التحقق من بياناتهم. لا تُعد المعلومات الظاهرة بديلاً عن التقييم الطبي المباشر في الحالات الطارئة.</p></div>
      </section>
      <footer className="doctors-footer"><div className="doctors-container"><Brand light /><span>© {new Date().getFullYear()} يشفين — الرعاية الصحية أقرب إليك.</span></div></footer>
    </main>
  );
}
