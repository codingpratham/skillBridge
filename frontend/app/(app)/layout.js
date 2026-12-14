"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import Navbar from "@/components/Navbar";
import { getApiError, getCurrentUser, logout } from "@/services/api";

export default function AppLayout({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [checkAttempt, setCheckAttempt] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    let active = true;
    const handleSessionExpired = () => router.replace("/login");
    if (!localStorage.getItem("token")) {
      router.replace("/login");
      return () => { active = false; };
    }

    window.addEventListener("skillbridge:session-expired", handleSessionExpired);
    getCurrentUser()
      .then(({ data }) => {
        if (active) setUser(data.user);
      })
      .catch((requestError) => {
        if (!active) return;
        if (requestError.response?.status === 401) {
          localStorage.removeItem("token");
          router.replace("/login");
          return;
        }
        setSessionError(getApiError(requestError, "We could not verify your session."));
      })
      .finally(() => {
        if (active) setCheckingSession(false);
      });

    return () => {
      active = false;
      window.removeEventListener("skillbridge:session-expired", handleSessionExpired);
    };
  }, [checkAttempt, router]);

  const signOut = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } catch (error) {
      console.error("Sign-out request failed:", error);
    } finally {
      localStorage.removeItem("token");
      router.replace("/login");
    }
  };

  if (checkingSession) {
    return <main className="grid min-h-screen place-items-center text-sm text-slate-500">Checking your session...</main>;
  }
  if (sessionError) {
    return (
      <main className="grid min-h-screen place-items-center p-6">
        <section className="max-w-md rounded-2xl border border-slate-200 bg-white p-6">
          <h1 className="font-semibold text-slate-900">Could not load your account</h1>
          <p role="alert" className="mt-2 text-sm text-rose-600">{sessionError}</p>
          <button onClick={() => {
            setSessionError("");
            setCheckingSession(true);
            setCheckAttempt((attempt) => attempt + 1);
          }}
            className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white">
            Try again
          </button>
        </section>
      </main>
    );
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar isAdmin={user?.memberships?.some((membership) => membership.role === "ADMIN")} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Navbar
          name={user?.fullName || user?.email || "there"}
          onLogout={signOut}
          isLoggingOut={loggingOut}
        />
        <main className="space-y-6 p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
