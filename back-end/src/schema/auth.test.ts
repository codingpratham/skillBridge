import assert from "node:assert/strict";
import { test } from "node:test";
import { registerSchema } from "./auth.t.js";
import { getAdminRegistrationEmails } from "../utils/admin-registration.u.js";

test("registration defaults to student RBAC without target-role input", () => {
  const parsed = registerSchema.safeParse({
    fullName: "Student Example",
    email: "STUDENT@example.com",
    password: "student-password",
    targetRole: "BACKEND_DEVELOPER",
  });
  assert.equal(parsed.success, true);
  if (!parsed.success) return;
  assert.equal(parsed.data.accountType, "STUDENT");
  assert.equal(parsed.data.email, "student@example.com");
  assert.equal("targetRole" in parsed.data, false);
});

test("admin registration requires institution details but no invitation input", () => {
  const parsed = registerSchema.safeParse({
    fullName: "College Admin",
    email: "admin@example.com",
    password: "long-enough-admin-password",
    accountType: "ADMIN",
  });
  assert.equal(parsed.success, false);
});

test("admin registration accepts RBAC fields without an invitation and normalizes institution code", () => {
  const parsed = registerSchema.safeParse({
    fullName: "College Admin",
    email: "ADMIN@example.com",
    password: "long-enough-admin-password",
    accountType: "ADMIN",
    institutionName: "North Campus College",
    institutionCode: "north-campus",
  });
  assert.equal(parsed.success, true);
  if (!parsed.success) return;
  assert.equal(parsed.data.accountType, "ADMIN");
  assert.equal(parsed.data.institutionName, "North Campus College");
  assert.equal(parsed.data.institutionCode, "NORTH-CAMPUS");
  assert.equal(parsed.data.email, "admin@example.com");
  assert.equal("inviteCode" in parsed.data, false);
});

test("admin registration rejects passwords shorter than twelve characters", () => {
  const parsed = registerSchema.safeParse({
    fullName: "College Admin",
    email: "admin@example.com",
    password: "short-pass",
    accountType: "ADMIN",
    institutionName: "North Campus College",
    institutionCode: "NORTH-CAMPUS",
  });
  assert.equal(parsed.success, false);
});

test("registration rejects account types outside the RBAC enum", () => {
  const parsed = registerSchema.safeParse({
    fullName: "Unexpected Role",
    email: "person@example.com",
    password: "student-password",
    accountType: "SUPER_ADMIN",
  });
  assert.equal(parsed.success, false);
});

test("admin registration allowlist normalizes email casing and whitespace", () => {
  const emails = getAdminRegistrationEmails(" ADMIN@EXAMPLE.COM, second@example.com ");
  assert.deepEqual([...emails], ["admin@example.com", "second@example.com"]);
});

test("admin registration allowlist ignores empty entries", () => {
  assert.equal(getAdminRegistrationEmails(" , , ").size, 0);
});