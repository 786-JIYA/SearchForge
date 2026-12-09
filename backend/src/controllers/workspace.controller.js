
import {
    createWorkspaceService,
    getMyWorkspacesService,
    getWorkspaceByIdService
} from "../services/workspace.service.js";

// 1. Create Workspace
export const createWorkspace = async (req, res) => {
    try {
        const { name, description } = req.body ?? {};

        // Validate workspace name
        if (typeof name !== "string" || !name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Workspace name is required"
            });
        }

        // Validate optional description
        if (
            description !== undefined &&
            description !== null &&
            typeof description !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Description must be a string"
            });
        }

        const workspace = await createWorkspaceService({
            userId: req.user.id,
            name: name.trim(),
            description:
                typeof description === "string"
                    ? description.trim() || null
                    : null
        });

        return res.status(201).json({
            success: true,
            message: "Workspace created successfully",
            data: workspace
        });

    } catch (error) {
        console.error("Create workspace failed:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to create workspace"
        });
    }
};


// 2. Get My Workspaces
export const getMyWorkspaces = async (req, res) => {
    try {
        const workspaces = await getMyWorkspacesService(req.user.id);

        return res.status(200).json({
            success: true,
            count: workspaces.length,
            data: workspaces
        });

    } catch (error) {
        console.error("Get workspaces failed:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve workspaces"
        });
    }
};


// 3. Get Workspace By ID
export const getWorkspaceById = async (req, res) => {
    try {
        const { workspaceId } = req.params;

        if (!workspaceId) {
            return res.status(400).json({
                success: false,
                message: "Workspace ID is required"
            });
        }

        const workspace = await getWorkspaceByIdService({
            workspaceId,
            userId: req.user.id
        });

        if (!workspace) {
            return res.status(404).json({
                success: false,
                message: "Workspace not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: workspace
        });

    } catch (error) {
        console.error("Get workspace failed:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve workspace"
        });
    }
};
