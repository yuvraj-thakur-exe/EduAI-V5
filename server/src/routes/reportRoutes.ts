import { Router } from "express";
import { listReports, createReport, updateReport } from "../controllers/reportController.js";

const router = Router();

router.get("/", listReports);
router.post("/", createReport);
router.patch("/:id", updateReport);

export default router;
