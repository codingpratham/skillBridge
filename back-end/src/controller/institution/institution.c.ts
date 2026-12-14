import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import z from "zod";
import { db } from "../../prisma/db.js";
import { calculateReadiness, type Proficiency, type RequiredSkill } from "../../services/skill.s.js";

async function getAdminMembership(userId: string) {
  const memberships = await db.orm.public.InstitutionMembership.where({ userId }).all();
  return memberships.find((membership) => membership.role === "ADMIN");
}

export async function getInstitutionAnalytics(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });

  const adminMembership = await getAdminMembership(userId);
  if (!adminMembership) {
    return res.status(403).json({ error: "Institution administrator access is required" });
  }

  const [memberships, institution, snapshots, studentSkills, roleSkills, skills, targetRoles] =
    await Promise.all([
      db.orm.public.InstitutionMembership.where({ institutionId: adminMembership.institutionId }).all(),
      db.orm.public.Institution.where({ id: adminMembership.institutionId }).first(),
      db.orm.public.ReadinessSnapshot.all(),
      db.orm.public.StudentSkill.all(),
      db.orm.public.RoleSkill.all(),
      db.orm.public.Skill.all(),
      db.orm.public.TargetRole.all(),
    ]);

  if (!institution) return res.status(404).json({ error: "Institution not found" });
  const memberIds = new Set(memberships
    .filter((membership) => membership.role === "STUDENT")
    .map((membership) => membership.userId));

  const latestByUser = new Map<string, (typeof snapshots)[number]>();
  const monthlyByUser = new Map<string, Map<string, (typeof snapshots)[number]>>();
  for (const snapshot of snapshots) {
    if (!memberIds.has(snapshot.userId)) continue;
    const current = latestByUser.get(snapshot.userId);
    if (!current || current.createdAt < snapshot.createdAt) latestByUser.set(snapshot.userId, snapshot);

    const month = snapshot.createdAt.toISOString().slice(0, 7);
    const monthRows = monthlyByUser.get(month) ?? new Map();
    const previous = monthRows.get(snapshot.userId);
    if (!previous || previous.createdAt < snapshot.createdAt) monthRows.set(snapshot.userId, snapshot);
    monthlyByUser.set(month, monthRows);
  }

  const average = (values: number[]) => values.length
    ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length)
    : 0;
  const memberTargets = new Map<string, string>();
  for (const target of [...targetRoles].sort((left, right) => right.id.localeCompare(left.id))) {
    if (memberIds.has(target.userId) && !memberTargets.has(target.userId)) {
      memberTargets.set(target.userId, target.role);
    }
  }
  const skillById = new Map(skills.map((skill) => [skill.id, skill]));
  const studentSkillByUser = new Map<string, Map<string, Proficiency>>();
  for (const skill of studentSkills) {
    if (!memberIds.has(skill.userId)) continue;
    const userSkills = studentSkillByUser.get(skill.userId) ?? new Map<string, Proficiency>();
    userSkills.set(skill.skillId, {
      claimedLevel: skill.claimedLevel,
      verifiedLevel: skill.verifiedLevel,
    });
    studentSkillByUser.set(skill.userId, userSkills);
  }

  const gapCounts = new Map<string, { name: string; count: number; eligible: number }>();
  let analyzedStudents = 0;
  for (const memberId of memberIds) {
    const role = latestByUser.get(memberId)?.role ?? memberTargets.get(memberId);
    if (!role) continue;
    const requirements = roleSkills
      .filter((item) => item.role === role)
      .map((item): RequiredSkill => {
        const skill = skillById.get(item.skillId);
        if (!skill) throw new Error(`Role benchmark refers to unknown skill ${item.skillId}`);
        return {
          skillId: item.skillId,
          name: skill.name,
          weight: item.weight,
          targetLevel: item.targetLevel,
          demandFrequency: item.demandFrequency,
          learningDifficulty: item.learningDifficulty,
        };
      });
    if (requirements.length === 0) continue;
    const result = calculateReadiness(requirements, studentSkillByUser.get(memberId) ?? new Map());
    analyzedStudents += 1;
    for (const gap of result.skills) {
      const current = gapCounts.get(gap.skillId) ?? { name: gap.name, count: 0, eligible: 0 };
      current.eligible += 1;
      if (gap.status !== "matched") current.count += 1;
      gapCounts.set(gap.skillId, current);
    }
  }

  const months = [...monthlyByUser.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .slice(-6)
    .map(([month, rows]) => ({
      month,
      score: average([...rows.values()].map(({ score }) => score)),
    }));

  return res.json({
    institution: institution.name,
    studentCount: memberIds.size,
    analyzedCount: latestByUser.size,
    averageReadiness: average([...latestByUser.values()].map(({ score }) => score)),
    readinessHistory: months,
    analyzedStudents,
    skillGaps: [...gapCounts.values()]
      .map(({ name, count, eligible }) => ({
        skill: name,
        gap: eligible ? Math.round((count / eligible) * 100) : 0,
      }))
      .sort((left, right) => right.gap - left.gap),
  });
}

export async function getInstitutionStudents(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });
  const adminMembership = await getAdminMembership(userId);
  if (!adminMembership) return res.status(403).json({ error: "Institution administrator access is required" });

  const memberships = await db.orm.public.InstitutionMembership
    .where({ institutionId: adminMembership.institutionId }).all();
  const studentMemberships = memberships.filter((membership) => membership.role === "STUDENT");
  const [users, targets, snapshots, studentSkills, skills, attempts, assessments, resumeAnalyses, resumeSkills, roadmaps, roadmapSteps] = await Promise.all([
    db.orm.public.User.all(),
    db.orm.public.TargetRole.all(),
    db.orm.public.ReadinessSnapshot.all(),
    db.orm.public.StudentSkill.all(),
    db.orm.public.Skill.all(),
    db.orm.public.AssessmentAttempt.all(),
    db.orm.public.Assessment.all(),
    db.orm.public.ResumeAnalysis.all(),
    db.orm.public.ResumeSkill.all(),
    db.orm.public.LearningRoadmap.all(),
    db.orm.public.RoadmapStep.all(),
  ]);
  const studentIds = new Set(studentMemberships.map((membership) => membership.userId));
  const userById = new Map(users.map((user) => [user.id, user]));
  const skillById = new Map(skills.map((skill) => [skill.id, skill]));
  const assessmentById = new Map(assessments.map((assessment) => [assessment.id, assessment]));
  const targetByUser = new Map<string, string>();
  for (const target of targets) {
    if (studentIds.has(target.userId)) {
      targetByUser.set(target.userId, target.role);
    }
  }
  const readinessByUser = new Map<string, (typeof snapshots)[number]>();
  for (const snapshot of snapshots) {
    const previous = readinessByUser.get(snapshot.userId);
    if (!previous || previous.createdAt < snapshot.createdAt) readinessByUser.set(snapshot.userId, snapshot);
  }
  const skillRowsByUser = new Map<string, typeof studentSkills>();
  for (const row of studentSkills) {
    if (!studentIds.has(row.userId)) continue;
    skillRowsByUser.set(row.userId, [...(skillRowsByUser.get(row.userId) ?? []), row]);
  }
  const attemptsByUser = new Map<string, typeof attempts>();
  for (const attempt of attempts) {
    if (!studentIds.has(attempt.userId)) continue;
    attemptsByUser.set(attempt.userId, [...(attemptsByUser.get(attempt.userId) ?? []), attempt]);
  }
  const analysesByUser = new Map<string, typeof resumeAnalyses>();
  for (const analysis of resumeAnalyses) {
    if (!studentIds.has(analysis.userId)) continue;
    analysesByUser.set(analysis.userId, [...(analysesByUser.get(analysis.userId) ?? []), analysis]);
  }
  const roadmapsByUser = new Map<string, typeof roadmaps[number]>();
  for (const roadmap of roadmaps) {
    if (!studentIds.has(roadmap.userId)) continue;
    const previous = roadmapsByUser.get(roadmap.userId);
    if (!previous || previous.createdAt < roadmap.createdAt) roadmapsByUser.set(roadmap.userId, roadmap);
  }
  const stepsByRoadmap = new Map<string, typeof roadmapSteps>();
  for (const step of roadmapSteps) {
    stepsByRoadmap.set(step.roadmapId, [...(stepsByRoadmap.get(step.roadmapId) ?? []), step]);
  }
  const snapshotsByUser = new Map<string, typeof snapshots>();
  for (const snapshot of snapshots) {
    if (!studentIds.has(snapshot.userId)) continue;
    snapshotsByUser.set(snapshot.userId, [...(snapshotsByUser.get(snapshot.userId) ?? []), snapshot]);
  }

  const students = studentMemberships.flatMap((membership) => {
    const user = userById.get(membership.userId);
    if (!user) return [];
    const { password: _password, ...safeUser } = user;
    const latestSnapshot = readinessByUser.get(user.id);
    const userAnalyses = (analysesByUser.get(user.id) ?? [])
      .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
    const latestAnalysis = userAnalyses[0];
    const analysisIds = new Set(userAnalyses.map((analysis) => analysis.id));
    const extractedSkillIds = new Set(resumeSkills
      .filter((resumeSkill) => analysisIds.has(resumeSkill.analysisId))
      .map((resumeSkill) => resumeSkill.skillId));
    const latestRoadmap = roadmapsByUser.get(user.id);
    const userRoadmapSteps = latestRoadmap ? stepsByRoadmap.get(latestRoadmap.id) ?? [] : [];
    const userAttempts = (attemptsByUser.get(user.id) ?? [])
      .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
    return [{
      ...safeUser,
      department: membership.department,
      targetRole: targetByUser.get(user.id) ?? null,
      readiness: latestSnapshot?.score ?? null,
      readinessHistory: (snapshotsByUser.get(user.id) ?? [])
        .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
        .slice(0, 6)
        .map(({ role, score, createdAt }) => ({ role, score, createdAt })),
      skills: (skillRowsByUser.get(user.id) ?? []).flatMap((row) => {
        const skill = skillById.get(row.skillId);
        return skill ? [{
          id: skill.id,
          name: skill.name,
          claimedLevel: row.claimedLevel,
          verifiedLevel: row.verifiedLevel,
          effectiveLevel: row.verifiedLevel ?? row.claimedLevel * 0.7,
          updatedAt: row.updatedAt,
        }] : [];
      }).sort((left, right) => left.name.localeCompare(right.name)),
      assessmentAttempts: userAttempts.slice(0, 5).map((attempt) => ({
        id: attempt.id,
        title: assessmentById.get(attempt.assessmentId)?.title ?? "Skill assessment",
        score: attempt.score,
        correctAnswers: attempt.correctAnswers,
        totalQuestions: attempt.totalQuestions,
        createdAt: attempt.createdAt,
      })),
      resumeAnalysis: {
        total: userAnalyses.length,
        latestStatus: latestAnalysis?.status ?? null,
        latestAt: latestAnalysis?.createdAt ?? null,
        extractedSkills: [...extractedSkillIds].flatMap((id) => {
          const skill = skillById.get(id);
          return skill ? [skill.name] : [];
        }).sort(),
      },
      roadmap: latestRoadmap ? {
        role: latestRoadmap.role,
        createdAt: latestRoadmap.createdAt,
        completedSteps: userRoadmapSteps.filter((step) => step.completed).length,
        totalSteps: userRoadmapSteps.length,
      } : null,
    }];
  }).sort((left, right) => (left.fullName ?? left.email).localeCompare(right.fullName ?? right.email));

  return res.json({ students });
}

export async function enrollInstitutionStudent(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });
  const adminMembership = await getAdminMembership(userId);
  if (!adminMembership) return res.status(403).json({ error: "Institution administrator access is required" });

  const parsed = z.object({
    email: z.string().email().transform((email) => email.trim().toLowerCase()),
    department: z.string().trim().max(120).optional().default(""),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Provide a valid student email and department" });

  const student = await db.orm.public.User.where({ email: parsed.data.email }).first();
  if (!student) return res.status(404).json({ error: "No account found for that email. Ask the student to register first." });

  const currentMemberships = await db.orm.public.InstitutionMembership
    .where({ institutionId: adminMembership.institutionId, userId: student.id }).all();
  const existing = currentMemberships[0];
  if (existing?.role === "ADMIN") return res.status(409).json({ error: "An administrator cannot be enrolled as a student" });
  if (existing) {
    await db.orm.public.InstitutionMembership.where({ id: existing.id }).update({
      department: parsed.data.department || null,
    });
    return res.json({ enrolled: true, updated: true });
  }

  await db.orm.public.InstitutionMembership.create({
    id: randomUUID(),
    userId: student.id,
    institutionId: adminMembership.institutionId,
    role: "STUDENT",
    department: parsed.data.department || null,
  });
  return res.status(201).json({ enrolled: true, updated: false });
}

export async function updateInstitutionStudent(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });
  const adminMembership = await getAdminMembership(userId);
  if (!adminMembership) return res.status(403).json({ error: "Institution administrator access is required" });
  const studentId = req.params.studentId;
  if (typeof studentId !== "string") return res.status(400).json({ error: "Invalid student ID" });
  const parsed = z.object({ department: z.string().trim().max(120) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Department must be 120 characters or less" });

  const membership = await db.orm.public.InstitutionMembership
    .where({ institutionId: adminMembership.institutionId, userId: studentId }).first();
  if (!membership || membership.role !== "STUDENT") return res.status(404).json({ error: "Enrolled student not found" });
  await db.orm.public.InstitutionMembership.where({ id: membership.id }).update({
    department: parsed.data.department || null,
  });
  return res.json({ updated: true });
}

export async function removeInstitutionStudent(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });
  const adminMembership = await getAdminMembership(userId);
  if (!adminMembership) return res.status(403).json({ error: "Institution administrator access is required" });
  const studentId = req.params.studentId;
  if (typeof studentId !== "string") return res.status(400).json({ error: "Invalid student ID" });
  const membership = await db.orm.public.InstitutionMembership
    .where({ institutionId: adminMembership.institutionId, userId: studentId }).first();
  if (!membership || membership.role !== "STUDENT") return res.status(404).json({ error: "Enrolled student not found" });
  await db.orm.public.InstitutionMembership.where({ id: membership.id }).delete();
  return res.json({ removed: true });
}

export async function getInstitutionAdmins(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });
  const adminMembership = await getAdminMembership(userId);
  if (!adminMembership) return res.status(403).json({ error: "Institution administrator access is required" });
  const memberships = await db.orm.public.InstitutionMembership
    .where({ institutionId: adminMembership.institutionId }).all();
  const adminMemberships = memberships.filter((membership) => membership.role === "ADMIN");
  const users = await db.orm.public.User.all();
  const userById = new Map(users.map((user) => [user.id, user]));
  const admins = adminMemberships.flatMap((membership) => {
    const user = userById.get(membership.userId);
    if (!user) return [];
    return [{
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      isCurrentUser: user.id === userId,
    }];
  }).sort((left, right) => (left.fullName ?? left.email).localeCompare(right.fullName ?? right.email));
  return res.json({ admins });
}

export async function addInstitutionAdmin(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });
  const adminMembership = await getAdminMembership(userId);
  if (!adminMembership) return res.status(403).json({ error: "Institution administrator access is required" });
  const parsed = z.object({ email: z.string().trim().email().transform((email) => email.toLowerCase()) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Provide a valid account email" });
  const targetUser = await db.orm.public.User.where({ email: parsed.data.email }).first();
  if (!targetUser) return res.status(404).json({ error: "Create the account before granting administrator access" });

  const memberships = await db.orm.public.InstitutionMembership
    .where({ institutionId: adminMembership.institutionId, userId: targetUser.id }).all();
  const existingAdmin = memberships.find((membership) => membership.role === "ADMIN");
  if (existingAdmin) return res.status(409).json({ error: "This account is already an institution administrator" });
  const existingStudent = memberships.find((membership) => membership.role === "STUDENT");
  if (existingStudent) {
    await db.orm.public.InstitutionMembership.where({ id: existingStudent.id }).update({
      role: "ADMIN",
      department: null,
    });
  } else {
    await db.orm.public.InstitutionMembership.create({
      id: randomUUID(),
      userId: targetUser.id,
      institutionId: adminMembership.institutionId,
      role: "ADMIN",
      department: null,
    });
  }
  return res.status(201).json({ admin: { id: targetUser.id, email: targetUser.email, fullName: targetUser.fullName } });
}

export async function removeInstitutionAdmin(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });
  const adminMembership = await getAdminMembership(userId);
  if (!adminMembership) return res.status(403).json({ error: "Institution administrator access is required" });
  const targetId = req.params.adminId;
  if (typeof targetId !== "string") return res.status(400).json({ error: "Invalid administrator ID" });
  if (targetId === userId) return res.status(400).json({ error: "You cannot remove your own administrator access" });
  const targetMembership = await db.orm.public.InstitutionMembership
    .where({ institutionId: adminMembership.institutionId, userId: targetId }).first();
  if (!targetMembership || targetMembership.role !== "ADMIN") return res.status(404).json({ error: "Institution administrator not found" });
  const allMemberships = await db.orm.public.InstitutionMembership
    .where({ institutionId: adminMembership.institutionId }).all();
  if (allMemberships.filter((membership) => membership.role === "ADMIN").length < 2) {
    return res.status(409).json({ error: "An institution must retain at least one administrator" });
  }
  await db.orm.public.InstitutionMembership.where({ id: targetMembership.id }).delete();
  return res.json({ removed: true });
}
