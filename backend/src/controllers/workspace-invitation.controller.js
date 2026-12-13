import {
    createWorkspaceInvitationService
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



export const acceptWorkspaceInvitationService = async ({
    token,
    userId,
    userEmail
}) => {
    const normalizedEmail = userEmail.trim().toLowerCase();

    const tokenHash = createHash("sha256")
        .update(token)
        .digest("hex");

    const now = new Date();

    const result = await prisma.$transaction(async (tx) => {
        // 1. Find the invitation using the hashed token.
        const invitation = await tx.workspaceInvitation.findUnique({
            where: { tokenHash }
        });

        if (!invitation) {
            throw createServiceError("Invalid invitation token", 404);
        }

        if (invitation.status !== "PENDING") {
            throw createServiceError(
                "This invitation is no longer pending",
                409
            );
        }

        // 2. Handle expired invitations.
        if (invitation.expiresAt <= now) {
            await tx.workspaceInvitation.update({
                where: { id: invitation.id },
                data: { status: "EXPIRED" }
            });

            return { expired: true };
        }

        // 3. Verify the invited email.
        if (invitation.email.toLowerCase() !== normalizedEmail) {
            throw createServiceError(
                "This invitation belongs to a different email address",
                403
            );
        }

        // 4. Verify that the workspace is still active.
        const workspace = await tx.workspace.findFirst({
            where: {
                id: invitation.workspaceId,
                status: "ACTIVE",
                deletedAt: null
            },
            select: { id: true }
        });

        if (!workspace) {
            throw createServiceError("Workspace not found or inactive", 404);
        }

        // 5. Prevent duplicate active membership.
        const existingMembership = await tx.workspaceMember.findFirst({
            where: {
                workspaceId: invitation.workspaceId,
                userId
            }
        });

        if (existingMembership?.status === "ACTIVE") {
            throw createServiceError(
                "You are already a member of this workspace",
                409
            );
        }

        // 6. Claim the invitation before creating membership.
        const claimedInvitation = await tx.workspaceInvitation.updateMany({
            where: {
                id: invitation.id,
                status: "PENDING",
                expiresAt: { gt: now }
            },
            data: {
                status: "ACCEPTED",
                acceptedAt: now
            }
        });

        if (claimedInvitation.count !== 1) {
            throw createServiceError(
                "This invitation has already been used or expired",
                409
            );
        }

        // 7. Create or reactivate workspace membership.
        const membership = existingMembership
            ? await tx.workspaceMember.update({
                where: { id: existingMembership.id },
                data: {
                    role: invitation.role,
                    status: "ACTIVE",
                    joinedAt: now,
                    leftAt: null,
                    removedAt: null,
                    removedById: null
                }
            })
            : await tx.workspaceMember.create({
                data: {
                    workspaceId: invitation.workspaceId,
                    userId,
                    role: invitation.role,
                    status: "ACTIVE"
                }
            });

        return {
            expired: false,
            membership
        };
    });

    if (result.expired) {
        throw createServiceError("This invitation has expired", 410);
    }

    return result.membership;
};
