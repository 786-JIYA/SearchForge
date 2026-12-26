import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";

import { validateDocumentFile } from "../../src/validators/document.validator.js";

describe("Document Validator", () => {
    it("should accept a valid TXT file", async () => {
        const buffer = Buffer.from("SearchForge engineering notes");

        const result = await validateDocumentFile({
            originalname: "notes.txt",
            buffer,
            size: buffer.length,
        });

        assert.equal(result.extension, ".txt");
        assert.equal(result.format, "TXT");
        assert.equal(result.contentType, "text/plain");
        assert.equal(result.fileSize, BigInt(buffer.length));
    });

    it("should accept a valid Markdown file", async () => {
        const buffer = Buffer.from("# SearchForge\nDocument upload");

        const result = await validateDocumentFile({
            originalname: "notes.md",
            buffer,
            size: buffer.length,
        });

        assert.equal(result.format, "MD");
        assert.equal(result.contentType, "text/markdown");
    });

    it("should reject an empty file", async () => {
        const buffer = Buffer.alloc(0);

        await assert.rejects(
            validateDocumentFile({
                originalname: "empty.txt",
                buffer,
                size: 0,
            }),
            { statusCode: 400 }
        );
    });

    it("should reject unsupported extensions", async () => {
        const buffer = Buffer.from("some content");

        await assert.rejects(
            validateDocumentFile({
                originalname: "image.png",
                buffer,
                size: buffer.length,
            }),
            { statusCode: 415 }
        );
    });

    it("should reject invalid UTF-8 text", async () => {
        const buffer = Buffer.from([0xff, 0xfe, 0xff]);

        await assert.rejects(
            validateDocumentFile({
                originalname: "invalid.txt",
                buffer,
                size: buffer.length,
            }),
            { statusCode: 422 }
        );
    });

    it("should reject PDF extension with non-PDF content", async () => {
        const buffer = Buffer.from("This is not a PDF document");

        await assert.rejects(
            validateDocumentFile({
                originalname: "fake.pdf",
                buffer,
                size: buffer.length,
            }),
            { statusCode: 422 }
        );
    });

    it("should calculate the correct SHA-256 hash", async () => {
        const buffer = Buffer.from("SearchForge test document");

        const result = await validateDocumentFile({
            originalname: "notes.txt",
            buffer,
            size: buffer.length,
        });

        const expectedHash = createHash("sha256")
            .update(buffer)
            .digest("hex");

        assert.equal(result.sha256, expectedHash);
        assert.equal(result.sha256.length, 64);
    });
});