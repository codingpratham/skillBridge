import { Router } from "express";
import {
  generateRoadmap,
  getRoadmap,
  updateRoadmapStep,
} from "../controller/roadmap/roadmap.c.js";
import { authMiddleware } from "../middleware/auth.m.js";

const roadmapRouter = Router();

roadmapRouter.get("/", authMiddleware, getRoadmap);
roadmapRouter.post("/", authMiddleware, generateRoadmap);
roadmapRouter.patch("/:roadmapId/steps/:stepId", authMiddleware, updateRoadmapStep);

export default roadmapRouter;