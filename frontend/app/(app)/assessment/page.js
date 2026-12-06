"use client";
import { useState } from "react";
import Card from "@/components/Card";
import { questions } from "@/lib/data";

export default function Assessment() {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState(0);
  const finished = i >= questions.length;
  const q = questions[i];

  const next = () => {
    if (picked === q.answer) setScore(score + 1);
    setPicked(null);
    setI(i + 1);
  };
  const restart = () => { setI(0); setScore(0); setPicked(null); };

  if (finished) {
    const pct = Math.round((score / questions.length) * 100);
    return (
      <Card title="Your result" className="max-w-xl">
        <div className="text-4xl font-bold text-indigo-600">{pct}%</div>
        <p className="mt-2 text-sm text-slate-500">
          {score} of {questions.length} correct. {pct >= 70 ? "Your proficiency is verified." : "Review the roadmap and try again."}
        </p>
        <button onClick={restart} className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">Retake test</button>
      </Card>
    );
  }

  return (
    <Card title={`Question ${i + 1} of ${questions.length}`} className="max-w-xl">
      <p className="mb-4 font-medium text-slate-800">{q.q}</p>
      <div className="space-y-2">
        {q.options.map((o, idx) => (
          <button key={o} onClick={() => setPicked(idx)}
            className={`w-full rounded-xl border px-4 py-3 text-left text-sm transition-colors ${
              picked === idx ? "border-indigo-600 bg-indigo-50 text-indigo-700" : "border-slate-200 hover:bg-slate-50"}`}>
            {o}
          </button>
        ))}
      </div>
      <button disabled={picked === null} onClick={next}
        className="mt-5 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300">
        {i === questions.length - 1 ? "Finish test" : "Next question"}
      </button>
    </Card>
  );
}
