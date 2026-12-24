
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import {
    uploadFileService,
    downloadFileService,
    deleteFileService
} from "../../src/services/storage.service.js";

// Test 1: Reject unsafe storage paths
test("should reject unsafe storage paths", async () => {
    await assert.rejects(
        () => downloadFileService("../secret.txt"),
        { statusCode: 400 }
    );
});

// Test 2: Reject empty files
test("should reject empty files", async () => {
    await assert.rejects(
        () => uploadFileService({
            filePath: "tests/empty.txt",
            file: Buffer.alloc(0),
            contentType: "text/plain"
        }),
        { statusCode: 400 }
    );
});

// Test 3: Upload, download and delete a real file
test("should upload, download and delete a file", async () => {
    const filePath = `storage-tests/test-${randomUUID()}.txt`;
    const originalContent =
        "SearchForge storage integration test.";

    let uploaded = false;

    try {
        const uploadResult = await uploadFileService({
            filePath,
            file: Buffer.from(originalContent),
            contentType: "text/plain"
        });

        uploaded = true;

        assert.equal(uploadResult.path, filePath);

        const downloadedFile =
            await downloadFileService(filePath);

        const downloadedContent = await downloadedFile.text();

        assert.equal(downloadedContent, originalContent);

        await deleteFileService(filePath);
        uploaded = false;

    } finally {
        if (uploaded) {
            await deleteFileService(filePath);
        }
    }
});

test("should reject duplicate file uploads", async () => {
    const filePath = `storage-tests/duplicate-${randomUUID()}.txt`;

    const file = Buffer.from("Original content");

    let uploaded = false;

    try {
        await uploadFileService({
            filePath,
            file,
            contentType: "text/plain"
        });

        uploaded = true;

        await assert.rejects(
            () => uploadFileService({
                filePath,
                file: Buffer.from("Replacement content"),
                contentType: "text/plain"
            }),
            { statusCode: 409 }
        );

    } finally {
        if (uploaded) {
            await deleteFileService(filePath);
        }
    }
});
