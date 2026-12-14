"use client";
import { Fragment, useEffect, useState } from "react";
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from "recharts";
import { Users, TrendingUp, FileCheck, ShieldCheck, Database, Download, Trash2 } from "lucide-react";
import Card from "@/components/Card";
import ProgressCard from "@/components/ProgressCard";
import {
  enrollCollegeStudent,
  addCollegeAdmin,
  getApiError,
  getCollegeAdmins,
  getCollegeAnalytics,
  getCollegeBenchmarks,
  getCollegeStudents,
  ingestCollegeBenchmark,
  removeCollegeAdmin,
  removeCollegeStudent,
  updateCollegeStudent,
} from "@/services/api";

const axis = { tick: { fontSize: 12 }, axisLine: false, tickLine: false };

export default function College() {
  const [analytics, setAnalytics] = useState(null);
  const [students, setStudents] = useState([]);
  const [studentEmail, setStudentEmail] = useState("");
  const [department, setDepartment] = useState("");
  const [enrolling, setEnrolling] = useState(false);
  const [enrollmentMessage, setEnrollmentMessage] = useState("");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [studentFilter, setStudentFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("name");
  const [expandedStudent, setExpandedStudent] = useState("");
  const [activeSection, setActiveSection] = useState("overview");
  const [admins, setAdmins] = useState([]);
  const [adminEmail, setAdminEmail] = useState("");
  const [addingAdmin, setAddingAdmin] = useState(false);
  const [benchmarks, setBenchmarks] = useState([]);
  const [benchmarkForm, setBenchmarkForm] = useState({ role: "", title: "", sourceUrl: "", description: "", confirmedPublic: false });
  const [submittingBenchmark, setSubmittingBenchmark] = useState(false);
  const [departmentDrafts, setDepartmentDrafts] = useState({});

  useEffect(() => {
    let active = true;
    Promise.all([getCollegeAnalytics(), getCollegeStudents()])
      .then(([analyticsResult, studentsResult]) => {
        if (!active) return;
        setAnalytics(analyticsResult.data);
        setStudents(studentsResult.data.students);
      })
      .catch((requestError) => {
        if (active) setLoadError(getApiError(requestError, "Could not load institutional analytics."));
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    getCollegeAdmins()
      .then(({ data }) => { if (active) setAdmins(data.admins); })
      .catch((requestError) => { if (active) setError(getApiError(requestError, "Could not load administrators.")); });
    getCollegeBenchmarks()
      .then(({ data }) => { if (active) setBenchmarks(data.roles); })
      .catch((requestError) => { if (active) setError(getApiError(requestError, "Could not load benchmarks.")); });
    return () => { active = false; };
  }, []);

  const enrollStudent = async (event) => {
    event.preventDefault();
    setEnrolling(true);
    setError("");
    setEnrollmentMessage("");
    try {
      await enrollCollegeStudent({ email: studentEmail, department });
      const [{ data: analyticsData }, { data: studentsData }] = await Promise.all([
        getCollegeAnalytics(),
        getCollegeStudents(),
      ]);
      setAnalytics(analyticsData);
      setStudents(studentsData.students);
      setStudentEmail("");
      setEnrollmentMessage("Student is enrolled in your institution.");
    } catch (requestError) {
      setError(getApiError(requestError, "Could not enroll this student."));
    } finally {
      setEnrolling(false);
    }
  };

  const refreshStudents = async () => {
    const [{ data: analyticsData }, { data: studentsData }] = await Promise.all([
      getCollegeAnalytics(),
      getCollegeStudents(),
    ]);
    setAnalytics(analyticsData);
    setStudents(studentsData.students);
  };

  const changeDepartment = async (student) => {
    try {
      await updateCollegeStudent(student.id, { department: departmentDrafts[student.id] ?? student.department ?? "" });
      await refreshStudents();
      setEnrollmentMessage("Department updated.");
    } catch (requestError) {
      setError(getApiError(requestError, "Could not update department."));
    }
  };

  const unenrollStudent = async (student) => {
    if (!window.confirm(`Remove ${student.fullName || student.email} from this institution? Their account and learning data will remain.`)) return;
    try {
      await removeCollegeStudent(student.id);
      await refreshStudents();
      setEnrollmentMessage("Student removed from this institution.");
      setExpandedStudent("");
    } catch (requestError) {
      setError(getApiError(requestError, "Could not remove student."));
    }
  };

  const grantAdminAccess = async (event) => {
    event.preventDefault();
    setAddingAdmin(true);
    setError("");
    try {
      await addCollegeAdmin({ email: adminEmail });
      const { data } = await getCollegeAdmins();
      setAdmins(data.admins);
      setAdminEmail("");
      setEnrollmentMessage("Administrator access granted.");
    } catch (requestError) {
      setError(getApiError(requestError, "Could not grant administrator access."));
    } finally {
      setAddingAdmin(false);
    }
  };

  const revokeAdminAccess = async (admin) => {
    if (!window.confirm(`Remove administrator access from ${admin.fullName || admin.email}?`)) return;
    try {
      await removeCollegeAdmin(admin.id);
      const { data } = await getCollegeAdmins();
      setAdmins(data.admins);
      setEnrollmentMessage("Administrator access removed.");
    } catch (requestError) {
      setError(getApiError(requestError, "Could not remove administrator."));
    }
  };

  const submitBenchmark = async (event) => {
    event.preventDefault();
    setSubmittingBenchmark(true);
    setError("");
    try {
      await ingestCollegeBenchmark(benchmarkForm);
      const { data } = await getCollegeBenchmarks();
      setBenchmarks(data.roles);
      setBenchmarkForm({ role: "", title: "", sourceUrl: "", description: "", confirmedPublic: false });
      setEnrollmentMessage("Industry benchmark updated.");
    } catch (requestError) {
      setError(getApiError(requestError, "Could not process benchmark."));
    } finally {
      setSubmittingBenchmark(false);
    }
  };

  const exportStudents = () => {
    const csvValue = (value) => {
      const text = String(value ?? "");
      const safeText = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
      return `"${safeText.replaceAll('"', '""')}"`;
    };
    const rows = [
      ["Name", "Email", "Department", "Target role", "Readiness", "Tracked skills", "Verified skills", "Assessment attempts", "Roadmap progress"],
      ...filteredStudents.map((student) => [
        student.fullName || "Student",
        student.email,
        student.department,
        student.targetRole,
        student.readiness == null ? "" : `${Math.round(student.readiness)}%`,
        student.skills.length,
        student.skills.filter((skill) => skill.verifiedLevel != null).length,
        student.assessmentAttempts.length,
        student.roadmap ? `${student.roadmap.completedSteps}/${student.roadmap.totalSteps}` : "No roadmap",
      ]),
    ];
    const csv = rows.map((row) => row.map(csvValue).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "institution-students.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const filteredStudents = students
    .filter((student) => {
      const searchable = `${student.fullName ?? ""} ${student.email} ${student.department ?? ""} ${student.targetRole ?? ""}`.toLowerCase();
      if (!searchable.includes(search.trim().toLowerCase())) return false;
      if (studentFilter === "needs-score") return student.readiness == null;
      if (studentFilter === "with-roadmap") return Boolean(student.roadmap);
      if (studentFilter === "verified") return student.skills.some((skill) => skill.verifiedLevel != null);
      return true;
    })
    .sort((left, right) => {
      if (sortOrder === "readiness-high") return (right.readiness ?? -1) - (left.readiness ?? -1);
      if (sortOrder === "readiness-low") return (left.readiness ?? 101) - (right.readiness ?? 101);
      return (left.fullName ?? left.email).localeCompare(right.fullName ?? right.email);
    });

  if (loadError) {
    return (
      <Card title="Institution analytics unavailable">
        <p role="alert" className="text-sm text-rose-600">{loadError}</p>
        <p className="mt-2 text-sm text-slate-500">Analytics are available only to an administrator of an institution with enrolled students.</p>
      </Card>
    );
  }
  if (!analytics) return <Card title="Institution analytics"><p className="text-sm text-slate-500">Loading aggregate analytics...</p></Card>;

  return (
    <>
      <nav aria-label="Administrator sections" className="flex flex-wrap gap-1 border-b border-slate-200">
        {[["overview", "Overview"], ["students", "Students"], ["benchmarks", "Benchmarks"], ["team", "Admin team"]].map(([value, label]) => (
          <button key={value} type="button" role="tab" aria-selected={activeSection === value}
            onClick={() => setActiveSection(value)}
            className={`border-b-2 px-4 py-3 text-sm font-medium ${activeSection === value ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
            {label}
          </button>
        ))}
      </nav>
      {activeSection === "overview" && <>
      <Card title={`${analytics.institution} overview`}>
        <div className="grid gap-4 sm:grid-cols-3">
          <ProgressCard label="Enrolled students" value={analytics.studentCount} icon={Users} />
          <ProgressCard label="Average readiness" value={`${analytics.averageReadiness}%`} hint={`${analytics.analyzedCount} students with scores`} icon={TrendingUp} />
          <ProgressCard label="Students with a target role" value={analytics.analyzedStudents} hint="included in skill-gap metrics" icon={FileCheck} />
        </div>
      </Card>
      </>}
      {activeSection === "students" && <>
      <Card title="Enroll a student">
        <form onSubmit={enrollStudent} className="flex flex-wrap items-end gap-3">
          <label className="min-w-60 flex-1 text-sm font-medium text-slate-700">
            Student account email
            <input type="email" required value={studentEmail} onChange={(event) => setStudentEmail(event.target.value)}
              className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="student@college.edu" />
          </label>
          <label className="min-w-48 text-sm font-medium text-slate-700">
            Department
            <input value={department} onChange={(event) => setDepartment(event.target.value)}
              className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Computer Science" />
          </label>
          <button type="submit" disabled={enrolling}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60">
            {enrolling ? "Enrolling..." : "Enroll student"}
          </button>
        </form>
        <p className="mt-2 text-xs text-slate-500">Students must create their account before they can be enrolled.</p>
        {enrollmentMessage && <p role="status" className="mt-3 text-sm text-emerald-700">{enrollmentMessage}</p>}
        {error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}
      </Card>
      <Card title="Enrolled students">
        {students.length ? (
          <>
            <div className="mb-4 flex flex-wrap items-end gap-3">
              <label className="min-w-52 flex-1 text-xs font-medium text-slate-600">
                Search students
                <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Name, email, department, role"
                  className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
              </label>
              <label className="text-xs font-medium text-slate-600">
                Filter
                <select value={studentFilter} onChange={(event) => setStudentFilter(event.target.value)} className="mt-1.5 block rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="all">All students</option>
                  <option value="needs-score">No readiness score</option>
                  <option value="with-roadmap">Has roadmap</option>
                  <option value="verified">Has verified skills</option>
                </select>
              </label>
              <label className="text-xs font-medium text-slate-600">
                Sort
                <select value={sortOrder} onChange={(event) => setSortOrder(event.target.value)} className="mt-1.5 block rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option value="name">Name</option>
                  <option value="readiness-high">Readiness: high to low</option>
                  <option value="readiness-low">Readiness: low to high</option>
                </select>
              </label>
              <button type="button" onClick={exportStudents} disabled={!filteredStudents.length}
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">Export CSV</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <thead><tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-3 pr-4 font-medium">Student</th>
                <th className="py-3 pr-4 font-medium">Department</th>
                <th className="py-3 pr-4 font-medium">Target role</th>
                <th className="py-3 font-medium">Readiness</th>
                <th className="py-3 text-right font-medium">Actions</th>
              </tr></thead>
              <tbody>
                {filteredStudents.map((student) => (
                  <Fragment key={student.id}>
                    <tr className="border-b border-slate-100">
                      <td className="py-3 pr-4"><div className="font-medium text-slate-800">{student.fullName || "Student"}</div><div className="text-xs text-slate-500">{student.email}</div></td>
                      <td className="py-3 pr-4 text-slate-600">{student.department || "—"}</td>
                      <td className="py-3 pr-4 text-slate-600">{student.targetRole?.replaceAll("_", " ") || "Not selected"}</td>
                      <td className="py-3 font-semibold text-slate-700">{student.readiness == null ? "Not calculated" : `${Math.round(student.readiness)}%`}</td>
                      <td className="py-3 text-right">
                        <button type="button" onClick={() => setExpandedStudent(expandedStudent === student.id ? "" : student.id)}
                          className="font-medium text-indigo-700 hover:underline">{expandedStudent === student.id ? "Hide" : "Details"}</button>
                        <button type="button" onClick={() => unenrollStudent(student)} title="Remove student from institution"
                          className="ml-3 text-rose-700 hover:text-rose-900"><Trash2 size={15} aria-label="Remove student" /></button>
                      </td>
                    </tr>
                    {expandedStudent === student.id && (
                      <tr className="border-b border-slate-200 bg-slate-50/70"><td colSpan={5} className="p-4">
                        <div className="grid gap-5 lg:grid-cols-2">
                          <section>
                            <div className="mb-4 flex flex-wrap items-end gap-2">
                              <label className="flex-1 text-xs font-medium text-slate-600">Department
                                <input value={departmentDrafts[student.id] ?? student.department ?? ""}
                                  onChange={(event) => setDepartmentDrafts((drafts) => ({ ...drafts, [student.id]: event.target.value }))}
                                  className="mt-1 block w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                              </label>
                              <button type="button" onClick={() => changeDepartment(student)} className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-white">Save department</button>
                            </div>
                            <h3 className="text-sm font-semibold text-slate-800">Skill profile</h3>
                            {student.skills.length ? <ul className="mt-2 space-y-2">
                              {student.skills.map((skill) => <li key={skill.id} className="text-xs text-slate-600">
                                <div className="mb-1 flex justify-between gap-3"><span>{skill.name}</span><span>Claimed {Math.round(skill.claimedLevel * 100)}% · {skill.verifiedLevel == null ? "Not verified" : `Verified ${Math.round(skill.verifiedLevel * 100)}%`}</span></div>
                                <div className="h-1.5 overflow-hidden rounded bg-slate-200"><div className="h-full rounded bg-emerald-600" style={{ width: `${Math.round(skill.effectiveLevel * 100)}%` }} /></div>
                              </li>)}
                            </ul> : <p className="mt-2 text-xs text-slate-500">No skills recorded.</p>}
                          </section>
                          <section className="space-y-4">
                            <div><h3 className="text-sm font-semibold text-slate-800">Learning activity</h3>
                              <p className="mt-1 text-xs text-slate-600">Resume analyses: {student.resumeAnalysis.total}{student.resumeAnalysis.latestStatus ? ` · Latest ${student.resumeAnalysis.latestStatus}` : ""}</p>
                              {student.resumeAnalysis.extractedSkills.length > 0 && <p className="mt-1 text-xs text-slate-600">Extracted: {student.resumeAnalysis.extractedSkills.join(", ")}</p>}
                              <p className="mt-1 text-xs text-slate-600">Roadmap: {student.roadmap ? `${student.roadmap.completedSteps}/${student.roadmap.totalSteps} steps · ${student.roadmap.role.replaceAll("_", " ")}` : "Not started"}</p>
                            </div>
                            <div><h3 className="text-sm font-semibold text-slate-800">Recent assessments</h3>
                              {student.assessmentAttempts.length ? <ul className="mt-1 space-y-1 text-xs text-slate-600">{student.assessmentAttempts.map((attempt) => <li key={attempt.id}>{attempt.title}: {attempt.correctAnswers}/{attempt.totalQuestions} correct · {new Date(attempt.createdAt).toLocaleDateString()}</li>)}</ul> : <p className="mt-1 text-xs text-slate-500">No assessment attempts.</p>}
                            </div>
                            <div><h3 className="text-sm font-semibold text-slate-800">Readiness history</h3>
                              {student.readinessHistory.length ? <ul className="mt-1 space-y-1 text-xs text-slate-600">{student.readinessHistory.map((entry, index) => <li key={`${entry.createdAt}-${index}`}>{entry.role.replaceAll("_", " ")}: {Math.round(entry.score)}% · {new Date(entry.createdAt).toLocaleDateString()}</li>)}</ul> : <p className="mt-1 text-xs text-slate-500">No scores recorded.</p>}
                            </div>
                          </section>
                        </div>
                      </td></tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
            </div>
            {!filteredStudents.length && <p className="mt-3 text-sm text-slate-500">No students match these filters.</p>}
          </>
        ) : <p className="text-sm text-slate-500">No students enrolled yet.</p>}
      </Card>
      </>}
      {activeSection === "overview" && <>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Batch readiness over time">
          <div className="h-64"><ResponsiveContainer width="100%" height="100%">
            <LineChart data={analytics.readinessHistory}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis dataKey="month" {...axis} /><YAxis domain={[0, 100]} {...axis} /><Tooltip />
              <Line type="monotone" dataKey="score" stroke="#6366f1" strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer></div>
        </Card>
        <Card title="Students below target by skill">
          {analytics.skillGaps.length ? (
            <div className="h-64"><ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.skillGaps.slice(0, 8)} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#e2e8f0" />
                <XAxis type="number" domain={[0, 100]} {...axis} /><YAxis type="category" dataKey="skill" width={110} {...axis} /><Tooltip cursor={{ fill: "#f1f5f9" }} />
                <Bar dataKey="gap" name="Students below target (%)" fill="#8b5cf6" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer></div>
          ) : (
            <p className="text-sm text-slate-500">No skill-gap data is available yet.</p>
          )}
        </Card>
      </div>
      </>}
      {activeSection === "team" && <>
        <Card title="Institution administrators">
          <form onSubmit={grantAdminAccess} className="flex flex-wrap items-end gap-3">
            <label className="min-w-60 flex-1 text-sm font-medium text-slate-700">Existing account email
              <input type="email" value={adminEmail} onChange={(event) => setAdminEmail(event.target.value)} required
                className="mt-2 block w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="staff@college.edu" />
            </label>
            <button type="submit" disabled={addingAdmin} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
              {addingAdmin ? "Adding..." : "Grant admin access"}
            </button>
          </form>
          <p className="mt-2 text-xs text-slate-500">The person must have an account. Granting admin access to a student removes their student membership at this institution.</p>
          {error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}
          <ul className="mt-5 divide-y divide-slate-100">
            {admins.map((admin) => <li key={admin.id} className="flex items-center justify-between gap-4 py-3">
              <div><p className="text-sm font-medium text-slate-800">{admin.fullName || "Administrator"}</p><p className="text-xs text-slate-500">{admin.email}{admin.isCurrentUser ? " · You" : ""}</p></div>
              <button type="button" disabled={admin.isCurrentUser || admins.length < 2} onClick={() => revokeAdminAccess(admin)}
                title={admin.isCurrentUser ? "You cannot remove your own access" : admins.length < 2 ? "At least one administrator must remain" : "Revoke administrator access"}
                className="rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-medium text-rose-700 disabled:cursor-not-allowed disabled:opacity-40">Remove</button>
            </li>)}
          </ul>
          {!admins.length && <p className="mt-3 text-sm text-slate-500">No administrators were found.</p>}
        </Card>
      </>}
      {activeSection === "benchmarks" && <>
        <Card title="Industry benchmarks">
          <p className="mb-4 text-sm text-slate-500">Add a public job description to extract and update role skill requirements. Do not submit confidential or private job listings.</p>
          <form onSubmit={submitBenchmark} className="grid gap-3 md:grid-cols-2">
            <label className="text-sm font-medium text-slate-700">Role
              <input required minLength={2} maxLength={80} value={benchmarkForm.role} onChange={(event) => setBenchmarkForm({ ...benchmarkForm, role: event.target.value })}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Backend Developer" />
            </label>
            <label className="text-sm font-medium text-slate-700">Job title
              <input required minLength={2} maxLength={160} value={benchmarkForm.title} onChange={(event) => setBenchmarkForm({ ...benchmarkForm, title: event.target.value })}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Software Engineer" />
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">Public source URL
              <input required type="url" value={benchmarkForm.sourceUrl} onChange={(event) => setBenchmarkForm({ ...benchmarkForm, sourceUrl: event.target.value })}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="https://company.example/jobs/role" />
            </label>
            <label className="text-sm font-medium text-slate-700 md:col-span-2">Public job description
              <textarea required minLength={100} maxLength={30000} rows={6} value={benchmarkForm.description} onChange={(event) => setBenchmarkForm({ ...benchmarkForm, description: event.target.value })}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 px-3 py-2" placeholder="Paste the public job description" />
            </label>
            <label className="flex items-start gap-2 text-sm text-slate-600 md:col-span-2">
              <input type="checkbox" required checked={benchmarkForm.confirmedPublic} onChange={(event) => setBenchmarkForm({ ...benchmarkForm, confirmedPublic: event.target.checked })} className="mt-1 accent-indigo-600" />
              I confirm this content is publicly available and contains no confidential information.
            </label>
            <div className="md:col-span-2"><button disabled={submittingBenchmark} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
              {submittingBenchmark ? "Analyzing..." : "Analyze and update benchmark"}
            </button></div>
          </form>
          {error && <p role="alert" className="mt-3 text-sm text-rose-600">{error}</p>}
        </Card>
        <Card title="Available role benchmarks">
          {benchmarks.length ? <div className="divide-y divide-slate-100">
            {benchmarks.map((benchmark) => <div key={benchmark.role} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div><h3 className="text-sm font-semibold text-slate-800">{benchmark.role.replaceAll("_", " ")}</h3><p className="mt-1 text-xs text-slate-500">{benchmark.skillCount} skills · {benchmark.sourceCount} job sources</p></div>
              {benchmark.sources.map((source) => <a key={source.id} href={source.sourceUrl} target="_blank" rel="noreferrer" className="text-xs font-medium text-indigo-700 underline">{source.title}</a>)}
            </div>)}
          </div> : <p className="text-sm text-slate-500">No role benchmarks are available yet.</p>}
        </Card>
      </>}
      {error && activeSection !== "students" && activeSection !== "team" && activeSection !== "benchmarks" && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      {enrollmentMessage && <p role="status" className="text-sm text-emerald-700">{enrollmentMessage}</p>}
      <p className="text-xs text-slate-500">Student account details and learning metrics are visible only to authorized administrators of this institution.</p>
    </>
  );
}
