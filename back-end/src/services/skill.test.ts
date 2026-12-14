import assert from "node:assert/strict";
import test from "node:test";
import { calculateReadiness, type RequiredSkill } from "./skill.s.js";

const typescriptRequirement: RequiredSkill = {
  skillId: "typescript",
  name: "TypeScript",
  weight: 5,
  targetLevel: 0.8,
  demandFrequency: 0.9,
  learningDifficulty: 0.5,
};
const postgresRequirement: RequiredSkill = {
  skillId: "postgres",
  name: "PostgreSQL",
  weight: 3,
  targetLevel: 0.6,
  demandFrequency: 0.7,
  learningDifficulty: 0.3,
};
const requirements = [typescriptRequirement, postgresRequirement];

test("readiness uses verified proficiency and discounts unverified claims", () => {
  const result = calculateReadiness(
    requirements,
    new Map([
      ["typescript", { claimedLevel: 0.8, verifiedLevel: 0.6 }],
      ["postgres", { claimedLevel: 0.5, verifiedLevel: null }],
    ]),
  );

  const [typescript, postgres] = result.skills;
  assert.ok(typescript);
  assert.ok(postgres);
  assert.equal(typescript.effectiveLevel, 0.6);
  assert.equal(postgres.effectiveLevel, 0.35);
  assert.equal(result.score, 69.82758620689656);
});

test("missing skills have zero proficiency and rank by weighted gap", () => {
  const result = calculateReadiness(requirements, new Map());

  assert.deepEqual(result.skills.map(({ status }) => status), ["missing", "missing"]);
  assert.equal(result.prioritized.at(0)?.skillId, "typescript");
});

test("an empty or zero-target benchmark has a zero readiness score", () => {
  assert.equal(calculateReadiness([], new Map()).score, 0);
  assert.equal(
    calculateReadiness(
      [{ ...typescriptRequirement, targetLevel: 0 }],
      new Map(),
    ).score,
    0,
  );
});

test("readiness is capped at 100 when verified proficiency exceeds targets", () => {
  const result = calculateReadiness(
    requirements,
    new Map([
      ["typescript", { claimedLevel: 1, verifiedLevel: 1 }],
      ["postgres", { claimedLevel: 1, verifiedLevel: 1 }],
    ]),
  );
  assert.equal(result.score, 100);
});

test("invalid proficiency values are rejected", () => {
  assert.throws(
    () => calculateReadiness(requirements, new Map([
      ["typescript", { claimedLevel: 1.1, verifiedLevel: null }],
    ])),
    RangeError,
  );
});
