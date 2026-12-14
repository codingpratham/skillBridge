export type Proficiency = {
  claimedLevel: number;
  verifiedLevel: number | null;
};

export type RequiredSkill = {
  skillId: string;
  name: string;
  weight: number;
  targetLevel: number;
  demandFrequency: number;
  learningDifficulty: number;
};

export type SkillGap = RequiredSkill & {
  claimedLevel: number;
  verifiedLevel: number | null;
  effectiveLevel: number;
  gap: number;
  status: "matched" | "weak" | "missing";
  priorityScore: number;
};

const isInRange = (value: number, min: number, max: number) =>
  Number.isFinite(value) && value >= min && value <= max;

export function calculateReadiness(
  requiredSkills: RequiredSkill[],
  studentSkills: Map<string, Proficiency>,
) {
  for (const required of requiredSkills) {
    if (!isInRange(required.targetLevel, 0, 1)) {
      throw new RangeError(`Invalid target level for skill ${required.skillId}`);
    }
    if (!isInRange(required.weight, 1, 5)) {
      throw new RangeError(`Invalid weight for skill ${required.skillId}`);
    }
    if (!isInRange(required.demandFrequency, 0, 1)) {
      throw new RangeError(`Invalid demand frequency for skill ${required.skillId}`);
    }
    if (!isInRange(required.learningDifficulty, 0, 1)) {
      throw new RangeError(`Invalid learning difficulty for skill ${required.skillId}`);
    }
  }

  const skills = requiredSkills.map((required): SkillGap => {
    const proficiency = studentSkills.get(required.skillId);
    const claimedLevel = proficiency?.claimedLevel ?? 0;
    const verifiedLevel = proficiency?.verifiedLevel ?? null;

    if (!isInRange(claimedLevel, 0, 1)) {
      throw new RangeError(`Invalid claimed level for skill ${required.skillId}`);
    }
    if (verifiedLevel !== null && !isInRange(verifiedLevel, 0, 1)) {
      throw new RangeError(`Invalid verified level for skill ${required.skillId}`);
    }

    const effectiveLevel = verifiedLevel ?? claimedLevel * 0.7;
    const gap = Math.max(0, required.targetLevel - effectiveLevel);
    const status = effectiveLevel >= required.targetLevel
      ? "matched"
      : effectiveLevel === 0
        ? "missing"
        : "weak";

    return {
      ...required,
      claimedLevel,
      verifiedLevel,
      effectiveLevel,
      gap,
      status,
      priorityScore: gap === 0
        ? 0
        : (gap * required.weight * required.demandFrequency) /
          Math.max(required.learningDifficulty, 0.1),
    };
  });

  const denominator = requiredSkills.reduce(
    (sum, skill) => sum + skill.weight * skill.targetLevel,
    0,
  );
  const numerator = skills.reduce(
    (sum, skill) => sum + skill.weight * skill.effectiveLevel,
    0,
  );

  return {
    score: denominator === 0 ? 0 : Math.min(100, (numerator / denominator) * 100),
    skills,
    prioritized: [...skills]
      .filter((skill) => skill.gap > 0)
      .sort((left, right) => right.priorityScore - left.priorityScore),
  };
}