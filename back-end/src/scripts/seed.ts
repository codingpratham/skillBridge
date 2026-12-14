import { assessmentSeeds, roleSkills, skillCatalog } from "../data/catalog.js";
import { db } from "../prisma/db.js";

async function seed() {
  await db.transaction(async (tx) => {
    const existingSkills = await tx.orm.public.Skill.all();
    const existingRoleSkills = await tx.orm.public.RoleSkill.all();
    const existingAssessments = await tx.orm.public.Assessment.all();
    const existingQuestions = await tx.orm.public.AssessmentQuestion.all();
    const skillIds = new Set(existingSkills.map(({ id }) => id));
    const roleSkillIds = new Set(existingRoleSkills.map(({ id }) => id));
    const assessmentIds = new Set(existingAssessments.map(({ id }) => id));
    const questionIds = new Set(existingQuestions.map(({ id }) => id));

    for (const skill of skillCatalog) {
      if (!skillIds.has(skill.id)) {
        await tx.orm.public.Skill.create({
          id: skill.id,
          slug: skill.id,
          name: skill.name,
          aliases: [...skill.aliases],
        });
      }
    }

    for (const roleSkill of roleSkills) {
      if (!roleSkillIds.has(roleSkill.id)) {
        await tx.orm.public.RoleSkill.create(roleSkill);
      }
    }

    for (const assessment of assessmentSeeds) {
      if (!assessmentIds.has(assessment.id)) {
        await tx.orm.public.Assessment.create({
          id: assessment.id,
          skillId: assessment.skillId,
          title: assessment.title,
        });
      }
      for (const [index, question] of assessment.questions.entries()) {
        const id = `${assessment.id}:${index + 1}`;
        if (questionIds.has(id)) continue;
        await tx.orm.public.AssessmentQuestion.create({
          id,
          assessmentId: assessment.id,
          skillId: assessment.skillId,
          ...question,
          options: [...question.options],
        });
      }
    }
  });
}

seed().catch((error: unknown) => {
  console.error("Failed to seed the SkillBridge catalog:", error);
  process.exitCode = 1;
});
