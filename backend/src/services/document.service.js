
import { prisma } from "../config/prisma.js";
import { validateDocumentFile } from "../validators/document.validator.js";
import { randomUUID } from "node:crypto";
import {
    uploadFileService,
    downloadFileService
} from "./storage.service.js";

const createServiceError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;

    return error;
};

// 1. Verify that the user can upload documents to the workspace.
export const authorizeDocumentUploadService = async ({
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
            id: true,
            role: true,
            workspaceId: true,
            userId: true
        }
    });

    if (!membership) {
        throw createServiceError(
            "Workspace not found or you are not an active member",
            404
        );
    }

    return membership;
};

// 2. Validate the uploaded document.
export const validateDocumentUploadService = async (file) => {
    return validateDocumentFile(file);
};

// 3. Generate a unique storage path for the document.
const generateDocumentStoragePath = ({
    workspaceId,
    documentId,
    extension
}) => {
    const fileName = `${randomUUID()}${extension}`;

    return `workspaces/${workspaceId}/documents/${documentId}/${fileName}`;
};

// 4. Upload the validated document to Supabase.
export const uploadDocumentFileService = async ({
    workspaceId,
    documentId,
    file,
    validation
}) => {
    const filePath = generateDocumentStoragePath({
        workspaceId,
        documentId,
        extension: validation.extension
    });

    const uploadedFile = await uploadFileService({
        filePath,
        file: file.buffer,
        contentType: validation.contentType
    });

    return {
        filePath: uploadedFile.path,
        fullPath: uploadedFile.fullPath
    };
};

// 5. Create an upload attempt after file validation.
export const createDocumentUploadAttemptService = async ({
    workspaceId,
    userId,
    file,
    validation
}) => {
    return prisma.documentUploadAttempt.create({
        data: {
            workspaceId,
            uploadedById: userId,
            originalFileName: file.originalname,
            format: validation.format,
            fileSize: validation.fileSize,
            sha256: validation.sha256,
            status: "RECEIVED"
        }
    });
};

// 6. Save the document, first version and workspace link atomically.
export const saveUploadedDocumentService = async ({
    documentId,
    workspaceId,
    userId,
    attemptId,
    title,
    filePath,
    validation
}) => {
    return prisma.$transaction(async (tx) => {
        const document = await tx.document.create({
            data: {
                id: documentId,
                title,
                createdById: userId
            }
        });

        const version = await tx.documentVersion.create({
            data: {
                documentId: document.id,
                versionNumber: 1,
                fileKey: filePath,
                sha256: validation.sha256,
                format: validation.format,
                fileSize: validation.fileSize,
                uploadedById: userId,
                indexingStatus: "PENDING"
            }
        });

        const workspaceDocument = await tx.workspaceDocument.create({
            data: {
                workspaceId,
                documentId: document.id
            }
        });

        await tx.documentUploadAttempt.update({
            where: {
                id: attemptId
            },
            data: {
                documentId: document.id,
                acceptedVersionId: version.id,
                originalFileKey: filePath,
                status: "ACCEPTED"
            }
        });

        await tx.documentProcessingJob.create({
            data: {
                uploadAttemptId: attemptId
            }
        });

        return {
            document,
            version,
            workspaceDocument
        };
    });
};

// 7. Coordinate the complete document upload.
export const uploadDocumentService = async ({
    workspaceId,
    userId,
    file,
    title
}) => {
    // Step 1: Authorize the user.
    await authorizeDocumentUploadService({
        workspaceId,
        userId
    });

    // Step 2: Validate the file.
    const validation = await validateDocumentUploadService(file);

    // Step 3: Record the upload attempt.
    const attempt = await createDocumentUploadAttemptService({
        workspaceId,
        userId,
        file,
        validation
    });

    // Step 4: Generate the document ID.
    const documentId = randomUUID();

    // Step 5: Upload the file to Supabase.
    const { filePath } = await uploadDocumentFileService({
        workspaceId,
        documentId,
        file,
        validation
    });

    try {
        // Step 6: Save document metadata in PostgreSQL.
        return await saveUploadedDocumentService({
            documentId,
            workspaceId,
            userId,
            attemptId: attempt.id,
            title,
            filePath,
            validation
        });
    } catch (error) {
        // Preserve the file because the database commit outcome
        // may be uncertain. Reconciliation can be handled separately.
        console.error("Document persistence failed:", {
            attemptId: attempt.id,
            documentId,
            filePath,
            error
        });

        throw error;
    }
};


export const getWorkspaceDocumentsService = async ({
    workspaceId,
    userId
}) => {
    // Step 1: Verify workspace membership.
    await authorizeDocumentUploadService({
        workspaceId,
        userId
    });

    // Step 2: Retrieve active documents belonging to this workspace.
    const documents = await prisma.workspaceDocument.findMany({
        where: {
            workspaceId,
            deletedAt: null,
            document: {
                is: {
                    status: "ACTIVE",
                    deletedAt: null
                }
            }
        },

        select: {
            id: true,
            createdAt: true,

            document: {
                select: {
                    id: true,
                    title: true,
                    description: true,
                    status: true,
                    createdAt: true,
                    updatedAt: true,

                    versions: {
                        orderBy: {
                            versionNumber: "desc"
                        },
                        take: 1,
                        select: {
                            id: true,
                            versionNumber: true,
                            format: true,
                            fileSize: true,
                            indexingStatus: true,
                            createdAt: true
                        }
                    }
                }
            }
        },

        orderBy: {
            createdAt: "desc"
        }
    });

    return documents;
};


const DOCUMENT_CONTENT_TYPES = {
    PDF: "application/pdf",
    DOCX: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    TXT: "text/plain",
    MD: "text/markdown"
};

// Download latest or a specific document version.
export const downloadWorkspaceDocumentService = async ({
    workspaceId,
    documentId,
    versionId,
    userId
}) => {
    // Step 1: Verify active workspace membership.
    await authorizeDocumentUploadService({
        workspaceId,
        userId
    });

    // Step 2: Find the active document in this workspace.
    const workspaceDocument = await prisma.workspaceDocument.findFirst({
        where: {
            workspaceId,
            documentId,
            deletedAt: null,
            document: {
                is: {
                    status: "ACTIVE",
                    deletedAt: null
                }
            }
        },
        select: {
            document: {
                select: {
                    id: true,
                    title: true,
                    versions: {
                        where: versionId ? { id: versionId } : undefined,
                        orderBy: {
                            versionNumber: "desc"
                        },
                        take: 1,
                        select: {
                            id: true,
                            versionNumber: true,
                            fileKey: true,
                            format: true,
                            fileSize: true
                        }
                    }
                }
            }
        }
    });

    if (!workspaceDocument) {
        throw createServiceError(
            "Document not found in this workspace",
            404
        );
    }

    // Step 3: Verify that the requested version exists.
    const [version] = workspaceDocument.document.versions;

    if (!version) {
        throw createServiceError(
            "Document version not found",
            404
        );
    }

    // Step 4: Determine the content type.
    const contentType = DOCUMENT_CONTENT_TYPES[version.format];

    if (!contentType) {
        throw createServiceError(
            "Unsupported document format",
            415
        );
    }

    // Step 5: Download using the database-owned storage path.
    const file = await downloadFileService(version.fileKey);

    // Step 6: Return file and metadata to the controller.
    return {
        file,
        fileName: `${workspaceDocument.document.title}-v${version.versionNumber}.${version.format.toLowerCase()}`,
        contentType,
        fileSize: version.fileSize.toString()
    };
};

export const deleteWorkspaceDocumentService = async ({
    workspaceId,
    documentId,
    userId
}) => {
    // Step 1: Verify active workspace membership.
    await authorizeDocumentUploadService({
        workspaceId,
        userId
    });

    // Step 2: Find the active workspace-document association.
    return await prisma.$transaction(async (tx) => {
        const workspaceDocument = await tx.workspaceDocument.findFirst({
            where: {
                workspaceId,
                documentId,
                deletedAt: null,
                document: {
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

        if (!workspaceDocument) {
            throw createServiceError(
                "Document not found in this workspace.",
                404
            );
        }

        const deletedAt = new Date();

        await tx.workspaceDocument.update({
            where: {
                id: workspaceDocument.id
            },
            data: {
                deletedAt,
                deletedById: userId
            }
        });

        const remainingLinks = await tx.workspaceDocument.count({
            where: {
                documentId,
                deletedAt: null,
                workspace: {
                    is: {
                        status: "ACTIVE",
                        deletedAt: null
                    }
                }
            }
        });

        if (remainingLinks === 0) {
            await tx.document.update({
                where: {
                    id: documentId
                },
                data: {
                    status: "SOFT_DELETED",
                    deletedAt
                }
            });
        }

        return {
            documentId,
            workspaceId,
            deleted: true,
            documentSoftDeleted: remainingLinks === 0
        };
    }, {
        isolationLevel: "Serializable"
    });

    if (!workspaceDocument) {
        throw createServiceError(
            "Document not found in this workspace.",
            404
        );
    }

    // Step 3: Soft-delete the workspace association.
    const deletedAt = new Date();

    await prisma.workspaceDocument.update({
        where: {
            id: workspaceDocument.id
        },
        data: {
            deletedAt,
            deletedById: userId
        }
    });

    // Step 4: Check whether another active workspace still references it.
    const remainingLinks = await prisma.workspaceDocument.count({
        where: {
            documentId,
            deletedAt: null,
            workspace: {
                is: {
                    status: "ACTIVE",
                    deletedAt: null
                }
            }
        }
    });

    // Step 5: Soft-delete the document only when no active links remain.
    if (remainingLinks === 0) {
        await prisma.document.update({
            where: {
                id: documentId
            },
            data: {
                status: "SOFT_DELETED",
                deletedAt
            }
        });
    }

    return {
        documentId,
        workspaceId,
        deleted: true,
        documentSoftDeleted: remainingLinks === 0
    };
};


export const updateWorkspaceDocumentService = async ({
    workspaceId,
    documentId,
    userId,
    title,
    description
}) => {
    // Step 1: Verify active workspace membership.
    await authorizeDocumentUploadService({
        workspaceId,
        userId
    });

    // Step 2: Verify the document is active in this workspace.
    const workspaceDocument = await prisma.workspaceDocument.findFirst({
        where: {
            workspaceId,
            documentId,
            deletedAt: null,
            document: {
                is: {
                    status: "ACTIVE",
                    deletedAt: null
                }
            }
        },
        select: {
            documentId: true
        }
    });

    if (!workspaceDocument) {
        throw createServiceError(
            "Document not found in this workspace.",
            404
        );
    }

    // Step 3: Update only the supplied metadata fields.
    const data = {};

    if (title !== undefined) {
        data.title = title.trim();
    }

    if (description !== undefined) {
        data.description = description === null
            ? null
            : description.trim();
    }

    return prisma.document.update({
        where: {
            id: documentId
        },
        data,
        select: {
            id: true,
            title: true,
            description: true,
            status: true,
            updatedAt: true
        }
    });
};
