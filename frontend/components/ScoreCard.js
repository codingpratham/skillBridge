import Card from "./Card";

export default function ScoreCard({ score = 72 }) {
  const r = 52, c = 2 * Math.PI * r;
  return (
    <Card title="Career readiness" className="flex flex-col items-center">
      <div className="relative h-36 w-36">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle cx="60" cy="60" r={r} fill="none" stroke="#e0e7ff" strokeWidth="10" />
          <circle cx="60" cy="60" r={r} fill="none" stroke="#6366f1" strokeWidth="10" strokeLinecap="round"
            strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div><div className="text-3xl font-bold text-slate-900">{score}</div><div className="text-xs text-slate-500">out of 100</div></div>
        </div>
      </div>
      <p className="mt-4 text-center text-sm text-slate-500">Calculated from role requirements, your skills, and verified proficiency.</p>
    </Card>
  );
}
