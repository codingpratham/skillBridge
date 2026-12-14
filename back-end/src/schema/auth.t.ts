import z from "zod";

export const registerSchema = z.object({
  fullName: z.string().trim().min(1).max(100).optional(),
  name: z.string().trim().min(1).max(100).optional(),
  email: z.string().trim().email().transform((email) => email.toLowerCase()),
  password: z.string().min(6).max(100),
  accountType: z.enum(["STUDENT", "ADMIN"]).default("STUDENT"),
  institutionName: z.string().trim().min(2).max(160).optional(),
  institutionCode: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9][A-Za-z0-9_-]*$/).transform((code) => code.toUpperCase()).optional(),
}).superRefine((data, ctx) => {
  if (data.accountType !== "ADMIN") return;
  if (data.password.length < 12) {
    ctx.addIssue({ code: "custom", message: "Administrator passwords must be at least 12 characters", path: ["password"] });
  }
  if (!data.institutionCode) {
    ctx.addIssue({ code: "custom", message: "Institution code is required for administrators", path: ["institutionCode"] });
  }
  if (!data.institutionName) {
    ctx.addIssue({ code: "custom", message: "Institution name is required for administrators", path: ["institutionName"] });
  }
}).transform((data, ctx) => {
  const fullName = data.fullName ?? data.name;
  if (!fullName) {
    ctx.addIssue({
      code: "custom",
      message: "fullName or name is required",
      path: ["fullName"]
    });
    return z.NEVER;
  }
  return {
    fullName,
    email: data.email,
    password: data.password,
    accountType: data.accountType,
    institutionName: data.institutionName,
    institutionCode: data.institutionCode,
  };
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(100)
});

export const targetRoleSchema = z.object({
  role: z.string().trim().min(2).max(80).regex(/^[A-Za-z0-9.#][A-Za-z0-9_ .&/()+#-]*$/)
});
