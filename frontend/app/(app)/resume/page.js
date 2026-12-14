"use client";
import { useEffect, useState } from "react";
import { UploadCloud, FileText } from "lucide-react";
import Card from "@/components/Card";
import { getApiError, getLatestResume, uploadResume } from "@/services/api";

export default function Resume() {
  const [file, setFile] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getLatestResume()
      .then(({ data }) => {
        if (active) setAnalysis(data.analysis);
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError, "Could not load your latest resume analysis."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const chooseFile = (event) => {
    const selected = event.target.files?.[0] ?? null;
    setError("");
    if (selected && (selected.type !== "application/pdf" || selected.size > 5 * 1024 * 1024)) {
      setFile(null);
      setError("Choose a PDF file smaller than 5 MB.");
      return;
    }
    setFile(selected);
  };

  const analyze = async () => {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const { data } = await uploadResume(file);
      setAnalysis({
        status: "complete",
        skills: data.skills.map((skill) => ({
          name: skill.canonicalName || skill.name,
          claimedLevel: skill.claimedLevel,
        })),
        unknownSkills: data.unknownSkills,
      });
    } catch (requestError) {
      setError(getApiError(requestError, "Resume analysis failed. Please try again."));
    } finally {
      setUploading(false);
    }
  };

  return (
    <>
      <Card title="Upload your resume">
        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 p-10 text-center hover:bg-indigo-50">
          <UploadCloud className="text-indigo-500" size={32} />
          <span className="text-sm font-medium text-slate-700">{file ? file.name : "Choose a PDF file"}</span>
          <span className="text-xs text-slate-400">PDF only, up to 5 MB</span>
          <input type="file" accept="application/pdf,.pdf" className="hidden" onChange={chooseFile} />
        </label>
        <button disabled={!file || uploading} onClick={analyze}
          className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300">
          {uploading ? "Analyzing..." : "Analyze resume"}
        </button>
        {error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}
      </Card>

      <Card title="Skills found in your resume">
        {loading ? (
          <p className="text-sm text-slate-500">Loading your latest analysis...</p>
        ) : analysis?.skills?.length ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              {analysis.skills.map((skill, index) => (
                <div key={`${skill.name}-${index}`} className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
                  <FileText size={18} className="text-violet-500" />
                  <div className="flex-1 text-sm font-medium text-slate-700">{skill.name}</div>
                  <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-xs font-medium text-violet-700">
                    {Math.round(skill.claimedLevel * 100)}% claimed
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-4 text-sm text-slate-500">Resume levels are claims, not verified proficiency. Take an assessment to verify a skill.</p>
            {analysis.unknownSkills?.length > 0 && (
              <p className="mt-2 text-sm text-amber-700">Not yet in the skill catalog: {analysis.unknownSkills.join(", ")}</p>
            )}
          </>
        ) : (
          <p className="text-sm text-slate-500">
            {analysis?.status === "failed"
              ? "Your last resume analysis failed. Upload the PDF again to retry."
              : "Upload a resume to extract and map your claimed skills."}
          </p>
        )}
      </Card>
    </>
  );
}
