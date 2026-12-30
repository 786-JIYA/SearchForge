import { Router } from "express";

import {
    createWorkspace,
    getMyWorkspaces,
    getWorkspaceById,
    getWorkspaceMembers,
    updateMemberRole
} from "../controllers/workspace.controller.js";

import {
    uploadDocument,
    getWorkspaceDocuments,
    downloadWorkspaceDocument,
    deleteWorkspaceDocument,
    updateWorkspaceDocument
} from "../controllers/document.controller.js";

import { authenticateUser } from "../middleware/auth.middleware.js";
import {
    createWorkspaceInvitation,
    acceptWorkspaceInvitation,
    rejectWorkspaceInvitation
} from "../controllers/workspace-invitation.controller.js";

import { uploadDocumentMiddleware } from "../middleware/upload.middleware.js";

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

router.post(
    "/workspaces/invitations/reject",
    authenticateUser,
    rejectWorkspaceInvitation
);

router.post(
    "/workspaces/:workspaceId/documents",
    authenticateUser,
    uploadDocumentMiddleware,
    uploadDocument
);

router.get(
    "/workspaces/:workspaceId/documents",
    authenticateUser,
    getWorkspaceDocuments
);

// Download latest document version
router.get(
    "/workspaces/:workspaceId/documents/:documentId/download",
    authenticateUser,
    downloadWorkspaceDocument
);

// Download a specific document version
router.get(
    "/workspaces/:workspaceId/documents/:documentId/versions/:versionId/download",
    authenticateUser,
    downloadWorkspaceDocument
);

router.delete(
    "/workspaces/:workspaceId/documents/:documentId",
    authenticateUser,
    deleteWorkspaceDocument
);

router.patch(
    "/workspaces/:workspaceId/documents/:documentId",
    authenticateUser,
    updateWorkspaceDocument
);

export default router;