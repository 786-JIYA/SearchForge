
import { prisma } from "../config/prisma.js";

const createServiceError = (message, statusCode) => {
    const error = new Error(message);

    error.statusCode = statusCode;

    return error;
};

// 1. Create workspace and assign creator as OWNER
export const createWorkspaceService = async ({
    userId,
    name,
    description
}) => {
    return prisma.$transaction(async (tx) => {
        const workspace = await tx.workspace.create({
            data: {
                name,
                description,
                createdById: userId
            }
        });

        await tx.workspaceMember.create({
            data: {
                workspaceId: workspace.id,
                userId,
                role: "OWNER",
                status: "ACTIVE"
            }
        });

        return tx.workspace.findUnique({
            where: {
                id: workspace.id
            },
            include: {
                members: {
                    select: {
                        id: true,
                        userId: true,
                        role: true,
                        status: true,
                        joinedAt: true
                    }
                }
            }
        });
    });
};


// 2. Get all workspaces belonging to the user
export const getMyWorkspacesService = async (userId) => {
    const memberships = await prisma.workspaceMember.findMany({
        where: {
            userId,
            status: "ACTIVE",
            workspace: {
                is: {
                    status: "ACTIVE",
                    deletedAt: null
                }
            }
        },
        select: {
            role: true,
            joinedAt: true,
            workspace: {
                select: {
                    id: true,
                    name: true,
                    description: true,
                    status: true,
                    createdAt: true,
                    updatedAt: true
                }
            }
        },
        orderBy: {
            joinedAt: "desc"
        }
    });

    return memberships.map((membership) => ({
        ...membership.workspace,
        role: membership.role,
        joinedAt: membership.joinedAt
    }));
};


// 3. Get a specific workspace accessible to the user
export const getWorkspaceByIdService = async ({
    workspaceId,
    userId
}) => {
    const membership = await prisma.workspaceMember.findFirst({
        where: {
            workspaceId,
            userId,
            status: "ACTIVE",
            workspace: {
                is: {
                    status: "ACTIVE",
                    deletedAt: null
                }
            }
        },
        select: {
            role: true,
            joinedAt: true,
            workspace: {
                select: {
                    id: true,
                    name: true,
                    description: true,
                    status: true,
                    createdById: true,
                    createdAt: true,
                    updatedAt: true
                }
            }
        }
    });

    if (!membership) {
        return null;
    }

    return {
        ...membership.workspace,
        role: membership.role,
        joinedAt: membership.joinedAt
    };
};
// 4. Get active members of a workspace
export const getWorkspaceMembersService = async ({
    workspaceId,
    userId
}) => {

    // Step 1: Check whether the requester
    // is an active member of an active workspace.
    const requesterMembership = await prisma.workspaceMember.findFirst({
        where: {
            workspaceId,
            userId,
            status: "ACTIVE",
            workspace: {
                is: {
                    status: "ACTIVE",
                    deletedAt: null
                }
            }
        },
        select: {
            id: true
        }
    });

    // Step 2: If requester is not authorized,
    // do not reveal workspace information.
    if (!requesterMembership) {
        return null;
    }

    // Step 3: Fetch all active members.
    const members = await prisma.workspaceMember.findMany({
        where: {
            workspaceId,
            status: "ACTIVE",
            workspace: {
                is: {
                    status: "ACTIVE",
                    deletedAt: null
                }
            }
        },
        select: {
            id: true,
            userId: true,
            role: true,
            status: true,
            joinedAt: true,

            user: {
                select: {
                    id: true,
                    name: true,
                    email: true
                }
            }
        },
        orderBy: {
            joinedAt: "asc"
        }
    });

    return members;
};

export const updateMemberRoleService = async ({
    workspaceId,
    memberId,
    userId,
    role
}) => {

    // 1. Check requester's active membership
    const requesterMembership = await prisma.workspaceMember.findFirst({
        where: {
            workspaceId,
            userId,
            status: "ACTIVE",
            workspace: {
                is: {
                    status: "ACTIVE",
                    deletedAt: null
                }
            }
        },
        select: {
            id: true,
            role: true
        }
    });

    if (!requesterMembership) {
        throw createServiceError(
            "Workspace membership not found",
            404
        );
    }

    // 2. Check requester's permission
    if (!["OWNER", "ADMIN"].includes(requesterMembership.role)) {
        throw createServiceError(
            "You are not authorized to update member roles",
            403
        );
    }

    // 3. Find the target member
    const targetMember = await prisma.workspaceMember.findFirst({
        where: {
            id: memberId,
            workspaceId,
            status: "ACTIVE",
            workspace: {
                is: {
                    status: "ACTIVE",
                    deletedAt: null
                }
            }
        },
        select: {
            id: true,
            userId: true,
            role: true
        }
    });

    if (!targetMember) {
        throw createServiceError(
            "Workspace member not found",
            404
        );
    }

    // 4. Prevent changing the OWNER
    if (targetMember.role === "OWNER") {
        throw createServiceError(
            "Workspace OWNER role cannot be changed",
            403
        );
    }

    // 5. ADMIN can modify MEMBER only
    if (
        requesterMembership.role === "ADMIN" &&
        targetMember.role !== "MEMBER"
    ) {
        throw createServiceError(
            "ADMIN can only update MEMBER roles",
            403
        );
    }

    // 6. Prevent unnecessary updates
    if (targetMember.role === role) {
        throw createServiceError(
            "Member already has this role",
            400
        );
    }

    // 7. Update the target member's role
    const updatedMember = await prisma.workspaceMember.update({
        where: {
            id: memberId
        },
        data: {
            role
        },
        select: {
            id: true,
            userId: true,
            role: true,
            status: true,
            joinedAt: true,
            user: {
                select: {
                    id: true,
                    name: true,
                    email: true
                }
            }
        }
    });

    return updatedMember;
};
