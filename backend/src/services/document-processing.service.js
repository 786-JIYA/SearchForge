
import { prisma } from "../config/prisma.js";

import {
    downloadFileService
} from "./storage.service.js";

import {
    extractDocumentTextService
} from "./document-extraction.service.js";

// Process one pending document job.
export const processDocumentJobService = async (jobId) => {
    const job = await prisma.documentProcessingJob.findUnique({
        where: { id: jobId },
        include: {
            uploadAttempt: {
                include: {
                    acceptedVersion: true
                }
            }
        }
    });

    if (!job) {
        throw new Error("Document processing job not found.");
    }

    if (job.status !== "PENDING") {
        throw new Error("Document processing job is not pending.");
    }

    const version = job.uploadAttempt.acceptedVersion;

    if (!version) {
        throw new Error("Accepted document version not found.");
    }

    const attemptNumber = job.attemptCount + 1;

    // Start processing attempt.
    const attempt = await prisma.$transaction(async (tx) => {
        const claimed = await tx.documentProcessingJob.updateMany({
            where: {
                id: jobId,
                status: "PENDING"
            },
            data: {
                status: "RUNNING",
                attemptCount: {
                    increment: 1
                }
            }
        });

        if (claimed.count !== 1) {
            throw new Error("Document processing job is already claimed.");
        }

        return tx.documentProcessingAttempt.create({
            data: {
                jobId,
                attemptNumber,
                status: "RUNNING"
            }
        });
    });

    try {
        // Download original document.
        const file = await downloadFileService(version.fileKey);

        // Extract readable text.
        const extracted = await extractDocumentTextService({
            file,
            format: version.format
        });

        // Save extracted text and update processing state.
        await prisma.$transaction(async (tx) => {
            await tx.documentVersionText.upsert({
                where: {
                    documentVersionId: version.id
                },
                create: {
                    documentVersionId: version.id,
                    text: extracted.text
                },
                update: {
                    text: extracted.text
                }
            });

            await tx.documentVersion.update({
                where: { id: version.id },
                data: {
                    indexingStatus: "PENDING"
                }
            });

            await tx.documentProcessingAttempt.update({
                where: { id: attempt.id },
                data: {
                    status: "SUCCEEDED",
                    completedAt: new Date()
                }
            });

            await tx.documentProcessingJob.update({
                where: { id: jobId },
                data: {
                    status: "SUCCEEDED"
                }
            });
        });

        return {
            jobId,
            documentVersionId: version.id,
            characterCount: extracted.characterCount
        };
    } catch (error) {
        await prisma.$transaction(async (tx) => {
            await tx.documentProcessingAttempt.update({
                where: { id: attempt.id },
                data: {
                    status: "FAILED",
                    safeError: "Document text extraction failed.",
                    completedAt: new Date()
                }
            });

            await tx.documentProcessingJob.update({
                where: { id: jobId },
                data: {
                    status: "FAILED"
                }
            });
        });

        throw error;
    }
};
