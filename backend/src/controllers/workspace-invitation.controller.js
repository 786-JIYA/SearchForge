import {
    createWorkspaceInvitationService,
    acceptWorkspaceInvitationService,
    rejectWorkspaceInvitationService
} from "../services/workspace-invitation.service.js";


export const createWorkspaceInvitation = async (req, res) => {
    try {
        const { workspaceId } = req.params;
        const { email, role = "MEMBER" } = req.body ?? {};

        // 1. Validate email.
        if (
            typeof email !== "string" ||
            !email.trim() ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "A valid email address is required"
            });
        }

        // 2. Validate role.
        if (
            typeof role !== "string" ||
            !["ADMIN", "MEMBER"].includes(role)
        ) {
            return res.status(400).json({
                success: false,
                message: "Role must be ADMIN or MEMBER"
            });
        }

        // 3. Call the service.
        const { invitation, token } =
            await createWorkspaceInvitationService({
                workspaceId,
                inviterId: req.user.id,
                inviterEmail: req.user.email,
                email,
                role
            });

        if (process.env.NODE_ENV !== "production") {
            console.log("Development invitation token:", token);
        }

        // 4. Return invitation details.
        // Never expose the raw invitation token.
        return res.status(201).json({
            success: true,
            message: "Invitation created successfully",
            data: invitation
        });

    } catch (error) {
        console.error("Create workspace invitation failed:", error);

        const statusCode = error.statusCode || 500;

        return res.status(statusCode).json({
            success: false,
            message:
                statusCode === 500
                    ? "Failed to create workspace invitation"
                    : error.message
        });
    }
};


export const acceptWorkspaceInvitation = async (req, res) => {
    try {
        const { token } = req.body ?? {};

        if (typeof token !== "string" || !token.trim()) {
            return res.status(400).json({
                success: false,
                message: "A valid invitation token is required"
            });
        }

        const membership = await acceptWorkspaceInvitationService({
            token: token.trim(),
            userId: req.user.id,
            userEmail: req.user.email
        });

        return res.status(200).json({
            success: true,
            message: "Workspace invitation accepted successfully",
            data: membership
        });

    } catch (error) {
        console.error("Accept workspace invitation failed:", error);

        const statusCode = error.statusCode || 500;

        return res.status(statusCode).json({
            success: false,
            message: statusCode === 500
                ? "Failed to accept workspace invitation"
                : error.message
        });
    }
};


export const rejectWorkspaceInvitation = async (req, res) => {
    try {
        const { token } = req.body ?? {};

        // Validate invitation token
        if (typeof token !== "string" || !token.trim()) {
            return res.status(400).json({
                success: false,
                message: "A valid invitation token is required"
            });
        }

        // Call service to reject invitation
        await rejectWorkspaceInvitationService({
            token: token.trim(),
            userEmail: req.user.email
        });

        return res.status(200).json({
            success: true,
            message: "Workspace invitation rejected successfully"
        });

    } catch (error) {
        console.error("Reject workspace invitation failed:", error);

        const statusCode = error.statusCode || 500;

        return res.status(statusCode).json({
            success: false,
            message: statusCode === 500
                ? "Failed to reject workspace invitation"
                : error.message
        });
    }
};
