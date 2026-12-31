
import "dotenv/config";
import app from "./app.js";

import {
    startDocumentProcessingWorker,
    stopDocumentProcessingWorker
} from "./workers/document-processing.worker.js";

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
    console.log(`SearchForge API running on port ${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || "development"}`);

    startDocumentProcessingWorker();
});

process.on("SIGINT", () => {
    stopDocumentProcessingWorker();
    server.close();
});

process.on("SIGTERM", () => {
    stopDocumentProcessingWorker();
    server.close();
});
