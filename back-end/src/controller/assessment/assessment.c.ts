import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import z from "zod";
import { db } from "../../prisma/db.js";

const answersSchema = z.object({
  answers: z.array(z.number().int().nonnegative()),
});

export async function listAssessments(_req: Request, res: Response) {
  const [assessments, skills] = await Promise.all([
    db.orm.public.Assessment.all(),
    db.orm.public.Skill.all(),
  ]);
  const skillNames = new Map(skills.map((skill) => [skill.id, skill.name]));
  return res.json({
    assessments: assessments.map((assessment) => ({
      id: assessment.id,
      skillId: assessment.skillId,
      title: assessment.title,
      skillName: skillNames.get(assessment.skillId) ?? "Skill",
    })),
  });
}

export async function getAssessment(req: Request, res: Response) {
  const assessmentId = req.params.assessmentId;
  if (typeof assessmentId !== "string") return res.status(400).json({ error: "Invalid assessment ID" });
  const assessment = await db.orm.public.Assessment
    .where({ id: assessmentId })
    .first();
  if (!assessment) return res.status(404).json({ error: "Assessment not found" });

  const questions = await db.orm.public.AssessmentQuestion
    .where({ assessmentId: assessment.id })
    .all()
    .then((rows) => rows.sort((left, right) => left.id.localeCompare(right.id)));
  return res.json({
    assessment: { id: assessment.id, title: assessment.title },
    questions: questions.map(({ id, prompt, options }) => ({ id, prompt, options })),
  });
}

export async function submitAssessment(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });
  const assessmentId = req.params.assessmentId;
  if (typeof assessmentId !== "string") return res.status(400).json({ error: "Invalid assessment ID" });

  const parsed = answersSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Answers must be an array of option indexes" });

  const assessment = await db.orm.public.Assessment
    .where({ id: assessmentId })
    .first();
  if (!assessment) return res.status(404).json({ error: "Assessment not found" });

  const questions = await db.orm.public.AssessmentQuestion
    .where({ assessmentId: assessment.id })
    .all()
    .then((rows) => rows.sort((left, right) => left.id.localeCompare(right.id)));
  if (questions.length === 0 || parsed.data.answers.length !== questions.length) {
    return res.status(400).json({ error: "Submit one answer for every assessment question" });
  }
  if (parsed.data.answers.some((answer, index) => answer >= (questions[index]?.options.length ?? 0))) {
    return res.status(400).json({ error: "An answer index is outside the available options" });
  }

  const correctAnswers = questions.reduce(
    (count, question, index) =>
      count + (parsed.data.answers[index] === question.answerIndex ? 1 : 0),
    0,
  );
  const score = Math.round((correctAnswers / questions.length) * 100);
  const verifiedLevel = score / 100;
  const attemptId = randomUUID();
  await db.transaction(async (tx) => {
    const studentSkill = await tx.orm.public.StudentSkill
      .where({ userId, skillId: assessment.skillId })
      .first();

    if (studentSkill) {
      await tx.orm.public.StudentSkill.where({ id: studentSkill.id }).update({
        verifiedLevel,
        updatedAt: new Date(),
      });
    } else {
      await tx.orm.public.StudentSkill.create({
        id: randomUUID(),
        userId,
        skillId: assessment.skillId,
        claimedLevel: 0,
        verifiedLevel,
        updatedAt: new Date()
      });
    }

    await tx.orm.public.AssessmentAttempt.create({
      id: attemptId,
      assessmentId: assessment.id,
      userId,
      score,
      correctAnswers,
      totalQuestions: questions.length,
    });
  });

  return res.status(201).json({
    attemptId,
    score,
    correctAnswers,
    totalQuestions: questions.length,
    verifiedLevel,
  });
}