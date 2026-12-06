import { Bell } from "lucide-react";

export default function Navbar({ name = "Alex" }) {
  return (
    <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 lg:px-8">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Welcome back, {name}</h1>
        <p className="text-sm text-slate-500">Here is where you stand today.</p>
      </div>
      <div className="flex items-center gap-3">
        <button aria-label="Notifications" className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-slate-50"><Bell size={18} /></button>
        <div className="grid h-9 w-9 place-items-center rounded-full bg-violet-100 text-sm font-semibold text-violet-700">{name[0]}</div>
      </div>
    </header>
  );
}
