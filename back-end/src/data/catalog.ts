import type { RequiredSkill } from "../services/skill.s.js";

export const skillCatalog = [
  { id: "javascript", name: "JavaScript", aliases: ["js", "ecmascript"] },
  { id: "typescript", name: "TypeScript", aliases: ["ts"] },
  { id: "react", name: "React", aliases: ["react.js", "reactjs"] },
  { id: "nodejs", name: "Node.js", aliases: ["node", "nodejs"] },
  { id: "postgresql", name: "PostgreSQL", aliases: ["postgres", "postgresql"] },
  { id: "sql", name: "SQL", aliases: ["sql", "structured query language"] },
  { id: "docker", name: "Docker", aliases: ["docker"] },
  { id: "system-design", name: "System Design", aliases: ["system design", "architecture"] },
  { id: "testing", name: "Software Testing", aliases: ["testing", "unit testing", "jest"] },
  { id: "python", name: "Python", aliases: ["python", "py"] },
  { id: "html-css", name: "HTML and CSS", aliases: ["html", "css", "html css"] },
] as const;

type Role = "BACKEND_DEVELOPER" | "FRONTEND_DEVELOPER" | "FULLSTACK_DEVELOPER";

type RoleSkillSeed = Omit<RequiredSkill, "name"> & { role: Role };

const roleSkillRows: RoleSkillSeed[] = [
  { skillId: "javascript", role: "BACKEND_DEVELOPER", weight: 3, targetLevel: 0.7, demandFrequency: 0.7, learningDifficulty: 0.3 },
  { skillId: "nodejs", role: "BACKEND_DEVELOPER", weight: 5, targetLevel: 0.8, demandFrequency: 0.9, learningDifficulty: 0.6 },
  { skillId: "sql", role: "BACKEND_DEVELOPER", weight: 4, targetLevel: 0.75, demandFrequency: 0.8, learningDifficulty: 0.5 },
  { skillId: "docker", role: "BACKEND_DEVELOPER", weight: 4, targetLevel: 0.7, demandFrequency: 0.75, learningDifficulty: 0.6 },
  { skillId: "system-design", role: "BACKEND_DEVELOPER", weight: 5, targetLevel: 0.7, demandFrequency: 0.8, learningDifficulty: 0.8 },
  { skillId: "testing", role: "BACKEND_DEVELOPER", weight: 3, targetLevel: 0.7, demandFrequency: 0.65, learningDifficulty: 0.4 },
  { skillId: "javascript", role: "FRONTEND_DEVELOPER", weight: 5, targetLevel: 0.8, demandFrequency: 0.9, learningDifficulty: 0.3 },
  { skillId: "typescript", role: "FRONTEND_DEVELOPER", weight: 4, targetLevel: 0.75, demandFrequency: 0.8, learningDifficulty: 0.5 },
  { skillId: "react", role: "FRONTEND_DEVELOPER", weight: 5, targetLevel: 0.8, demandFrequency: 0.9, learningDifficulty: 0.6 },
  { skillId: "html-css", role: "FRONTEND_DEVELOPER", weight: 4, targetLevel: 0.8, demandFrequency: 0.85, learningDifficulty: 0.3 },
  { skillId: "testing", role: "FRONTEND_DEVELOPER", weight: 3, targetLevel: 0.7, demandFrequency: 0.7, learningDifficulty: 0.4 },
  { skillId: "javascript", role: "FULLSTACK_DEVELOPER", weight: 5, targetLevel: 0.8, demandFrequency: 0.9, learningDifficulty: 0.3 },
  { skillId: "typescript", role: "FULLSTACK_DEVELOPER", weight: 4, targetLevel: 0.7, demandFrequency: 0.75, learningDifficulty: 0.5 },
  { skillId: "react", role: "FULLSTACK_DEVELOPER", weight: 4, targetLevel: 0.7, demandFrequency: 0.8, learningDifficulty: 0.6 },
  { skillId: "nodejs", role: "FULLSTACK_DEVELOPER", weight: 5, targetLevel: 0.8, demandFrequency: 0.9, learningDifficulty: 0.6 },
  { skillId: "sql", role: "FULLSTACK_DEVELOPER", weight: 4, targetLevel: 0.7, demandFrequency: 0.75, learningDifficulty: 0.5 },
  { skillId: "docker", role: "FULLSTACK_DEVELOPER", weight: 3, targetLevel: 0.6, demandFrequency: 0.65, learningDifficulty: 0.6 },
  { skillId: "testing", role: "FULLSTACK_DEVELOPER", weight: 3, targetLevel: 0.7, demandFrequency: 0.65, learningDifficulty: 0.4 },
  { skillId: "system-design", role: "FULLSTACK_DEVELOPER", weight: 4, targetLevel: 0.6, demandFrequency: 0.7, learningDifficulty: 0.8 },
];

export const roleSkills = roleSkillRows.map((row) => ({
  ...row,
  id: `${row.role}:${row.skillId}`,
}));

export const assessmentSeeds = [
  {
    id: "javascript-basics",
    skillId: "javascript",
    title: "JavaScript Fundamentals",
    questions: [
      { prompt: "Which keyword declares a block-scoped variable that can be reassigned?", options: ["const", "let", "static", "define"], answerIndex: 1 },
      { prompt: "What does Array.map() return?", options: ["The original array", "A new transformed array", "A boolean", "The first element"], answerIndex: 1 },
      { prompt: "Which value represents an intentionally absent object property?", options: ["0", "false", "undefined", "NaN"], answerIndex: 2 },
    ],
  },
  {
    id: "react-basics",
    skillId: "react",
    title: "React Fundamentals",
    questions: [
      { prompt: "Which hook runs an effect after rendering?", options: ["useMemo", "useEffect", "useRef", "useId"], answerIndex: 1 },
      { prompt: "What should a React list item have to help reconciliation?", options: ["A stable key", "A ref", "A class", "A portal"], answerIndex: 0 },
      { prompt: "Props passed to a component should generally be treated as:", options: ["Mutable globals", "Read-only inputs", "DOM events", "Database rows"], answerIndex: 1 },
    ],
  },
  {
    id: "nodejs-basics",
    skillId: "nodejs",
    title: "Node.js Fundamentals",
    questions: [
      { prompt: "Which module is built into Node.js for working with file paths?", options: ["path", "react", "express", "vite"], answerIndex: 0 },
      { prompt: "What does a Promise represent?", options: ["A future asynchronous result", "A thread", "A file descriptor", "A database table"], answerIndex: 0 },
      { prompt: "Which HTTP status code indicates successful resource creation?", options: ["200", "201", "301", "404"], answerIndex: 1 },
    ],
  },
  {
    id: "sql-basics",
    skillId: "sql",
    title: "SQL Fundamentals",
    questions: [
      { prompt: "Which SQL clause filters grouped rows?", options: ["WHERE", "ORDER BY", "HAVING", "LIMIT"], answerIndex: 2 },
      { prompt: "What does a primary key guarantee?", options: ["Rows are unique and non-null", "Rows are sorted", "Columns are encrypted", "Queries are cached"], answerIndex: 0 },
      { prompt: "Which join keeps every row from the left table?", options: ["INNER JOIN", "LEFT JOIN", "CROSS JOIN", "SELF JOIN"], answerIndex: 1 },
    ],
  },
  {
    id: "docker-basics",
    skillId: "docker",
    title: "Docker Fundamentals",
    questions: [
      { prompt: "What does a Dockerfile define?", options: ["A database schema", "How to build an image", "A CI pipeline", "A DNS record"], answerIndex: 1 },
      { prompt: "Which command starts a container from an image?", options: ["docker run", "docker build", "docker pull", "docker tag"], answerIndex: 0 },
      { prompt: "What is a container image?", options: ["A running process", "A packaged filesystem and configuration", "A virtual network", "A source repository"], answerIndex: 1 },
    ],
  },
] as const;
