"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { login, register } from "@/services/api";

export default function AuthForm({ mode }) {
  const router = useRouter();
  const isLogin = mode === "login";
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const { data } = await (isLogin ? login(form) : register(form));
    localStorage.setItem("token", data.token);
    router.push("/dashboard");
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
          <h1 className="text-2xl font-bold text-slate-900">{isLogin ? "Log in" : "Create your account"}</h1>
          {!isLogin && <input className={input} placeholder="Full name" value={form.name} onChange={set("name")} required />}
          <input className={input} type="email" placeholder="Email" value={form.email} onChange={set("email")} required />
          <input className={input} type="password" placeholder="Password" value={form.password} onChange={set("password")} required minLength={6} />
          <button className="w-full rounded-xl bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
            {isLogin ? "Log in" : "Create account"}
          </button>
          <p className="text-center text-sm text-slate-500">
            {isLogin ? "New here?" : "Already registered?"}{" "}
            <Link className="font-medium text-indigo-600" href={isLogin ? "/register" : "/login"}>{isLogin ? "Create an account" : "Log in"}</Link>
          </p>
        </form>
      </div>
    </main>
  );
}
