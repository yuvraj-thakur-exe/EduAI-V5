import { Router } from "express";
import {
  getQuestions,
  getQuestionById,
  createQuestion,
  deleteQuestion,
  bulkImportQuestions,
  getPyqStats,
  parseQuestionsFromPaper,
} from "../controllers/questionController.js";

const router = Router();

router.get("/", getQuestions);
router.get("/pyq-stats", getPyqStats);
router.post("/parse-paper", parseQuestionsFromPaper);
router.get("/:id", getQuestionById);
router.post("/", createQuestion);
router.put("/:id", createQuestion);
router.post("/bulk", bulkImportQuestions);
router.delete("/:id", deleteQuestion);

export default router;
