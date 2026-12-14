import axios from "axios";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001";
const api = axios.create({ baseURL: apiBaseUrl, withCredentials: true });

let refreshRequest;

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
    if (token) config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(undefined, async (error) => {
  const request = error.config;
  const path = request?.url || "";
  if (
    error.response?.status !== 401
    || !request
    || request._retry
    || /\/auth\/(login|register|refresh)$/.test(path)
    || typeof window === "undefined"
    || !localStorage.getItem("token")
  ) {
    return Promise.reject(error);
  }

  request._retry = true;
  try {
    if (!refreshRequest) {
      refreshRequest = axios.post(
        api.getUri({ url: "/auth/refresh" }),
        {},
        { withCredentials: true },
      ).finally(() => {
        refreshRequest = undefined;
      });
    }
    const { data } = await refreshRequest;
    localStorage.setItem("token", data.token);
    request.headers.Authorization = `Bearer ${data.token}`;
    return api(request);
  } catch (refreshError) {
    if (refreshError.response?.status === 401) {
      localStorage.removeItem("token");
      if (!["/login", "/register"].includes(window.location.pathname)) {
        window.dispatchEvent(new Event("skillbridge:session-expired"));
      }
    }
    return Promise.reject(refreshError);
  }
});

export const login = (data) => api.post("/auth/login", data);
export const register = (data) => api.post("/auth/register", data);
export const getCurrentUser = () => api.get("/auth/me");
export const getTargetRoles = () => api.get("/auth/target-roles");
export const logout = () => api.post("/auth/logout");
export const setTargetRole = (role) => api.post("/auth/target-role", { role });
export const uploadResume = (file) => {
  const form = new FormData();
  form.append("resume", file);
  return api.post("/resume/upload", form);
};
export const getLatestResume = () => api.get("/resume/latest");
export const getSkillGap = (role) => api.get("/skills/gap", { params: role ? { role } : undefined });
export const getRoadmap = () => api.get("/roadmap");
export const generateRoadmap = (data = {}) => api.post("/roadmap", data);
export const updateRoadmapStep = (roadmapId, stepId, completed) =>
  api.patch(`/roadmap/${roadmapId}/steps/${stepId}`, { completed });
export const listAssessments = () => api.get("/assessment");
export const getAssessment = (assessmentId) => api.get(`/assessment/${assessmentId}`);
export const submitAssessment = (assessmentId, answers) =>
  api.post(`/assessment/${assessmentId}/submit`, { answers });
export const getCollegeAnalytics = () => api.get("/college/analytics");
export const getCollegeStudents = () => api.get("/college/students");
export const enrollCollegeStudent = (data) => api.post("/college/students", data);
export const updateCollegeStudent = (studentId, data) => api.patch(`/college/students/${studentId}`, data);
export const removeCollegeStudent = (studentId) => api.delete(`/college/students/${studentId}`);
export const getCollegeAdmins = () => api.get("/college/admins");
export const addCollegeAdmin = (data) => api.post("/college/admins", data);
export const removeCollegeAdmin = (adminId) => api.delete(`/college/admins/${adminId}`);
export const getCollegeBenchmarks = () => api.get("/college/benchmarks");
export const ingestCollegeBenchmark = (data) => api.post("/college/benchmarks/job-descriptions", data);
export const getApiError = (error, fallback) =>
  error?.response?.data?.error || fallback;
export default api;
