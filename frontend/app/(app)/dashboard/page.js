"use client";
import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Target } from "lucide-react";
import Card from "@/components/Card";
import ProgressCard from "@/components/ProgressCard";
import ScoreCard from "@/components/ScoreCard";
import SkillChart from "@/components/SkillChart";
import {
  getApiError,
  getRoadmap,
  getSkillGap,
  getTargetRoles,
  setTargetRole,
} from "@/services/api";

const formatRole = (role) => role
  .toLowerCase()
  .replace(/[_\s]+/g, " ")
  .replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function Dashboard() {
  const [gap, setGap] = useState(null);
  const [roadmap, setRoadmap] = useState(null);
  const [roleOptions, setRoleOptions] = useState([]);
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [savingRole, setSavingRole] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.allSettled([getTargetRoles(), getSkillGap(), getRoadmap()])
      .then(([rolesResult, gapResult, roadmapResult]) => {
        if (!active) return;
        if (rolesResult.status === "fulfilled") {
          const options = rolesResult.value.data.roles.map((value) => [value, formatRole(value)]);
          setRoleOptions(options);
          setRole(
            gapResult.status === "fulfilled" && options.some(([value]) => value === gapResult.value.data.role)
              ? gapResult.value.data.role
              : options[0]?.[0] ?? "",
          );
        } else {
          setError(getApiError(rolesResult.reason, "Could not load benchmarked roles."));
        }
        if (gapResult.status === "fulfilled") {
          setGap(gapResult.value.data);
        } else if (gapResult.reason?.response?.status !== 400) {
          setError(getApiError(gapResult.reason, "Could not load your readiness data."));
        }
        if (roadmapResult.status === "fulfilled") {
          setRoadmap(roadmapResult.value.data.roadmap);
        } else {
          setError(getApiError(roadmapResult.reason, "Could not load your roadmap."));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const saveRole = async () => {
    if (!role) {
      setError("Choose an available target role before continuing.");
      return;
    }
    setSavingRole(true);
    setError("");
    try {
      await setTargetRole(role);
      const [{ data: gapData }, roadmapResult] = await Promise.all([
        getSkillGap(role),
        getRoadmap().catch((requestError) => ({ error: requestError })),
      ]);
      setGap(gapData);
      if (roadmapResult?.data) setRoadmap(roadmapResult.data.roadmap);
    } catch (requestError) {
      setError(getApiError(requestError, "Could not update your target role."));
    } finally {
      setSavingRole(false);
    }
  };

  if (loading) return <Card title="Dashboard"><p className="text-sm text-slate-500">Loading your readiness data...</p></Card>;

  const skills = gap?.skills ?? [];
  const missing = skills.filter((skill) => skill.status !== "matched");
  const chartData = skills.map((skill) => ({
    name: skill.name,
    you: Math.round(skill.effectiveLevel * 100),
    industry: Math.round(skill.targetLevel * 100),
  }));
  const completedWeeks = roadmap?.steps?.filter((step) => step.completed).length ?? 0;
  const totalWeeks = roadmap?.steps?.length ?? 0;

  return (
    <>
      <Card title="Target role">
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-medium text-slate-700">
            Choose the role you are preparing for
            <select value={role} onChange={(event) => setRole(event.target.value)}
              disabled={!roleOptions.length || savingRole}
              className="mt-2 block min-w-64 rounded-xl border border-slate-300 px-4 py-2.5">
              {!roleOptions.length && <option value="">No benchmarked roles available</option>}
              {roleOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <button disabled={savingRole || !roleOptions.length} onClick={saveRole}
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:bg-slate-300">
            {savingRole ? "Saving..." : "Update role"}
          </button>
        </div>
        {!roleOptions.length && !error && (
          <p className="mt-3 text-sm text-slate-500">A benchmark must be added before you can choose a target role.</p>
        )}
        {error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}
      </Card>
      {gap ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <ProgressCard label="Skills matched" value={skills.length - missing.length} hint={`of ${skills.length} target skills`} icon={CheckCircle2} />
            <ProgressCard label="Gaps to close" value={missing.length} hint="weak or missing" icon={AlertTriangle} />
            <ProgressCard label="Roadmap progress" value={totalWeeks ? `${Math.round((completedWeeks / totalWeeks) * 100)}%` : "—"} hint={totalWeeks ? `${completedWeeks} of ${totalWeeks} weeks complete` : "Generate a roadmap"} icon={Target} />
            <ProgressCard label="Target role" value={role.replaceAll("_", " ")} />
          </div>
          <div className="grid gap-6 lg:grid-cols-3">
            <ScoreCard score={Math.round(gap.score)} />
            <Card title="Your proficiency vs role target" className="lg:col-span-2"><SkillChart data={chartData} /></Card>
          </div>
          <Card title="Priority skills to work on">
            {missing.length ? (
              <ul className="space-y-3">
                {gap.prioritized.map((skill) => (
                  <li key={skill.skillId} className="flex items-center justify-between text-sm">
                    <span className="font-medium text-slate-700">{skill.name}</span>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                      {skill.status === "weak" ? "Weak" : "Missing"} · {Math.round(skill.gap * 100)}% gap
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">All benchmark skills currently meet their target levels.</p>
            )}
          </Card>
        </>
      ) : (
        <Card title="Set up your readiness profile">
          <p className="text-sm text-slate-500">Choose a target role above, then upload a resume to calculate your readiness.</p>
        </Card>
      )}
    </>
  );
}
