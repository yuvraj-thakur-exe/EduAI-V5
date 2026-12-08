import { Router } from "express";
import {
  getStudentMistakes,
  createMistake,
  updateMistake,
  deleteMistake,
} from "../controllers/mistakeController.js";

const router = Router();

router.get("/:studentId", getStudentMistakes);
router.post("/", createMistake);
router.patch("/:id", updateMistake);
router.delete("/:id", deleteMistake);

export default router;
