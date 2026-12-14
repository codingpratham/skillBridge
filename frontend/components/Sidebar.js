"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, FileText, BarChart3, Map, ClipboardCheck, Building2 } from "lucide-react";

const links = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/resume", label: "Resume Analyzer", icon: FileText },
  { href: "/skills", label: "Skill Gap Analysis", icon: BarChart3 },
  { href: "/roadmap", label: "Learning Roadmap", icon: Map },
  { href: "/assessment", label: "Skill Assessment", icon: ClipboardCheck },
  { href: "/college", label: "College Analytics", icon: Building2 },
];

export default function Sidebar({ isAdmin = false }) {
  const path = usePathname();
  const visibleLinks = links.filter(({ href }) => href !== "/college" || isAdmin);
  return (
    <>
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white p-4 md:flex">
        <div className="mb-8 flex items-center gap-2 px-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-bold text-white">SB</div>
          <span className="text-lg font-semibold text-slate-900">SkillBridge AI</span>
        </div>
        <nav aria-label="Main navigation" className="flex flex-1 flex-col gap-1">
          {visibleLinks.map(({ href, label, icon: Icon }) => {
            const active = path === href;
            return (
              <Link key={href} href={href} aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50"}`}>
                <Icon size={18} /> {label}
              </Link>
            );
          })}
        </nav>
      </aside>
      <nav aria-label="Main navigation" className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white p-3 md:hidden">
        {visibleLinks.map(({ href, label, icon: Icon }) => {
          const active = path === href;
          return (
            <Link key={href} href={href} aria-current={active ? "page" : undefined}
              className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${
                active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-50"}`}>
              <Icon size={16} /> {label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
