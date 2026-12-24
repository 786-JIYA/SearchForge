
import {
    supabase,
    SUPABASE_STORAGE_BUCKET
} from "../config/supabase.js";

const createServiceError = (message, statusCode) => {
    const error = new Error(message);
    error.statusCode = statusCode;

    return error;
};

const getStorageErrorStatusCode = (error, fallback = 500) => {
    const statusCode = Number(error?.statusCode);

    if (
        Number.isInteger(statusCode) &&
        statusCode >= 400 &&
        statusCode <= 599
    ) {
        return statusCode;
    }

    return fallback;
};

// Validate storage object path
const validateFilePath = (filePath) => {
    if (
        typeof filePath !== "string" ||
        !filePath.trim() ||
        filePath.startsWith("/") ||
        filePath.includes("\\")
    ) {
        throw createServiceError(
            "Invalid storage file path",
            400
        );
    }

    const pathSegments = filePath.split("/");

    if (
        pathSegments.some(
            (segment) => !segment || segment === "." || segment === ".."
        )
    ) {
        throw createServiceError(
            "Invalid storage file path",
            400
        );
    }
};

// 1. Upload a file to Supabase Storage
export const uploadFileService = async ({
    filePath,
    file,
    contentType
}) => {
    validateFilePath(filePath);

    if (!Buffer.isBuffer(file) && !(file instanceof Uint8Array)) {
        throw createServiceError(
            "File must be provided as a Buffer or Uint8Array",
            400
        );
    }

    if (!file.length) {
        throw createServiceError(
            "Cannot upload an empty file",
            400
        );
    }

    if (
        typeof contentType !== "string" ||
        !contentType.trim()
    ) {
        throw createServiceError(
            "A valid content type is required",
            400
        );
    }

    const { data, error } = await supabase.storage
        .from(SUPABASE_STORAGE_BUCKET)
        .upload(filePath, file, {
            contentType,
            upsert: false
        });



    if (error) {
        throw createServiceError(
            `File upload failed: ${error.message}`,
            getStorageErrorStatusCode(error)
        );
    }

    return {
        path: data.path,
        fullPath: data.fullPath
    };
};

// 2. Download a file from Supabase Storage
export const downloadFileService = async (filePath) => {
    validateFilePath(filePath);

    const { data, error } = await supabase.storage
        .from(SUPABASE_STORAGE_BUCKET)
        .download(filePath);

    if (error) {
        throw createServiceError(
            `File download failed: ${error.message}`,
            getStorageErrorStatusCode(error)
        );
    }

    return data;
};

// 3. Delete a file from Supabase Storage
export const deleteFileService = async (filePath) => {
    validateFilePath(filePath);

    const { data, error } = await supabase.storage
        .from(SUPABASE_STORAGE_BUCKET)
        .remove([filePath]);

    if (error) {
        throw createServiceError(
            `File deletion failed: ${error.message}`,
            getStorageErrorStatusCode(error)
        );
    }

    return data;
};
