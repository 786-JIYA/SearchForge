
import {
    uploadDocumentService,
    getWorkspaceDocumentsService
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