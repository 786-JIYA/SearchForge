
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";

import {
    extractDocumentTextService
} from "../../src/services/document-extraction.service.js";

const fixturesPath = new URL("../fixtures/", import.meta.url);

test("should extract text from DOCX", async () => {
    const file = await fs.readFile(
        new URL("valid.docx", fixturesPath)
    );

    const result = await extractDocumentTextService({
        file,
        format: "DOCX"
    });

    assert.equal(result.text, "SearchForge test document");
    assert.equal(result.characterCount, 25);
});

test("should extract text from TXT", async () => {
    const file = Buffer.from(
        "SearchForge plain text test",
        "utf-8"
    );

    const result = await extractDocumentTextService({
        file,
        format: "TXT"
    });

    assert.equal(result.text, "SearchForge plain text test");
});

test("should extract text from Markdown", async () => {
    const file = Buffer.from(
        "# SearchForge\n\nRAG document extraction",
        "utf-8"
    );

    const result = await extractDocumentTextService({
        file,
        format: "MD"
    });

    assert.equal(
        result.text,
        "# SearchForge\n\nRAG document extraction"
    );
});

test("should reject empty files", async () => {
    await assert.rejects(
        extractDocumentTextService({
            file: Buffer.alloc(0),
            format: "TXT"
        }),
        {
            message: "Cannot extract text from an empty file."
        }
    );
});

test("should reject unsupported formats", async () => {
    await assert.rejects(
        extractDocumentTextService({
            file: Buffer.from("test"),
            format: "XLSX"
        }),
        {
            message: "Unsupported document format."
        }
    );
});

test("should reject invalid UTF-8 text", async () => {
    await assert.rejects(
        extractDocumentTextService({
            file: Buffer.from([0xff, 0xfe, 0xfd]),
            format: "TXT"
        }),
        {
            message: "Document contains invalid UTF-8 text."
        }
    );
});


test("should extract text from PDF", async () => {
    const file = await fs.readFile(
        new URL("valid.pdf", fixturesPath)
    );

    const result = await extractDocumentTextService({
        file,
        format: "PDF"
    });

    assert.ok(
        result.text.includes("SearchForge PDF test"),
        `Unexpected extracted text: ${result.text}`
    );

    assert.equal(
        result.characterCount,
        result.text.length
    );
});
