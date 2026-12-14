import { Router } from "express";
import {
  getAssessment,
  listAssessments,
  submitAssessment,
} from "../controller/assessment/assessment.c.js";
import { authMiddleware } from "../middleware/auth.m.js";

const assessmentRouter = Router();

assessmentRouter.get("/", authMiddleware, listAssessments);
assessmentRouter.get("/:assessmentId", authMiddleware, getAssessment);
assessmentRouter.post("/:assessmentId/submit", authMiddleware, submitAssessment);

export default assessmentRouter;