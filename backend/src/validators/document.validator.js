import path from "node:path";
import { createHash } from "node:crypto";
import { fileTypeFromBuffer } from "file-type";

const allowedFormats = {
    ".pdf": "application/pdf",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".txt": "text/plain",
    ".md": "text/markdown",
};

const createValidationError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

export const validateDocumentFile = async (file) => {
    if (!file?.buffer || file.size === 0) {
        throw createValidationError(
            "A non-empty document is required",
            400
        );
    }

    const extension = path.extname(file.originalname).toLowerCase();
    const contentType = allowedFormats[extension];

    if (!contentType) {
        throw createValidationError(
            "Only PDF, DOCX, TXT and MD files are allowed",
            415
        );
    }

    if (extension === ".pdf" || extension === ".docx") {
        const detectedType = await fileTypeFromBuffer(file.buffer);

        if (detectedType?.mime !== contentType) {
            throw createValidationError(
                "Document content does not match its format",
                422
            );
        }
    } else {
        try {
            const content = new TextDecoder("utf-8", {
                fatal: true,
            }).decode(file.buffer);

            if (!content.trim() || content.includes("\0")) {
                throw new Error("Invalid text content");
            }
        } catch {
            throw createValidationError(
                "A valid UTF-8 text document is required",
                422
            );
        }
    }

    const sha256 = createHash("sha256")
        .update(file.buffer)
        .digest("hex");

    return {
        extension,
        format: extension.slice(1).toUpperCase(),
        contentType,
        sha256,
        fileSize: BigInt(file.size),
    };
};