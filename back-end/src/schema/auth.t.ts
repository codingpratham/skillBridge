import z from "zod";

export const registerSchema = z.object({
  fullName: z.string().min(1).max(100).optional(),
  name: z.string().min(1).max(100).optional(),
  email: z.string().email(),
  password: z.string().min(6).max(100)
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
    password: data.password
  };
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(100)
});

export const targetRoleSchema = z.object({
  role: z.enum(["BACKEND_DEVELOPER", "FRONTEND_DEVELOPER", "FULLSTACK_DEVELOPER"])
});
