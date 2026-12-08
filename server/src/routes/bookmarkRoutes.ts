import { Router } from "express";
import { getBookmarks, toggleBookmark } from "../controllers/bookmarkController.js";

const router = Router();
router.get("/:studentId", getBookmarks);
router.post("/toggle", toggleBookmark);

export default router;
