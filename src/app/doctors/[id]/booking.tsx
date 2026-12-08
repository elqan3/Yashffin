"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Clock3, LoaderCircle } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Availability = { weekday: number; start_time: string; end_time: string; slot_minutes: number };
type Props = { doctorId: string; price: number; availability: Availability[] };

const dayNames = ["الأحد","الإثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"];

function makeSlots(date: string, availability: Availability[]) {
  if (!date) return [];
  const weekday = new Date(`${date}T12:00:00`).getDay();
  const rows = availability.filter((row) => row.weekday === weekday);
  const slots: string[] = [];
  for (const row of rows) {
    const [startHour,startMinute] = row.start_time.slice(0,5).split(":").map(Number);
    const [endHour,endMinute] = row.end_time.slice(0,5).split(":").map(Number);
    let cursor = startHour * 60 + startMinute;
    const end = endHour * 60 + endMinute;
    while (cursor + row.slot_minutes <= end) {
      slots.push(`${String(Math.floor(cursor/60)).padStart(2,"0")}:${String(cursor%60).padStart(2,"0")}`);
      cursor += row.slot_minutes;
    }
  }
  return [...new Set(slots)].sort();
}

export function DoctorBooking({ doctorId, price, availability }: Props) {
  const router = useRouter();
  const [date,setDate] = useState("");
  const [time,setTime] = useState("");
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState("");
  const [success,setSuccess] = useState("");
  const minDate = new Date(Date.now() + 60_000).toLocaleDateString("en-CA");
  const slots = useMemo(() => makeSlots(date,availability),[date,availability]);

  async function submit() {
    setError(""); setSuccess("");
    if (!date || !time) { setError("اختر التاريخ والوقت أولاً."); return; }
    setLoading(true);
    try {
      const startsAt = new Date(`${date}T${time}:00+02:00`).toISOString();
      const supabase = createClient();
      const { data, error: bookingError } = await supabase.rpc("book_appointment", {
        p_doctor: doctorId,
        p_starts: startsAt,
      });
      if (bookingError) throw bookingError;
      setSuccess("تم إرسال طلب حجزك بنجاح. يمكنك متابعة حالة الموعد من لوحة المريض.");
      setTime("");
      router.refresh();
      if (data) router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر إنشاء الحجز. حاول مرة أخرى.");
    } finally { setLoading(false); }
  }

  return <div className="doctor-booking-content">
    <div className="doctor-booking-summary"><span><CalendarDays/> الحجز حسب جدول الطبيب</span><b>{price.toLocaleString("ar-LY")} د.ل <small>للاستشارة</small></b></div>
    <div className="doctor-booking-fields">
      <label>تاريخ الموعد<input type="date" min={minDate} value={date} onChange={(e)=>{setDate(e.target.value);setTime("");setError("");}}/></label>
      <label>الوقت<select value={time} onChange={(e)=>setTime(e.target.value)} disabled={!date || slots.length===0}><option value="">اختر الوقت</option>{slots.map(slot=><option value={slot} key={slot}>{slot}</option>)}</select></label>
    </div>
    {date && slots.length===0 && <p className="doctor-profile-muted">لا توجد مواعيد مسجلة لهذا اليوم. اختر يوماً آخر.</p>}
    {date && slots.length>0 && <p className="doctor-profile-muted"><Clock3 size={14}/> {dayNames[new Date(`${date}T12:00:00`).getDay()]} · {slots.length} مواعيد متاحة مبدئياً. يؤكد النظام توفر الموعد عند الحجز.</p>}
    {error && <p className="doctor-booking-error">{error}</p>}
    {success && <p className="doctor-booking-success">{success}</p>}
    <button className="doctor-action-primary doctor-book-submit" onClick={submit} disabled={loading || !date || !time}>{loading ? <><LoaderCircle className="doctor-spin"/> جارٍ إرسال الطلب...</> : "تأكيد طلب الحجز"}</button>
    <small className="doctor-booking-note">يُسجّل الموعد كطلب معلّق حتى تتم مراجعته وفق آلية المنصة.</small>
  </div>;
}
