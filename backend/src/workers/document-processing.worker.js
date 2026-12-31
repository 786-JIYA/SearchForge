
import { prisma } from "../config/prisma.js";
import {
    processDocumentJobService
} from "../services/document-processing.service.js";

const POLLING_INTERVAL = 5000;

let isRunning = false;

const delay = (ms) =>
    new Promise((resolve) => setTimeout(resolve, ms));

const runWorker = async () => {
    while (isRunning) {
        try {
            const job = await prisma.documentProcessingJob.findFirst({
                where: {
                    status: "PENDING"
                },
                orderBy: {
                    createdAt: "asc"
                },
                select: {
                    id: true
                }
            });

            if (!job) {
                await delay(POLLING_INTERVAL);
                continue;
            }

            try {
                const result = await processDocumentJobService(job.id);

                console.log("Document processed:", result);
            } catch (error) {
                console.error("Document processing failed:", {
                    jobId: job.id,
                    message: error.message
                });
            }
        } catch (error) {
            console.error("Document worker error:", error.message);
            await delay(POLLING_INTERVAL);
        }
    }
};

export const startDocumentProcessingWorker = () => {
    if (isRunning) return;

    isRunning = true;

    console.log("Document processing worker started.");

    void runWorker();
};

export const stopDocumentProcessingWorker = () => {
    isRunning = false;
    console.log("Document processing worker stopping.");
};
