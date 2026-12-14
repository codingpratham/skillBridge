"use client";
import { useEffect, useState } from "react";
import Card from "@/components/Card";
import {
  generateRoadmap,
  getApiError,
  getRoadmap,
  getTargetRoles,
  updateRoadmapStep,
} from "@/services/api";

export default function Roadmap() {
  const [roadmap, setRoadmap] = useState(null);
  const [roles, setRoles] = useState([]);
  const [role, setRole] = useState("");
  const [weeks, setWeeks] = useState(4);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getRoadmap(), getTargetRoles()])
      .then(([roadmapResult, rolesResult]) => {
        if (!active) return;
        const loadedRoadmap = roadmapResult.data.roadmap;
        const availableRoles = rolesResult.data.roles;
        setRoadmap(loadedRoadmap);
        setRoles(availableRoles);
        setRole(availableRoles.includes(loadedRoadmap?.role) ? loadedRoadmap.role : availableRoles[0] ?? "");
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError, "Could not load your roadmap."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const createRoadmap = async () => {
    setGenerating(true);
    setError("");
    try {
      const { data } = await generateRoadmap({ weeks, role });
      setRoadmap(data.roadmap);
    } catch (requestError) {
      setError(getApiError(requestError, "Roadmap generation failed."));
    } finally {
      setGenerating(false);
    }
  };

  const setStepDone = async (step, completed) => {
    if (!roadmap) return;
    setError("");
    try {
      await updateRoadmapStep(roadmap.id, step.id, completed);
      setRoadmap((current) => ({
        ...current,
        steps: current.steps.map((item) => item.id === step.id ? { ...item, completed } : item),
      }));
    } catch (requestError) {
      setError(getApiError(requestError, "Could not save roadmap progress."));
    }
  };

  if (loading) return <Card title="Your roadmap"><p className="text-sm text-slate-500">Loading roadmap...</p></Card>;

  const completed = roadmap?.steps.filter((step) => step.completed).length ?? 0;
  const progress = roadmap?.steps.length ? Math.round((completed / roadmap.steps.length) * 100) : 0;
  const canCreate = !roadmap || progress === 100;

  if (!roadmap || canCreate) {
    return (
      <>
        {roadmap && <Card title="Roadmap complete"><p className="text-sm text-emerald-700">You completed every week. Choose a role and create your next plan.</p></Card>}
        <Card title={roadmap ? "Start a new learning roadmap" : "Create your learning roadmap"} className="max-w-2xl">
          <p className="text-sm text-slate-500">Generate a personalized plan from your highest-priority skill gaps.</p>
          <div className="mt-4 flex flex-wrap gap-4">
            <label className="block text-sm font-medium text-slate-700">
              Target role
              <select value={role} onChange={(event) => setRole(event.target.value)} disabled={!roles.length || generating}
                className="mt-2 block min-w-64 rounded-xl border border-slate-300 px-4 py-2.5">
                {roles.map((value) => <option key={value} value={value}>{value.replaceAll("_", " ")}</option>)}
                {!roles.length && <option value="">No benchmarked roles available</option>}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Plan duration
              <select value={weeks} onChange={(event) => setWeeks(Number(event.target.value))}
                className="mt-2 block rounded-xl border border-slate-300 px-4 py-2.5">
                {[4, 5, 6, 7, 8].map((weekCount) => <option key={weekCount} value={weekCount}>{weekCount} weeks</option>)}
              </select>
            </label>
          </div>
          <button disabled={generating || !role} onClick={createRoadmap}
            className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300">
            {generating ? "Generating..." : roadmap ? "Create next roadmap" : "Generate roadmap"}
          </button>
          {error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}
        </Card>
      </>
    );
  }

  return (
    <>
      <Card title="Your progress">
        <div className="h-2.5 overflow-hidden rounded-full bg-indigo-100">
          <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${progress}%` }} />
        </div>
        <p className="mt-2 text-sm text-slate-500">{completed} of {roadmap.steps.length} weeks complete ({progress}%)</p>
        {error && <p role="alert" className="mt-2 text-sm text-rose-600">{error}</p>}
      </Card>
      <div className="grid gap-6 md:grid-cols-2">
        {roadmap.steps.map((step) => (
          <Card key={step.id} title={`Week ${step.week}: ${step.title}`}>
            <p className="mb-4 text-sm text-slate-500">{step.description}</p>
            <ul className="space-y-2.5">
              {step.tasks.map((task) => (
                <li key={task} className="flex items-start gap-3 text-sm text-slate-700">
                  <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-indigo-500" />
                  <span>{task}</span>
                </li>
              ))}
            </ul>
            {step.resources?.length > 0 && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <h3 className="text-xs font-semibold uppercase text-slate-500">Learning resources</h3>
                <ul className="mt-2 space-y-2">
                  {step.resources.map((resource) => (
                    <li key={resource.url}>
                      <a href={resource.url} target="_blank" rel="noreferrer"
                        className="text-sm font-medium text-indigo-700 underline decoration-indigo-200 underline-offset-2 hover:text-indigo-900">
                        {resource.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <label className="mt-5 flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
              <input type="checkbox" className="h-4 w-4 accent-indigo-600" checked={step.completed}
                onChange={(event) => setStepDone(step, event.target.checked)} />
              Mark week complete
            </label>
          </Card>
        ))}
      </div>
    </>
  );
}
