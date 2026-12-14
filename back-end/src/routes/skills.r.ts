import { Router } from "express";
import { getSkillGap } from "../controller/skills/skills.c.js";
import { authMiddleware } from "../middleware/auth.m.js";

const skillsRouter = Router();

skillsRouter.get("/gap", authMiddleware, getSkillGap);

export default skillsRouter;