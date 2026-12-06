export const skills = [
  { name: "Python", you: 80, industry: 85 },
  { name: "React", you: 70, industry: 80 },
  { name: "Node.js", you: 65, industry: 75 },
  { name: "SQL", you: 55, industry: 80 },
  { name: "System Design", you: 30, industry: 65 },
  { name: "Docker", you: 20, industry: 70 },
];

// gap <= 10 matched, <= 30 weak, otherwise missing
export const classify = (s) => {
  const gap = s.industry - s.you;
  return gap <= 10 ? "matched" : gap <= 30 ? "weak" : "missing";
};

export const assessments = [
  { name: "JavaScript Fundamentals", date: "24 Nov", score: 82 },
  { name: "SQL Basics", date: "19 Nov", score: 64 },
  { name: "Python for Data", date: "11 Nov", score: 90 },
];

export const roadmap = [
  { week: "Week 1", title: "SQL joins and indexing", tasks: ["Finish 15 join problems", "Read about indexes", "Build a query for a sales report"] },
  { week: "Week 2", title: "Docker essentials", tasks: ["Containerise a Node app", "Write a docker-compose file", "Push an image to a registry"] },
  { week: "Week 3", title: "System design basics", tasks: ["Study load balancing and caching", "Design a URL shortener", "Review one case study"] },
  { week: "Week 4", title: "Capstone project", tasks: ["Deploy a full-stack app with Docker", "Add a README with an architecture diagram"] },
];

export const questions = [
  { q: "Which hook runs a side effect after render?", options: ["useMemo", "useEffect", "useRef", "useId"], answer: 1 },
  { q: "Which SQL clause filters grouped rows?", options: ["WHERE", "ORDER BY", "HAVING", "LIMIT"], answer: 2 },
  { q: "What does a Dockerfile define?", options: ["A database schema", "How to build an image", "A CI pipeline", "A DNS record"], answer: 1 },
];

export const batch = [
  { month: "Jul", score: 52 }, { month: "Aug", score: 58 }, { month: "Sep", score: 61 },
  { month: "Oct", score: 67 }, { month: "Nov", score: 72 },
];
export const collegeGaps = [
  { skill: "Docker", gap: 62 }, { skill: "System Design", gap: 54 }, { skill: "SQL", gap: 38 },
  { skill: "Testing", gap: 35 }, { skill: "React", gap: 22 },
];
export const students = [
  { name: "Riya Sharma", branch: "CSE", score: 84, top: "React" },
  { name: "Karan Mehta", branch: "IT", score: 76, top: "Python" },
  { name: "Neha Verma", branch: "CSE", score: 69, top: "Node.js" },
  { name: "Aman Joshi", branch: "ECE", score: 55, top: "C++" },
];
