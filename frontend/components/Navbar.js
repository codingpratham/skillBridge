import { LogOut } from "lucide-react";

export default function Navbar({ name, onLogout, isLoggingOut }) {
  return (
    <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4 lg:px-8">
      <div>
        <h1 className="text-lg font-semibold text-slate-900">Welcome back, {name?.split(" ")[0] || "there"}</h1>
        <p className="text-sm text-slate-500">Your learning progress, in one place.</p>
      </div>
      <button onClick={onLogout} disabled={isLoggingOut}
        className="flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-60">
        <LogOut size={16} />
        {isLoggingOut ? "Signing out..." : "Sign out"}
      </button>
    </header>
  );
}
