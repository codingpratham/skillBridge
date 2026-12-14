import "dotenv/config";
import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "../prisma/db.js";

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD;
const institutionName = process.env.INSTITUTION_NAME?.trim();
const fullName = process.env.ADMIN_NAME?.trim() || email?.split("@")[0]?.replace(/[._-]+/g, " ");
const generatedInstitutionCode = institutionName
  ?.normalize("NFKD")
  .replace(/[^a-zA-Z0-9]+/g, "-")
  .replace(/^-|-$/g, "")
  .slice(0, 40)
  .toUpperCase();
const institutionCode = process.env.INSTITUTION_CODE?.trim().toUpperCase() || generatedInstitutionCode;

async function bootstrapAdmin() {
  if (!email || !password || !fullName || !institutionName || !institutionCode) {
    throw new Error("Set ADMIN_EMAIL, ADMIN_PASSWORD, and INSTITUTION_NAME. ADMIN_NAME and INSTITUTION_CODE are optional.");
  }
  if (password.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters");
  if (!/^[A-Z0-9][A-Z0-9_-]{1,39}$/.test(institutionCode)) {
    throw new Error("INSTITUTION_CODE must be 2-40 letters, numbers, underscores, or hyphens");
  }

  const [existingUser, existingInstitution] = await Promise.all([
    db.orm.public.User.where({ email }).first(),
    db.orm.public.Institution.where({ code: institutionCode }).first(),
  ]);
  const passwordHash = existingUser ? undefined : await bcrypt.hash(password, 12);
  const institutionId = existingInstitution?.id ?? randomUUID();
  const userId = existingUser?.id ?? randomUUID();

  await db.transaction(async (tx) => {
    if (!existingInstitution) {
      await tx.orm.public.Institution.create({
        id: institutionId,
        code: institutionCode,
        name: institutionName,
      });
    }
    if (!existingUser) {
      await tx.orm.public.User.create({
        id: userId,
        email,
        fullName,
        password: passwordHash!,
      });
    }

    const memberships = await tx.orm.public.InstitutionMembership
      .where({ institutionId, userId }).all();
    if (!memberships.some((membership) => membership.role === "ADMIN")) {
      await tx.orm.public.InstitutionMembership.create({
        id: randomUUID(),
        userId,
        institutionId,
        role: "ADMIN",
        department: null,
      });
    }
  });

  console.log(`Administrator access is ready for ${email} at ${institutionName}.`);
}

bootstrapAdmin()
  .catch((error: unknown) => {
    console.error("Failed to bootstrap college administrator:", error);
    process.exitCode = 1;
  });