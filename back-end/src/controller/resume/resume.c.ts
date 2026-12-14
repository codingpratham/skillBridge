import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import z from "zod";
import { skillCatalog } from "../../data/catalog.js";
import { db } from "../../prisma/db.js";
import { AI_SERVICE_URL } from "../../services/ai.s.js";

const extractionSchema = z.object({
  skills: z.array(z.object({
    name: z.string().min(1),
    claimedLevel: z.number().min(0).max(1),
  })),
});

const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");

export async function extractPdfData(pdfBuffer: Buffer, filename: string) {
  const form = new FormData();
  form.append(
    "resume",
    new Blob([new Uint8Array(pdfBuffer)], { type: "application/pdf" }),
    filename,
  );
  form.append("taxonomy", JSON.stringify(skillCatalog.map(({ id, name, aliases }) => ({
    id,
    name,
    aliases,
  }))));
  const response = await fetch(`${AI_SERVICE_URL}/resume/analyze`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(45_000),
  });
  if (!response.ok) {
    throw new Error(`AI resume service returned ${response.status}`);
  }
  return extractionSchema.parse(await response.json());
}

export async function uploadResume(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });
  const file = req.file;
  if (!file) return res.status(400).json({ error: "A PDF resume is required" });
  if (file.buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
    return res.status(415).json({ error: "The uploaded file is not a valid PDF" });
  }

  let extracted: z.infer<typeof extractionSchema>;
  try {
    extracted = await extractPdfData(file.buffer, file.originalname);
  } catch (error: unknown) {
    console.error("Resume extraction failed:", error);
    return res.status(503).json({ error: "Resume analysis is unavailable; try again later" });
  }

  const skills = await db.orm.public.Skill.all();
  const normalizedSkills = skills.flatMap((skill) => [
    normalize(skill.name),
    normalize(skill.slug),
    ...skill.aliases.map(normalize),
  ].map((alias) => [alias, skill] as const));
  const byAlias = new Map(normalizedSkills);
  const unknownSkills: string[] = [];

  const analysisId = randomUUID();
  await db.transaction(async (tx) => {
    await tx.orm.public.ResumeAnalysis.create({
      id: analysisId,
      userId,
      filename: file.originalname,
      status: "complete",
      error: null,
    });

    for (const extractedSkill of extracted.skills) {
      const canonical = byAlias.get(normalize(extractedSkill.name));
      if (!canonical) {
        unknownSkills.push(extractedSkill.name);
        continue;
      }

      await tx.orm.public.ResumeSkill.create({
        id: randomUUID(),
        analysisId,
        skillId: canonical.id,
        claimedLevel: extractedSkill.claimedLevel,
      });

      const existing = await tx.orm.public.StudentSkill
        .where({ userId, skillId: canonical.id })
        .first();
      if (existing) {
        await tx.orm.public.StudentSkill.where({ id: existing.id }).update({
          claimedLevel: extractedSkill.claimedLevel,
          updatedAt: new Date(),
        });
      } else {
        await tx.orm.public.StudentSkill.create({
          id: randomUUID(),
          userId,
          skillId: canonical.id,
          claimedLevel: extractedSkill.claimedLevel,
          verifiedLevel: null,
          updatedAt: new Date(),
        });
      }
    }
  });
  return res.status(201).json({
    analysisId,
    skills: extracted.skills.map((skill) => ({
      ...skill,
      canonicalName: byAlias.get(normalize(skill.name))?.name ?? null,
    })),
    unknownSkills,
  });
}

export async function getLatestResumeAnalysis(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });

  const analyses = await db.orm.public.ResumeAnalysis.where({ userId }).all();
  const latest = analyses.sort((left, right) =>
    right.createdAt.getTime() - left.createdAt.getTime(),
  )[0];
  if (!latest) return res.status(200).json({ analysis: null });

  const [resumeSkills, skills] = await Promise.all([
    db.orm.public.ResumeSkill.where({ analysisId: latest.id }).all(),
    db.orm.public.Skill.all(),
  ]);
  const names = new Map(skills.map((skill) => [skill.id, skill.name]));
  return res.status(200).json({
    analysis: {
      ...latest,
      skills: resumeSkills.map((skill) => ({
        name: names.get(skill.skillId) ?? "Unknown skill",
        claimedLevel: skill.claimedLevel,
      })),
    },
  });
}