import Link from "next/link";
import { Activity } from "lucide-react";
export function Brand({light=false}:{light?:boolean}){
 return <Link href="/" className={`brand ${light?"brand-light":""}`} aria-label="يشفين - الرئيسية"><span className="brand-mark"><Activity size={23}/></span><span>يشفين<small>الرعاية أقرب إليك</small></span></Link>;
}