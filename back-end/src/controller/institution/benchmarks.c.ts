import { createHash, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import type { Request, Response } from "express";
import z from "zod";
import { db } from "../../prisma/db.js";
import { AI_SERVICE_URL } from "../../services/ai.s.js";

const benchmarkRequestSchema = z.object({
  role: z.string().trim().min(2).max(80).regex(/^[A-Za-z0-9.#][A-Za-z0-9 .&/()+#-]*$/),
  title: z.string().trim().min(2).max(160).regex(/^[A-Za-z0-9.#][A-Za-z0-9 .,/&'()+#-]*$/),
  sourceUrl: z.string().url().max(2048).refine(isPublicHttpsUrl),
  description: z.string().trim().min(100).max(30_000),
  confirmedPublic: z.literal(true),
});

const generatedBenchmarkSchema = z.object({
  skills: z.array(z.object({
    name: z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9.#][A-Za-z0-9+#./()& _-]*$/),
    aliases: z.array(z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9.#][A-Za-z0-9+#./()& _-]*$/)).max(20).default([]),
    weight: z.number().int().min(1).max(10),
    targetLevel: z.number().min(0.3).max(1),
    demandFrequency: z.number().min(0.1).max(1),
    learningDifficulty: z.number().min(0.1).max(1),
  })).min(1).max(60),
});

function normalizeSkillName(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function skillSlug(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function isPublicHttpsUrl(value: string) {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    return url.protocol === "https:"
      && !url.username
      && !url.password
      && hostname.includes(".")
      && !hostname.endsWith(".local")
      && !hostname.endsWith(".localhost")
      && hostname !== "localhost"
      && isIP(hostname) === 0;
  } catch {
    return false;
  }
}

function redactContactDetails(text: string) {
  const withoutEmails = text.replace(
    /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    "[redacted email]",
  );
  return withoutEmails.replace(
    /(?<!\w)\+?\d[\d\s().-]{7,}\d(?!\w)/g,
    "[redacted phone]",
  );
}

async function isBenchmarkAdministrator(userId: string) {
  const [user, memberships] = await Promise.all([
    db.orm.public.User.where({ id: userId }).first(),
    db.orm.public.InstitutionMembership.where({ userId }).all(),
  ]);
  if (!user) return false;
  const configuredEmail = process.env.BENCHMARK_ADMIN_EMAIL?.trim().toLowerCase();
  return memberships.some((membership) => membership.role === "ADMIN")
    || Boolean(configuredEmail && user.email.toLowerCase() === configuredEmail);
}

export async function getBenchmarkAccess(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });
  return res.json({ canManageBenchmarks: await isBenchmarkAdministrator(userId) });
}

export async function getBenchmarkCatalog(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });
  if (!(await isBenchmarkAdministrator(userId))) {
    return res.status(403).json({ error: "Benchmark administrator access is required" });
  }
  const [roleSkills, jobDescriptions] = await Promise.all([
    db.orm.public.RoleSkill.all(),
    db.orm.public.JobDescription.all(),
  ]);
  const roles = [...new Set(roleSkills.map(({ role }) => role))].sort((left, right) => left.localeCompare(right));
  return res.json({
    roles: roles.map((role) => ({
      role,
      skillCount: roleSkills.filter((item) => item.role === role).length,
      sourceCount: jobDescriptions.filter((job) => job.role === role).length,
      sources: jobDescriptions
        .filter((job) => job.role === role)
        .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())
        .map(({ id, title, sourceUrl, createdAt }) => ({ id, title, sourceUrl, createdAt })),
    })),
  });
}

export async function ingestJobDescription(req: Request, res: Response) {
  const userId = req.userId;
  if (!userId) return res.status(401).json({ error: "Authentication required" });
  if (!(await isBenchmarkAdministrator(userId))) {
    return res.status(403).json({ error: "Benchmark administrator access is required" });
  }

  const parsed = benchmarkRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: "Provide a role, title, public HTTPS source URL, job description, and public-content confirmation",
    });
  }

  const description = parsed.data.description.replace(/\s+/g, " ").trim();
  const redactedDescription = redactContactDetails(description);
  const contentHash = createHash("sha256").update(redactedDescription.toLowerCase()).digest("hex");
  if (await db.orm.public.JobDescription.where({ contentHash }).first()) {
    return res.status(409).json({ error: "This job description has already been processed" });
  }

  let generated: z.infer<typeof generatedBenchmarkSchema>;
  try {
    const response = await fetch(`${AI_SERVICE_URL}/benchmarks/extract`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        role: parsed.data.role.replace(/\s+/g, " "),
        title: parsed.data.title,
        description: redactedDescription,
        confirmedPublic: true,
      }),
      signal: AbortSignal.timeout(70_000),
    });
    if (!response.ok) throw new Error(`AI benchmark service returned ${response.status}`);
    generated = generatedBenchmarkSchema.parse(await response.json());
  } catch (error: unknown) {
    console.error("Job description analysis failed:", error);
    return res.status(503).json({ error: "Job description analysis is unavailable; try again later" });
  }

  const allSkills = await db.orm.public.Skill.all();
  const aliases = new Map<string, (typeof allSkills)[number]>();
  for (const skill of allSkills) {
    for (const alias of [skill.name, skill.slug, ...skill.aliases]) {
      aliases.set(normalizeSkillName(alias), skill);
    }
  }
  const roleSkills = await db.orm.public.RoleSkill.all();
  const matchingRole = roleSkills.find(
    (benchmark) => benchmark.role.toLowerCase() === parsed.data.role.toLowerCase(),
  )?.role;
  const role = matchingRole ?? parsed.data.role.replace(/\s+/g, " ");
  const previousJobDescriptions = await db.orm.public.JobDescription.where({ role }).all();
  const roleSourceCount = previousJobDescriptions.length + 1;
  const existingBySkill = new Map(
    roleSkills
      .filter((benchmark) => benchmark.role === role)
      .map((benchmark) => [benchmark.skillId, benchmark] as const),
  );

  const jobDescriptionId = randomUUID();
  let skillsUpdated = 0;
  await db.transaction(async (tx) => {
    await tx.orm.public.JobDescription.create({
      id: jobDescriptionId,
      role,
      title: parsed.data.title,
      sourceUrl: parsed.data.sourceUrl,
      contentHash,
      submittedBy: userId,
    });

    const processedSkillIds = new Set<string>();
    for (const item of generated.skills) {
      const skillAliases = [...new Set([item.name, ...item.aliases])];
      let skill = skillAliases
        .map((alias) => aliases.get(normalizeSkillName(alias)))
        .find((match) => match);
      if (!skill) {
        const name = item.name.trim();
        const skillId = randomUUID();
        skill = await tx.orm.public.Skill.create({
          id: skillId,
          slug: skillSlug(name) || skillId,
          name,
          aliases: skillAliases.filter(
            (alias) => normalizeSkillName(alias) !== normalizeSkillName(name),
          ),
        });
        for (const alias of [skill.name, skill.slug, ...skill.aliases]) {
          aliases.set(normalizeSkillName(alias), skill);
        }
      }
      if (processedSkillIds.has(skill.id)) continue;
      processedSkillIds.add(skill.id);

      const existing = existingBySkill.get(skill.id);
      const oldSourceCount = existing?.sourceCount ?? 0;
      const sourceCount = oldSourceCount + 1;
      const aggregate = (previous: number | undefined, current: number, digits = 3) => {
        const previousCount = oldSourceCount > 0 ? oldSourceCount : 0;
        const total = ((previous ?? current) * previousCount + current) / (previousCount + 1);
        return digits === 0 ? Math.round(total) : Number(total.toFixed(digits));
      };
      const demandFrequency = Number((
        ((existing?.demandFrequency ?? 0) * previousJobDescriptions.length + item.demandFrequency)
        / roleSourceCount
      ).toFixed(3));
      const values = {
        role,
        skillId: skill.id,
        weight: aggregate(existing?.weight, item.weight, 0),
        targetLevel: aggregate(existing?.targetLevel, item.targetLevel),
        demandFrequency,
        learningDifficulty: aggregate(existing?.learningDifficulty, item.learningDifficulty),
        sourceCount,
      };

      if (existing) {
        await tx.orm.public.RoleSkill.where({ id: existing.id }).update(values);
        existingBySkill.set(skill.id, { ...existing, ...values });
      } else {
        const created = await tx.orm.public.RoleSkill.create({
          id: randomUUID(),
          ...values,
        });
        existingBySkill.set(skill.id, created);
      }
      skillsUpdated += 1;
    }

    for (const [skillId, benchmark] of existingBySkill) {
      if (processedSkillIds.has(skillId)) continue;
      const demandFrequency = Number((
        benchmark.demandFrequency * previousJobDescriptions.length / roleSourceCount
      ).toFixed(3));
      await tx.orm.public.RoleSkill.where({ id: benchmark.id }).update({ demandFrequency });
    }
  });

  return res.status(201).json({
    jobDescriptionId,
    role,
    skillsUpdated,
    source: { title: parsed.data.title, url: parsed.data.sourceUrl },
  });
}
