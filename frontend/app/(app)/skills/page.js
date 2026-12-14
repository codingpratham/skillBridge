"use client";
import { useEffect, useState } from "react";
import Card from "@/components/Card";
import ProgressCard from "@/components/ProgressCard";
import SkillChart from "@/components/SkillChart";
import { getApiError, getSkillGap } from "@/services/api";

const groups = [
  { key: "matched", title: "Matched", tone: "bg-emerald-50 text-emerald-700" },
  { key: "weak", title: "Weak", tone: "bg-amber-50 text-amber-700" },
  { key: "missing", title: "Missing", tone: "bg-rose-50 text-rose-700" },
];

export default function Skills() {
  const [gap, setGap] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getSkillGap()
      .then(({ data }) => {
        if (active) setGap(data);
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError, "Could not load your skill gap."));
      });
    return () => { active = false; };
  }, []);

  if (error) return <Card title="Skill gap unavailable"><p role="alert" className="text-sm text-rose-600">{error}</p></Card>;
  if (!gap) return <Card title="Skill gap"><p className="text-sm text-slate-500">Loading role benchmark...</p></Card>;

  const chartData = gap.skills.map((skill) => ({
    name: skill.name,
    you: Math.round(skill.effectiveLevel * 100),
    industry: Math.round(skill.targetLevel * 100),
  }));
  const matched = gap.skills.filter((skill) => skill.status === "matched").length;
  const gaps = gap.skills.length - matched;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <ProgressCard label="Career readiness" value={`${Math.round(gap.score)}%`} hint={gap.role.replaceAll("_", " ")} />
        <ProgressCard label="Skills matched" value={`${matched}/${gap.skills.length}`} />
        <ProgressCard label="Gaps to close" value={gaps} hint="weak or missing" />
      </div>
      <div className="grid gap-6 md:grid-cols-3">
        {groups.map((group) => (
          <Card key={group.key} title={group.title}>
            <div className="flex flex-wrap gap-2">
              {gap.skills.filter((skill) => skill.status === group.key).map((skill) => (
                <span key={skill.skillId} className={`rounded-full px-3 py-1 text-sm font-medium ${group.tone}`}>{skill.name}</span>
              ))}
            </div>
          </Card>
        ))}
      </div>
      <Card title="Your proficiency vs role target"><SkillChart data={chartData} /></Card>
    </>
  );
}
