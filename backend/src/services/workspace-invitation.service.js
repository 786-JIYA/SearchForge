
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "../config/prisma.js";

const INVITATION_EXPIRY_DAYS = 7;

const createServiceError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

export const createWorkspaceInvitationService = async ({
    workspaceId,
    inviterId,
    inviterEmail,
    email,
    role = "MEMBER"
}) => {
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedInviterEmail = inviterEmail.trim().toLowerCase();

    return prisma.$transaction(async (tx) => {
        // 1. Check whether the workspace exists and is active.
        const workspace = await tx.workspace.findFirst({
            where: {
                id: workspaceId,
                status: "ACTIVE",
                deletedAt: null
            },
            select: {
                id: true,
                name: true
            }
        });

        if (!workspace) {
            throw createServiceError("Workspace not found", 404);
        }

        // 2. Verify that the inviter is an active workspace member.
        const inviterMembership = await tx.workspaceMember.findFirst({
            where: {
                workspaceId,
                userId: inviterId,
                status: "ACTIVE"
            },
            select: {
                role: true
            }
        });

        if (!inviterMembership) {
            throw createServiceError(
                "You are not an active member of this workspace",
                403
            );
        }

        // 3. Only OWNER and ADMIN can invite members.
        if (!["OWNER", "ADMIN"].includes(inviterMembership.role)) {
            throw createServiceError(
                "You do not have permission to invite members",
                403
            );
        }

        // 4. Validate the role being assigned.
        if (!["ADMIN", "MEMBER"].includes(role)) {
            throw createServiceError(
                "Invitation role must be ADMIN or MEMBER",
                400
            );
        }

        // ADMIN can invite MEMBER only.
        if (
            inviterMembership.role === "ADMIN" &&
            role !== "MEMBER"
        ) {
            throw createServiceError(
                "ADMIN can only invite members with the MEMBER role",
                403
            );
        }

        // 5. Prevent inviting yourself.
        if (normalizedEmail === normalizedInviterEmail) {
            throw createServiceError(
                "You cannot invite yourself",
                400
            );
        }

        // 6. Check whether the invitee already has an active membership.
        const invitee = await tx.user.findUnique({
            where: {
                email: normalizedEmail
            },
            select: {
                id: true
            }
        });

        if (invitee) {
            const existingMembership =
                await tx.workspaceMember.findFirst({
                    where: {
                        workspaceId,
                        userId: invitee.id,
                        status: "ACTIVE"
                    },
                    select: {
                        id: true
                    }
                });

            if (existingMembership) {
                throw createServiceError(
                    "This user is already a member of the workspace",
                    409
                );
            }
        }

        const now = new Date();

        // 7. Mark previously pending but expired invitations as EXPIRED.
        await tx.workspaceInvitation.updateMany({
            where: {
                workspaceId,
                email: normalizedEmail,
                status: "PENDING",
                expiresAt: {
                    lte: now
                }
            },
            data: {
                status: "EXPIRED"
            }
        });

        // 8. Prevent duplicate unexpired pending invitations.
        const existingInvitation =
            await tx.workspaceInvitation.findFirst({
                where: {
                    workspaceId,
                    email: normalizedEmail,
                    status: "PENDING",
                    expiresAt: {
                        gt: now
                    }
                },
                select: {
                    id: true
                }
            });

        if (existingInvitation) {
            throw createServiceError(
                "A pending invitation already exists for this email",
                409
            );
        }

        // 9. Generate a secure invitation token.
        const token = randomBytes(32).toString("hex");

        // Store only the SHA-256 hash in the database.
        const tokenHash = createHash("sha256")
            .update(token)
            .digest("hex");

        // 10. Calculate the seven-day expiry.
        const expiresAt = new Date(now);
        expiresAt.setDate(
            expiresAt.getDate() + INVITATION_EXPIRY_DAYS
        );

        // 11. Create the invitation.
        const invitation = await tx.workspaceInvitation.create({
            data: {
                workspaceId,
                email: normalizedEmail,
                role,
                invitedById: inviterId,
                tokenHash,
                expiresAt
            },
            select: {
                id: true,
                workspaceId: true,
                email: true,
                role: true,
                status: true,
                expiresAt: true,
                createdAt: true
            }
        });

        // The raw token is returned separately for future email delivery.
        // Never expose it in the normal API response.
        return {
            invitation,
            token
        };
    });
};
