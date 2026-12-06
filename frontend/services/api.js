import axios from "axios";

const api = axios.create({ baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/" });

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const login = (data) => api.post("/auth/login", data);
export const register = (data) => api.post("/auth/register", data);
export const uploadResume = (file) => {
  const form = new FormData();
  form.append("resume", file);
  return api.post("/resume/upload", form);
};
export const getSkillGap = () => api.get("/skills/gap");
export const getRoadmap = () => api.get("/roadmap");
export default api;
