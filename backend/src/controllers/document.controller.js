
import {
    uploadDocumentService,
    getWorkspaceDocumentsService,
    downloadWorkspaceDocumentService,
    deleteWorkspaceDocumentService,
    updateWorkspaceDocumentService
} from "../services/document.service.js";

export const uploadDocument = async (req, res) => {
    try {
        const { workspaceId } = req.params;
        const { title } = req.body ?? {};

        if (!workspaceId) {
            return res.status(400).json({
                success: false,
                message: "Workspace ID is required"
            });
        }

        if (typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                success: false,
                message: "Document title is required"
            });
        }

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Document file is required"
            });
        }

        const result = await uploadDocumentService({
            workspaceId,
            userId: req.user.id,
            file: req.file,
            title: title.trim()
        });

        return res.status(201).json({
            success: true,
            message: "Document uploaded successfully",
            data: {
                document: result.document,
                version: {
                    ...result.version,
                    fileSize: result.version.fileSize.toString()
                },
                workspaceDocument: result.workspaceDocument
            }
        });

    } catch (error) {
        console.error("Upload document failed:", error);

        const statusCode = error.statusCode || 500;

        return res.status(statusCode).json({
            success: false,
            message: statusCode < 500
                ? error.message
                : "Failed to upload document"
        });
    }
};

export const getWorkspaceDocuments = async (req, res) => {
    try {
        const { workspaceId } = req.params;

        const documents = await getWorkspaceDocumentsService({
            workspaceId,
            userId: req.user.id
        });

        const serializedDocuments = documents.map((item) => ({
            ...item,
            document: {
                ...item.document,
                versions: item.document.versions.map((version) => ({
                    ...version,
                    fileSize: version.fileSize.toString()
                }))
            }
        }));

        return res.status(200).json({
            success: true,
            message: "Documents fetched successfully.",
            data: {
                documents: serializedDocuments
            }
        });
    } catch (error) {
        console.error("Fetch workspace documents failed:", error);

        const statusCode = error.statusCode || 500;

        return res.status(statusCode).json({
            success: false,
            message: statusCode < 500
                ? error.message
                : "Failed to fetch workspace documents."
        });
    }
};


export const downloadWorkspaceDocument = async (req, res) => {
    try {
        const { workspaceId, documentId, versionId } = req.params;

        const result = await downloadWorkspaceDocumentService({
            workspaceId,
            documentId,
            versionId,
            userId: req.user.id
        });

        const buffer = Buffer.from(
            await result.file.arrayBuffer()
        );

        res.setHeader("Content-Type", result.contentType);
        res.setHeader(
            "Content-Disposition",
            `attachment; filename*=UTF-8''${encodeURIComponent(result.fileName)}`
        );
        res.setHeader("Content-Length", buffer.length);

        return res.status(200).send(buffer);

    } catch (error) {
        console.error("Download document failed:", error);

        const statusCode = error.statusCode || 500;

        return res.status(statusCode).json({
            success: false,
            message: statusCode < 500
                ? error.message
                : "Failed to download document"
        });
    }
};

export const deleteWorkspaceDocument = async (req, res) => {
    try {
        const { workspaceId, documentId } = req.params;

        if (!workspaceId || !documentId) {
            return res.status(400).json({
                success: false,
                message: "Workspace ID and Document ID are required."
            });
        }

        const result = await deleteWorkspaceDocumentService({
            workspaceId,
            documentId,
            userId: req.user.id
        });

        return res.status(200).json({
            success: true,
            message: "Document removed from workspace successfully.",
            data: result
        });
    } catch (error) {
        console.error("Delete workspace document error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Failed to delete document."
        });
    }
};


export const updateWorkspaceDocument = async (req, res) => {
    try {
        const { workspaceId, documentId } = req.params;
        const { title, description } = req.body ?? {};

        if (!workspaceId || !documentId) {
            return res.status(400).json({
                success: false,
                message: "Workspace ID and Document ID are required."
            });
        }

        if (title === undefined && description === undefined) {
            return res.status(400).json({
                success: false,
                message: "At least one field (title or description) is required."
            });
        }

        if (
            title !== undefined &&
            (typeof title !== "string" || !title.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "Title must be a non-empty string."
            });
        }

        if (
            description !== undefined &&
            description !== null &&
            typeof description !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Description must be a string or null."
            });
        }

        const document = await updateWorkspaceDocumentService({
            workspaceId,
            documentId,
            userId: req.user.id,
            title,
            description
        });

        return res.status(200).json({
            success: true,
            message: "Document updated successfully.",
            data: {
                document
            }
        });

    } catch (error) {
        console.error("Update workspace document failed:", error);

        const statusCode = error.statusCode || 500;

        return res.status(statusCode).json({
            success: false,
            message: statusCode < 500
                ? error.message
                : "Failed to update document."
        });
    }
};
