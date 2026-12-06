"use client";
import { useState } from "react";
import { UploadCloud, FileText } from "lucide-react";
import Card from "@/components/Card";
// import { uploadResume } from "@/services/api";

const extracted = [
  { skill: "Python", claimed: "Advanced" }, { skill: "React", claimed: "Intermediate" },
  { skill: "Node.js", claimed: "Intermediate" }, { skill: "MySQL", claimed: "Beginner" },
];

export default function Resume() {
  const [file, setFile] = useState(null);
  const [done, setDone] = useState(false);

  return (
    <>
      <Card title="Upload your resume">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-10 text-center hover:bg-indigo-50">
          <UploadCloud className="text-indigo-500" size={32} />
          <span className="text-sm font-medium text-slate-700">{file ? file.name : "Choose a PDF file"}</span>
          <span className="text-xs text-slate-400">PDF only, up to 5 MB</span>
          <input type="file" accept="application/pdf" className="hidden"
            onChange={(e) => { setFile(e.target.files[0]); setDone(false); }} />
        </label>
        <button disabled={!file} onClick={() => setDone(true) /* await uploadResume(file) */}
          className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300">
          Analyze resume
        </button>
      </Card>

      {done ? (
        <Card title="Skills found in your resume">
          <div className="grid gap-3 sm:grid-cols-2">
            {extracted.map((e) => (
              <div key={e.skill} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                <FileText size={18} className="text-violet-500" />
                <div className="flex-1 text-sm font-medium text-slate-700">{e.skill}</div>
                <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-700">{e.claimed}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-slate-500">These levels are what your resume claims. Take an assessment to verify them.</p>
        </Card>
      ) : (
        <Card><p className="text-sm text-slate-500">Upload a resume to see the skills we find and the level you claim for each.</p></Card>
      )}
    </>
  );
}
