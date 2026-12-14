import assert from "node:assert/strict";
import { once } from "node:events";
import { after, before, test } from "node:test";
import app from "./app.js";
import { isGoogleOAuthConfigured } from "./config/passport.js";

let server: ReturnType<typeof app.listen>;
let baseUrl: string;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Test server did not bind to a TCP port");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

after(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

async function request(path: string, method = "GET", body?: unknown) {
  return fetch(`${baseUrl}${path}`, {
    method,
    ...(body === undefined ? {} : {
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
}

test("GET /health responds successfully", async () => {
  const response = await request("/health");
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok" });
});

test("POST /auth/register rejects invalid payloads", async () => {
  const response = await request("/auth/register", "POST", {});
  assert.equal(response.status, 400);
});

test("POST /auth/register rejects administrator signup without an institution code", async () => {
  const response = await request("/auth/register", "POST", {
    fullName: "Test Admin",
    email: "admin-test@example.invalid",
    password: "long-enough-password",
    accountType: "ADMIN",
  });
  assert.equal(response.status, 400);
});

test("POST /auth/register does not allow an unapproved administrator email", async () => {
  const response = await request("/auth/register", "POST", {
    fullName: "Test Admin",
    email: "not-allowlisted@example.invalid",
    password: "long-enough-admin-password",
    accountType: "ADMIN",
    institutionName: "Test College",
    institutionCode: "TEST-COLLEGE",
  });
  assert.equal(response.status, process.env.ADMIN_REGISTRATION_EMAILS ? 403 : 503);
});

test("POST /auth/login rejects invalid payloads", async () => {
  const response = await request("/auth/login", "POST", {});
  assert.equal(response.status, 400);
});

test("POST /auth/logout succeeds without a refresh cookie", async () => {
  const response = await request("/auth/logout", "POST", {});
  assert.equal(response.status, 200);
});

test("POST /auth/refresh rejects a missing refresh cookie", async () => {
  const response = await request("/auth/refresh", "POST", {});
  assert.equal(response.status, 401);
});

test("GET /auth/target-roles returns the public benchmark list", async () => {
  const response = await request("/auth/target-roles");
  assert.equal(response.status, 200);
  const body = await response.json() as { roles: unknown };
  assert.ok(Array.isArray(body.roles));
});

test("GET /auth/google responds according to OAuth configuration", async () => {
  const response = await request("/auth/google");
  assert.equal(response.status, isGoogleOAuthConfigured() ? 302 : 503);
});

test("GET /auth/google/callback rejects missing OAuth state", async () => {
  const response = await request("/auth/google/callback");
  assert.equal(response.status, 400);
});

test("legacy separate admin registration route is not mounted", async () => {
  const response = await request("/auth/admin-register", "POST", {});
  assert.equal(response.status, 404);
});

const protectedEndpoints: Array<[string, string, unknown?]> = [
  ["GET", "/auth/me"],
  ["GET", "/auth/user"],
  ["POST", "/auth/target-role", {}],
  ["GET", "/resume/latest"],
  ["POST", "/resume/upload", {}],
  ["GET", "/skills/gap"],
  ["GET", "/roadmap"],
  ["POST", "/roadmap", {}],
  ["PATCH", "/roadmap/roadmap-test/steps/step-test", {}],
  ["GET", "/assessment"],
  ["GET", "/assessment/assessment-test"],
  ["POST", "/assessment/assessment-test/submit", {}],
  ["GET", "/college/analytics"],
  ["GET", "/college/students"],
  ["POST", "/college/students", {}],
  ["PATCH", "/college/students/student-test", {}],
  ["DELETE", "/college/students/student-test"],
  ["GET", "/college/admins"],
  ["POST", "/college/admins", {}],
  ["DELETE", "/college/admins/admin-test"],
  ["GET", "/college/benchmarks/access"],
  ["GET", "/college/benchmarks"],
  ["POST", "/college/benchmarks/job-descriptions", {}],
];

for (const [method, path, body] of protectedEndpoints) {
  test(`${method} ${path} requires authentication`, async () => {
    const response = await request(path, method, body);
    assert.equal(response.status, 401);
  });
}