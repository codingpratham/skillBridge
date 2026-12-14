"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getApiError, getCollegeAnalytics, login, register } from "@/services/api";

export default function AuthForm({ mode }) {
  const router = useRouter();
  const isAdminLogin = mode === "admin";
  const isLogin = mode === "login" || isAdminLogin;
  const [form, setForm] = useState({ name: "", email: "", password: "", accountType: "STUDENT", institutionName: "", institutionCode: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [continueToSetup, setContinueToSetup] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const { data } = await (isLogin ? login(form) : register({
        fullName: form.name,
        email: form.email,
        password: form.password,
        accountType: form.accountType,
        ...(form.accountType === "ADMIN" ? {
          institutionName: form.institutionName,
          institutionCode: form.institutionCode,
        } : {}),
      }));
      localStorage.setItem("token", data.token);
      if (isAdminLogin) {
        try {
          await getCollegeAnalytics();
        } catch {
          localStorage.removeItem("token");
          throw new Error("This account does not have college administrator access.");
        }
        router.push("/college");
        return;
      }
      router.push(data.accountType === "ADMIN" ? "/college" : "/dashboard");
    } catch (requestError) {
      setError(requestError.message === "This account does not have college administrator access."
        ? requestError.message
        : getApiError(requestError, "Authentication failed. Please try again."));
      if (!isLogin && localStorage.getItem("token")) setContinueToSetup(true);
    } finally {
      setSubmitting(false);
    }
  };

  const input = "w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none";
  return (
    <main className="grid min-h-screen md:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-indigo-600 to-violet-700 p-12 text-white md:flex">
        <span className="text-xl font-semibold">SkillBridge AI</span>
        <div>
          <h2 className="text-4xl font-bold leading-tight">See how ready you are for the job you want.</h2>
          <p className="mt-4 max-w-md text-indigo-100">Upload your resume, compare it with industry needs, and follow a clear plan to close the gap.</p>
        </div>
        <span className="text-sm text-indigo-200">Built for students and placement teams</span>
      </div>
      <div className="grid place-items-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <h1 className="text-2xl font-bold text-slate-900">{isAdminLogin ? "College administrator sign in" : isLogin ? "Log in" : "Create your account"}</h1>
          {!isLogin && <input className={input} placeholder="Full name" value={form.name} onChange={set("name")} required />}
          {!isLogin && <select className={input} value={form.accountType} onChange={set("accountType")}>
            <option value="STUDENT">Student account</option>
            <option value="ADMIN">College administrator account</option>
          </select>}
          {!isLogin && form.accountType === "ADMIN" && <>
            <input className={input} placeholder="Institution name" value={form.institutionName} onChange={set("institutionName")} required minLength={2} maxLength={160} />
            <input className={input} placeholder="Institution code (letters, numbers, - or _)" value={form.institutionCode} onChange={set("institutionCode")} required minLength={2} maxLength={40} pattern="[A-Za-z0-9][A-Za-z0-9_-]*" />
          </>}
          <input className={input} type="email" placeholder="Email" value={form.email} onChange={set("email")} required />
          <input className={input} type="password" placeholder="Password" value={form.password} onChange={set("password")} required minLength={!isLogin && form.accountType === "ADMIN" ? 12 : 6} />
          {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
          {continueToSetup && (
            <button type="button" onClick={() => router.push("/dashboard")}
              className="w-full rounded-xl border border-indigo-200 py-2.5 text-sm font-semibold text-indigo-700">
              Continue to finish setup
            </button>
          )}
          <button disabled={submitting}
            className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-400">
            {submitting ? "Please wait..." : isLogin ? "Log in" : "Create account"}
          </button>
          <p className="text-center text-sm text-slate-500">
            {isAdminLogin ? "Student account?" : isLogin ? "New here?" : "Already registered?"}{" "}
            <Link className="font-medium text-indigo-600" href={isAdminLogin ? "/login" : isLogin ? "/register" : "/login"}>{isAdminLogin ? "Student sign in" : isLogin ? "Create an account" : "Log in"}</Link>
          </p>
          {isLogin && !isAdminLogin && <p className="text-center text-sm text-slate-500"><Link className="font-medium text-indigo-600" href="/admin/login">College administrator sign in</Link></p>}
        </form>
      </div>
    </main>
  );
}
