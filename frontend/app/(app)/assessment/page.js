"use client";
import { useEffect, useState } from "react";
import Card from "@/components/Card";
import {
  getApiError,
  getAssessment,
  listAssessments,
  submitAssessment,
} from "@/services/api";

export default function Assessment() {
  const [assessments, setAssessments] = useState([]);
  const [assessmentId, setAssessmentId] = useState("");
  const [assessment, setAssessment] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    listAssessments()
      .then(({ data }) => {
        if (!active) return;
        setAssessments(data.assessments);
        setAssessmentId(data.assessments[0]?.id ?? "");
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError, "Could not load assessments."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!assessmentId) return;
    let active = true;
    getAssessment(assessmentId)
      .then(({ data }) => {
        if (active) setAssessment(data);
      })
      .catch((requestError) => {
        if (active) setError(getApiError(requestError, "Could not load this assessment."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [assessmentId]);

  const submit = async () => {
    setSubmitting(true);
    setError("");
    try {
      const { data } = await submitAssessment(assessmentId, answers);
      setResult(data);
    } catch (requestError) {
      setError(getApiError(requestError, "Assessment submission failed."));
    } finally {
      setSubmitting(false);
    }
  };

  const changeAssessment = (event) => {
    setAssessmentId(event.target.value);
    setAssessment(null);
    setAnswers([]);
    setResult(null);
    setError("");
    setLoading(true);
  };

  if (loading && assessments.length === 0) {
    return <Card title="Assessments"><p className="text-sm text-slate-500">Loading available assessments...</p></Card>;
  }
  if (!assessments.length) {
    return <Card title="Assessments"><p className="text-sm text-slate-500">{error || "No assessments are available yet."}</p></Card>;
  }

  if (result) {
    return (
      <Card title={`${assessment?.assessment.title ?? "Assessment"} result`} className="max-w-xl">
        <div className="text-4xl font-bold text-indigo-600">{result.score}%</div>
        <p className="mt-2 text-sm text-slate-500">
          {result.correctAnswers} of {result.totalQuestions} correct. Verified proficiency is now {Math.round(result.verifiedLevel * 100)}%.
        </p>
        <button onClick={() => { setResult(null); setAnswers([]); }}
          className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700">
          Retake test
        </button>
      </Card>
    );
  }

  return (
    <Card title="Verify a skill" className="max-w-2xl">
      <label className="mb-5 block text-sm font-medium text-slate-700">
        Assessment
        <select value={assessmentId} onChange={changeAssessment}
          className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-2.5 text-sm">
          {assessments.map((item) => (
            <option key={item.id} value={item.id}>{item.title} — {item.skillName}</option>
          ))}
        </select>
      </label>
      {error && <p role="alert" className="mb-4 text-sm text-rose-600">{error}</p>}
      {loading || !assessment ? (
        <p className="text-sm text-slate-500">Loading questions...</p>
      ) : (
        <>
          <div className="space-y-5">
            {assessment.questions.map((question, index) => (
              <fieldset key={question.id} className="space-y-2">
                <legend className="mb-2 font-medium text-slate-800">{index + 1}. {question.prompt}</legend>
                {question.options.map((option, optionIndex) => (
                  <label key={option} className="flex cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-4 py-3 text-sm hover:bg-slate-50">
                    <input type="radio" name={question.id} checked={answers[index] === optionIndex}
                      onChange={() => setAnswers((current) => {
                        const next = [...current];
                        next[index] = optionIndex;
                        return next;
                      })} />
                    {option}
                  </label>
                ))}
              </fieldset>
            ))}
          </div>
          <button disabled={answers.length !== assessment.questions.length || answers.some((answer) => answer === undefined) || submitting}
            onClick={submit}
            className="mt-6 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300">
            {submitting ? "Submitting..." : "Submit assessment"}
          </button>
        </>
      )}
    </Card>
  );
}
