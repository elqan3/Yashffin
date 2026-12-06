import {redirect} from "next/navigation";
import {getSessionRole} from "@/lib/auth";
export default async function AdminPlaceholder(){const {user,role}=await getSessionRole();if(!user)redirect("/login");if(role!=="admin")redirect("/dashboard");return <main className="simple-page"><h1>إدارة يشفين</h1><p>مساحة الإدارة قيد التطوير. إنشاء حسابات الأطباء سيكون من هنا لاحقاً.</p></main>}