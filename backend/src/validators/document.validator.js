import path from "node:path";

const allowedFormats = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".txt": "text/plain",
    ".md": "text/markdown",
};

export const validateDocumentFile = (file) => {
    if (!file || !file.buffer || file.size === 0) {
        const error = new Error("A non-empty document is required");
        error.statusCode = 400;
        throw error;
    }

    const extension = path.extname(file.originalname).toLowerCase();

    if (!allowedFormats[extension]) {
        const error = new Error("Only PDF, DOCX, TXT and MD files are allowed");
        error.statusCode = 415;
        throw error;
    }

    return {
        extension,
        format: extension.slice(1).toUpperCase(),
        contentType: allowedFormats[extension],
    };
};