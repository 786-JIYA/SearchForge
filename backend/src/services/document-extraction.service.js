
import { PDFParse } from "pdf-parse";
import { extractRawText } from "mammoth";

// Create consistent service errors.
const createServiceError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;
    return error;
};

// Convert Supabase Blob or binary data into a Buffer.
const convertToBuffer = async (file) => {
    if (Buffer.isBuffer(file)) {
        return file;
    }

    if (file instanceof Uint8Array) {
        return Buffer.from(file);
    }

    if (file && typeof file.arrayBuffer === "function") {
        return Buffer.from(await file.arrayBuffer());
    }

    throw createServiceError(
        "Invalid document file data.",
        400
    );
};

// Normalize extracted text.
const normalizeText = (text) => {
    return text
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n")
        .replace(/\u0000/g, "")
        .trim();
};

// Extract text from PDF.
const extractPdfText = async (buffer) => {
    const parser = new PDFParse({
        data: buffer
    });

    try {
        const result = await parser.getText();
        return result.text;
    } finally {
        await parser.destroy();
    }
};

// Extract text from DOCX.
const extractDocxText = async (buffer) => {
    const result = await extractRawText({
        buffer
    });

    return result.value;
};

// Extract text from TXT and Markdown.
const extractPlainText = (buffer) => {
    try {
        const decoder = new TextDecoder("utf-8", {
            fatal: true
        });

        return decoder.decode(buffer);
    } catch {
        throw createServiceError(
            "Document contains invalid UTF-8 text.",
            400
        );
    }
};

// Main extraction service.
export const extractDocumentTextService = async ({
    file,
    format
}) => {
    if (!file) {
        throw createServiceError(
            "Document file is required.",
            400
        );
    }

    const buffer = await convertToBuffer(file);

    if (!buffer.length) {
        throw createServiceError(
            "Cannot extract text from an empty file.",
            400
        );
    }

    let extractedText;

    switch (format) {
        case "PDF":
            extractedText = await extractPdfText(buffer);
            break;

        case "DOCX":
            extractedText = await extractDocxText(buffer);
            break;

        case "TXT":
        case "MD":
            extractedText = extractPlainText(buffer);
            break;

        default:
            throw createServiceError(
                "Unsupported document format.",
                400
            );
    }

    const text = normalizeText(extractedText);

    if (!text) {
        throw createServiceError(
            "No readable text found in the document.",
            422
        );
    }

    return {
        text,
        characterCount: text.length
    };
};
