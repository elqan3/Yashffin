import type { Metadata } from "next";
import "./globals.css";
export const metadata:Metadata={title:"يشفين | الرعاية الصحية أقرب إليك",description:"منصة الطب الاتصالي التي تقرّب المرضى من الأطباء والاستشاريين في ليبيا.",applicationName:"يشفين"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="ar" dir="rtl"><body>{children}</body></html>}