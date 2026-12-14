import { Router } from "express";
import multer from "multer";
import { getLatestResumeAnalysis, uploadResume } from "../controller/resume/resume.c.js";
import { authMiddleware } from "../middleware/auth.m.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});
const resumeRouter = Router();

resumeRouter.get("/latest", authMiddleware, getLatestResumeAnalysis);
resumeRouter.post("/upload", authMiddleware, upload.single("resume"), uploadResume);

export default resumeRouter;