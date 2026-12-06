"use client";
import { useState } from "react";
import Card from "@/components/Card";
import { roadmap } from "@/lib/data";

export default function Roadmap() {
  const [done, setDone] = useState({});
  const total = roadmap.reduce((n, w) => n + w.tasks.length, 0);
  const count = Object.values(done).filter(Boolean).length;
  const pct = Math.round((count / total) * 100);

  return (
    <>
      <Card title="Your progress">
        <div className="h-2.5 overflow-hidden rounded-full bg-indigo-100">
          <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-sm text-slate-500">{count} of {total} tasks done ({pct}%)</p>
      </Card>
      <div className="grid gap-6 md:grid-cols-2">
        {roadmap.map((w) => (
          <Card key={w.week} title={`${w.week}: ${w.title}`}>
            <ul className="space-y-2.5">
              {w.tasks.map((t) => {
                const id = `${w.week}-${t}`;
                return (
                  <li key={id}>
                    <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-700">
                      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-indigo-600"
                        checked={!!done[id]} onChange={() => setDone({ ...done, [id]: !done[id] })} />
                      <span className={done[id] ? "text-slate-400 line-through" : ""}>{t}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
      </div>
    </>
  );
}
