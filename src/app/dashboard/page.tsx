import Link from "next/link";
import {redirect} from "next/navigation";
import {CalendarDays,FileHeart,Search,Clock3,ArrowLeft,UserRound,Bell,LogOut} from "lucide-react";
import {getSessionRole} from "@/lib/auth";
import {Brand} from "@/components/brand";
export default async function PatientDashboard(){
 const {user,role}=await getSessionRole();if(!user)redirect("/login");if(role==="doctor")redirect("/doctor");if(role==="admin")redirect("/admin");
 const name=(user.user_metadata?.full_name as string)||user.email?.split("@")[0]||"مستخدم يشفين";
 return <main className="dashboard-shell"><aside className="sidebar"><Brand/><div className="side-profile"><span className="avatar"><UserRound/></span><div><b>{name}</b><small>حساب مريض</small></div></div><nav className="side-nav"><a className="active"><CalendarDays/> نظرة عامة</a><a><FileHeart/> ملفي الطبي</a><a><Clock3/> مواعيدي</a><a><Bell/> الإشعارات</a></nav><form action="/auth/signout" method="post"><button className="side-logout"><LogOut/> تسجيل الخروج</button></form></aside>
 <section className="dashboard-main"><header className="dash-top"><div><small>مساحة المريض</small><h1>مرحباً، {name}</h1><p>من هنا يمكنك متابعة رحلتك الصحية.</p></div><span className="dash-date">يشفين · الرعاية أقرب إليك</span></header>
 <div className="welcome-panel"><div><span className="section-kicker light-kicker">ابدأ من هنا</span><h2>ابحث عن الطبيب المناسب لك.</h2><p>استكشف التخصصات الطبية وتعرّف على الأطباء المتاحين عبر المنصة.</p><Link href="/doctors" className="btn btn-white">استكشاف الأطباء <ArrowLeft/></Link></div><div className="welcome-art"><Search size={76}/></div></div>
 <div className="dash-section-title"><div><h2>خدماتك الصحية</h2><p>الوصول السريع إلى أهم أقسام حسابك.</p></div></div><div className="dash-cards"><Link href="/doctors" className="dash-card"><span><Search/></span><h3>البحث عن طبيب</h3><p>اكتشف الأطباء حسب التخصص.</p><ArrowLeft className="dash-arrow"/></Link><div className="dash-card"><span><CalendarDays/></span><h3>مواعيدي</h3><p>ستظهر حجوزاتك هنا بعد إتمامها.</p><small className="empty-tag">لا توجد مواعيد بعد</small></div><div className="dash-card"><span><FileHeart/></span><h3>ملفي الطبي</h3><p>مكان مركزي لمعلوماتك ومرفقاتك الطبية.</p><small className="empty-tag">لا توجد ملفات مضافة</small></div></div>
 <div className="notice-panel"><Bell/><div><b>نسخة أولية</b><p>سيتم ربط المواعيد والملفات الطبية بالبيانات الفعلية عند استكمال تدفق الخدمات.</p></div></div></section></main>;
}