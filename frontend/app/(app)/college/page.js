"use client";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";
import { Users, TrendingUp, FileCheck } from "lucide-react";
import Card from "@/components/Card";
import ProgressCard from "@/components/ProgressCard";
import { batch, collegeGaps, students } from "@/lib/data";

const axis = { tick: { fontSize: 12 }, axisLine: false, tickLine: false };

export default function College() {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <ProgressCard label="Students enrolled" value="248" icon={Users} />
        <ProgressCard label="Average readiness" value="72" hint="up 5 points since October" icon={TrendingUp} />
        <ProgressCard label="Resumes analyzed" value="213" icon={FileCheck} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Batch readiness over time">
          <div className="h-64"><ResponsiveContainer width="100%" height="100%">
            <LineChart data={batch}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="month" {...axis} /><YAxis domain={[0, 100]} {...axis} /><Tooltip />
              <Line type="monotone" dataKey="score" stroke="#6366f1" strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer></div>
        </Card>
        <Card title="Biggest skill gaps (% of students)">
          <div className="h-64"><ResponsiveContainer width="100%" height="100%">
            <BarChart data={collegeGaps} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
              <XAxis type="number" domain={[0, 100]} {...axis} /><YAxis type="category" dataKey="skill" width={90} {...axis} /><Tooltip cursor={{ fill: "#f1f5f9" }} />
              <Bar dataKey="gap" fill="#8b5cf6" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer></div>
        </Card>
      </div>
      <Card title="Top students">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500"><tr><th className="py-2 font-medium">Name</th><th className="font-medium">Branch</th><th className="font-medium">Strongest skill</th><th className="font-medium">Readiness</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => (
                <tr key={s.name}><td className="py-2.5 font-medium text-slate-700">{s.name}</td><td>{s.branch}</td><td>{s.top}</td><td className="font-semibold text-indigo-600">{s.score}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </>
  );
}
