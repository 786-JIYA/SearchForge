import multer from "multer";

const storage = multer.memoryStorage();

export const uploadDocumentMiddleware = multer({
    storage,
    limits: {
        fileSize: 10 * 1024 * 1024,
        files: 1,
    },
}).single("file");