import { Router } from "express";
import {
	addInstitutionAdmin,
	enrollInstitutionStudent,
	getInstitutionAdmins,
	getInstitutionAnalytics,
	getInstitutionStudents,
	removeInstitutionAdmin,
	removeInstitutionStudent,
	updateInstitutionStudent,
} from "../controller/institution/institution.c.js";
import {
	getBenchmarkAccess,
	getBenchmarkCatalog,
	ingestJobDescription,
} from "../controller/institution/benchmarks.c.js";
import { authMiddleware } from "../middleware/auth.m.js";

const institutionRouter = Router();

institutionRouter.get("/analytics", authMiddleware, getInstitutionAnalytics);
institutionRouter.get("/students", authMiddleware, getInstitutionStudents);
institutionRouter.post("/students", authMiddleware, enrollInstitutionStudent);
institutionRouter.patch("/students/:studentId", authMiddleware, updateInstitutionStudent);
institutionRouter.delete("/students/:studentId", authMiddleware, removeInstitutionStudent);
institutionRouter.get("/admins", authMiddleware, getInstitutionAdmins);
institutionRouter.post("/admins", authMiddleware, addInstitutionAdmin);
institutionRouter.delete("/admins/:adminId", authMiddleware, removeInstitutionAdmin);
institutionRouter.get("/benchmarks/access", authMiddleware, getBenchmarkAccess);
institutionRouter.get("/benchmarks", authMiddleware, getBenchmarkCatalog);
institutionRouter.post("/benchmarks/job-descriptions", authMiddleware, ingestJobDescription);

export default institutionRouter;
