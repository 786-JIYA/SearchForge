import { Router } from "express";
import { createWorkspace, getMyWorkspaces, getWorkspaceById } from "../controllers/workspace.controller.js";
import { authenticateUser } from "../middleware/auth.middleware.js";

const router = Router();

router.post("/workspaces", authenticateUser, createWorkspace);
router.get("/workspaces", authenticateUser, getMyWorkspaces);


// Get workspace by ID
router.get("/workspaces/:workspaceId", authenticateUser, getWorkspaceById);

export default router;