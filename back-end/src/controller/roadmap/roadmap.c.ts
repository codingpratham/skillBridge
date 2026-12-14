import { randomUUID } from "node:crypto";
import type { Request, Response } from "express";
import z from "zod";
import { db } from "../../prisma/db.js";
import { AI_SERVICE_URL } from "../../services/ai.s.js";
import { getSkillGapForUser, getTargetRole } from "../skills/skills.c.js";

const roadmapSchema = z.object({
  weeks: z.number().int().min(4).max(8).optional(),
  role: z.string().trim().min(2).max(80).optional(),
});
const generatedRoadmapSchema = z.object({
  steps: z.array(z.object({
    week: z.number().int().min(1).max(8),
    title: z.string().min(1).max(120),
    description: z.string().min(1).max(1000),
    tasks: z.array(z.string().min(1).max(300)).min(1).max(8),
  })).min(1).max(8),
});

async function requestRoadmap(
  role: string,
  weeks: number,
  skills: Array<{ name: string; gap: number; priorityScore: number }>,
) {
  const response = await fetch(`${AI_SERVICE_URL}/roadmap/generate`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ role, weeks, skills }),
    signal: AbortSignal.timeout(45_000),
  });
  if (!response.ok) throw new Error(`AI roadmap service returned ${response.status}`);
  return generatedRoadmapSchema.parse(await response.json());
}

const learningResources = [
  { match: /javascript|js\b/i, label: "JavaScript Guide", url: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide" },
  { match: /typescript|\bts\b/i, label: "TypeScript Handbook", url: "https://www.typescriptlang.org/docs/handbook/intro.html" },
  { match: /react/i, label: "React Learn", url: "https://react.dev/learn" },
  { match: /node(?:\.js)?|backend|back-end/i, label: "Node.js Learn", url: "https://nodejs.org/en/learn" },
  { match: /sql|postgres/i, label: "PostgreSQL Tutorial", url: "https://www.postgresql.org/docs/current/tutorial.html" },
  { match: /docker|container/i, label: "Docker Get Started", url: "https://docs.docker.com/get-started/" },
  { match: /test|jest|vitest/i, label: "Vitest Guide", url: "https://vitest.dev/guide/" },
  { match: /system design|architecture|scalab/i, label: "System Design Primer", url: "https://github.com/donnemartin/system-design-primer" },
  { match: /python/i, label: "Python Tutorial", url: "https://docs.python.org/3/tutorial/" },
  { match: /html|css|frontend|front-end/i, label: "MDN Web Development", url: "https://developer.mozilla.org/en-US/docs/Learn" },
];

function addLearningResources<T extends { title: string; description: string; tasks: readonly string[] }>(step: T) {
  const content = `${step.title} ${step.description} ${step.tasks.join(" ")}`;
  const resources = learningResources
    .filter(({ match }) => match.test(content))
    .slice(0, 3)
    .map(({ label, url }) => ({ label, url }));
  if (!resources.length) {
    resources.push({ label: "Developer learning paths", url: "https://roadmap.sh/" });
  }
  return { ...step, resources };
}

export async function getRoadmap(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });

  const roadmaps = await db.orm.public.LearningRoadmap.where({ userId }).all();
  const latest = roadmaps.sort((left, right) =>
    right.createdAt.getTime() - left.createdAt.getTime(),
  )[0];
  if (!latest) return res.status(200).json({ roadmap: null });

  const steps = (await db.orm.public.RoadmapStep.where({ roadmapId: latest.id }).all())
    .sort((left, right) => left.week - right.week)
    .map(addLearningResources);
  const canStartNew = steps.length > 0 && steps.every((step) => step.completed);
  return res.json({
    roadmap: {
      ...latest,
      steps,
      canStartNew,
    },
  });
}

export async function generateRoadmap(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });

  const parsed = roadmapSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Weeks must be an integer from 4 to 8" });
  const existingRoadmaps = await db.orm.public.LearningRoadmap.where({ userId }).all();
  const latestRoadmap = existingRoadmaps.sort(
    (left, right) => right.createdAt.getTime() - left.createdAt.getTime(),
  )[0];
  if (latestRoadmap) {
    const currentSteps = await db.orm.public.RoadmapStep.where({ roadmapId: latestRoadmap.id }).all();
    const canReplace = currentSteps.length > 0 && currentSteps.every((step) => step.completed);
    if (!canReplace) {
      return res.status(409).json({ error: "Complete your current roadmap before starting another" });
    }
  }
  let targetRole: string;
  try {
    targetRole = await getTargetRole(userId, parsed.data.role);
  } catch (error: unknown) {
    if (error instanceof RangeError || error instanceof TypeError) {
      return res.status(400).json({ error: error.message });
    }
    throw error;
  }
  const role = targetRole.trim();
  if (!role) return res.status(400).json({ error: "Invalid target role" });
  const gap = await getSkillGapForUser(userId, role);
  const skills = gap.prioritized.length
    ? gap.prioritized.map(({ name, gap: amount, priorityScore }) => ({
      name,
      gap: amount,
      priorityScore,
    }))
    : gap.skills.map(({ name, targetLevel, weight, demandFrequency }) => ({
      name,
      gap: Math.max(0.1, targetLevel * 0.25),
      priorityScore: weight * demandFrequency,
    }));

  let generated: z.infer<typeof generatedRoadmapSchema>;
  try {
    generated = await requestRoadmap(role, parsed.data.weeks ?? 4, skills);
  } catch (error: unknown) {
    console.error("Roadmap generation failed:", error);
    return res.status(503).json({ error: "Roadmap generation is unavailable; try again later" });
  }

  const roadmapId = randomUUID();
  const generatedSteps = generated.steps.map((step) => ({
    ...step,
    id: randomUUID(),
    roadmapId,
    completed: false,
  }));
  await db.transaction(async (tx) => {
    const targets = await tx.orm.public.TargetRole.where({ userId }).all();
    if (targets.length) {
      for (const target of targets) {
        await tx.orm.public.TargetRole.where({ id: target.id }).update({ role });
      }
    } else {
      await tx.orm.public.TargetRole.create({
        id: randomUUID(),
        userId,
        role,
      });
    }
    await tx.orm.public.LearningRoadmap.create({
      id: roadmapId,
      userId,
      role,
    });
    for (const step of generatedSteps) {
      await tx.orm.public.RoadmapStep.create({
        ...step,
      });
    }
  });
  return res.status(201).json({
    roadmap: {
      id: roadmapId,
      userId,
      role,
      steps: generatedSteps.map(addLearningResources),
      canStartNew: false,
    },
  });
}

export async function updateRoadmapStep(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });
  const roadmapId = req.params.roadmapId;
  const stepId = req.params.stepId;
  if (typeof roadmapId !== "string" || typeof stepId !== "string") {
    return res.status(400).json({ error: "Invalid roadmap or step ID" });
  }
  const parsed = z.object({ completed: z.boolean() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "completed must be a boolean" });

  const roadmap = await db.orm.public.LearningRoadmap
    .where({ id: roadmapId, userId })
    .first();
  if (!roadmap) return res.status(404).json({ error: "Roadmap not found" });

  const step = await db.orm.public.RoadmapStep
    .where({ id: stepId, roadmapId: roadmap.id })
    .first();
  if (!step) return res.status(404).json({ error: "Roadmap step not found" });

  await db.orm.public.RoadmapStep.where({ id: step.id }).update({
    completed: parsed.data.completed,
  });
  return res.json({ id: step.id, completed: parsed.data.completed });
}