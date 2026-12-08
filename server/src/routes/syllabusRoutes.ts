import { Router } from "express";
import {
  getStudentSyllabus,
  updateStudentSyllabus,
  generateStudyPlan,
} from "../controllers/syllabusController.js";

const router = Router();
router.get("/:studentId", getStudentSyllabus);
router.put("/:studentId", updateStudentSyllabus);
router.post("/plan", generateStudyPlan);

export default router;
