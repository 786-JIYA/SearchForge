import { Router } from "express";

import {
    createWorkspace,
    getMyWorkspaces,
    getWorkspaceById,
    getWorkspaceMembers,
    updateMemberRole
} from "../controllers/workspace.controller.js";

import { authenticateUser } from "../middleware/auth.middleware.js";
import {
    createWorkspaceInvitation,
    acceptWorkspaceInvitation
} from "../controllers/workspace-invitation.controller.js";

const router = Router();

router.post("/workspaces", authenticateUser, createWorkspace);
router.get("/workspaces", authenticateUser, getMyWorkspaces);


// Get workspace by ID
router.get("/workspaces/:workspaceId", authenticateUser, getWorkspaceById);

// Create workspace invitation
router.post(
    "/workspaces/:workspaceId/invitations",
    authenticateUser,
    createWorkspaceInvitation
);

// Accept workspace invitation
router.post(
    "/workspaces/invitations/accept",
    authenticateUser,
    acceptWorkspaceInvitation
);

router.get(
    "/workspaces/:workspaceId/members",
    authenticateUser,
    getWorkspaceMembers
);

router.patch(
    "/workspaces/:workspaceId/members/:memberId",
    authenticateUser,
    updateMemberRole
)

export default router;