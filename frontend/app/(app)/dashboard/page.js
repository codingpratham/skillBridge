import { Target, CheckCircle2, AlertTriangle, Trophy } from "lucide-react";
import Card from "@/components/Card";
import ScoreCard from "@/components/ScoreCard";
import SkillChart from "@/components/SkillChart";
import ProgressCard from "@/components/ProgressCard";
import { skills, classify, assessments } from "@/lib/data";

export default function Dashboard() {
  const missing = skills.filter((s) => classify(s) !== "matched");
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ProgressCard label="Skills matched" value={skills.length - missing.length} hint={`of ${skills.length} target skills`} icon={CheckCircle2} />
        <ProgressCard label="Gaps to close" value={missing.length} hint="weak or missing" icon={AlertTriangle} />
        <ProgressCard label="Roadmap progress" value="25%" hint="Week 1 of 4" icon={Target} />
        <ProgressCard label="Average test score" value="79%" hint="3 assessments taken" icon={Trophy} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <ScoreCard score={72} />
        <Card title="You vs industry" className="lg:col-span-2"><SkillChart data={skills} /></Card>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Skills to work on">
          <ul className="space-y-3">
            {missing.map((s) => (
              <li key={s.name} className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-700">{s.name}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${classify(s) === "weak" ? "bg-amber-50 text-amber-700" : "bg-rose-50 text-rose-700"}`}>
                  {classify(s) === "weak" ? "Weak" : "Missing"}
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Recent assessments">
          <ul className="divide-y divide-slate-100">
            {assessments.map((a) => (
              <li key={a.name} className="flex items-center justify-between py-2.5 text-sm">
                <div><div className="font-medium text-slate-700">{a.name}</div><div className="text-xs text-slate-400">{a.date}</div></div>
                <span className="font-semibold text-indigo-600">{a.score}%</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
