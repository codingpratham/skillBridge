import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import { db } from "../../prisma/db.js";
import { calculateReadiness, type RequiredSkill } from "../../services/skill.s.js";

const roleKey = (value: string) =>
  value.toLowerCase().replace(/[_\s-]+/g, " ").replace(/\s+/g, " ").trim();

export async function getTargetRole(userId: string, requestedRole?: unknown) {
  const benchmarks = await db.orm.public.RoleSkill.all();

  if (requestedRole !== undefined) {
    if (typeof requestedRole !== "string" || !requestedRole.trim()) {
      throw new TypeError("Invalid target role");
    }
    const benchmark = benchmarks.find(
      (item) => roleKey(item.role) === roleKey(requestedRole),
    );
    if (!benchmark) throw new RangeError("Choose a role with an available industry benchmark");
    return benchmark.role;
  }

  const targets = await db.orm.public.TargetRole.where({ userId }).all();
  if (!targets.length) throw new RangeError("Choose a target role before analyzing skill gaps");

  for (const target of targets) {
    const benchmark = benchmarks.find(
      (item) => roleKey(item.role) === roleKey(target.role),
    );
    if (benchmark) return benchmark.role;
  }

  throw new RangeError("Choose a role with an available industry benchmark");
}

export async function getSkillGapForUser(userId: string, role: string) {
  const [roleSkills, skills, studentSkills] = await Promise.all([
    db.orm.public.RoleSkill.all(),
    db.orm.public.Skill.all(),
    db.orm.public.StudentSkill.where({ userId }).all(),
  ]);
  const skillById = new Map(skills.map((skill) => [skill.id, skill]));
  const requirements = roleSkills
    .filter((required) => required.role === role)
    .map((required): RequiredSkill => {
      const skill = skillById.get(required.skillId);
      if (!skill) {
        throw new Error(`Role benchmark refers to unknown skill ${required.skillId}`);
      }
      return {
        skillId: required.skillId,
        name: skill.name,
        weight: required.weight,
        targetLevel: required.targetLevel,
        demandFrequency: required.demandFrequency,
        learningDifficulty: required.learningDifficulty,
      };
    });

  if (requirements.length === 0) {
    throw new RangeError(`No benchmark is configured for ${role}`);
  }

  const proficiencyBySkill = new Map(
    studentSkills.map((skill) => [
      skill.skillId,
      { claimedLevel: skill.claimedLevel, verifiedLevel: skill.verifiedLevel },
    ]),
  );
  return { role, ...calculateReadiness(requirements, proficiencyBySkill) };
}

export async function getSkillGap(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });

  try {
    const role = await getTargetRole(userId, req.query.role);
    const result = await getSkillGapForUser(userId, role);
    await db.orm.public.ReadinessSnapshot.create({
      id: randomUUID(),
      userId,
      role,
      score: result.score,
    });
    return res.status(200).json(result);
  } catch (error: unknown) {
    if (error instanceof TypeError || error instanceof RangeError) {
      return res.status(400).json({ error: error.message });
    }
    console.error("Failed to calculate the skill gap:", error);
    return res.status(500).json({ error: "Failed to calculate skill gap" });
  }
}