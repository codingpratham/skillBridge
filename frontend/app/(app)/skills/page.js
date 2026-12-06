import Card from "@/components/Card";
import SkillChart from "@/components/SkillChart";
import { skills, classify } from "@/lib/data";

const groups = [
  { key: "matched", title: "Matched", tone: "bg-emerald-50 text-emerald-700" },
  { key: "weak", title: "Weak", tone: "bg-amber-50 text-amber-700" },
  { key: "missing", title: "Missing", tone: "bg-rose-50 text-rose-700" },
];

export default function Skills() {
  return (
    <>
      <div className="grid gap-6 md:grid-cols-3">
        {groups.map((g) => (
          <Card key={g.key} title={g.title}>
            <div className="flex flex-wrap gap-2">
              {skills.filter((s) => classify(s) === g.key).map((s) => (
                <span key={s.name} className={`rounded-full px-3 py-1 text-sm font-medium ${g.tone}`}>{s.name}</span>
              ))}
            </div>
          </Card>
        ))}
      </div>
      <Card title="Industry comparison"><SkillChart data={skills} /></Card>
    </>
  );
}
