
import { prisma } from "../config/prisma.js";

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