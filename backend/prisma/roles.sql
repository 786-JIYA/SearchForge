
-- =====================================================================
-- SearchForge V1: PostgreSQL application role and least privilege
--
-- Purpose:
--   Restrict the normal application database account.
--
-- Run:
--   After applying Prisma migrations.
--   Execute as the database owner or administrator.
--
-- Security:
--   - Application can SELECT, INSERT and UPDATE.
--   - Application cannot DELETE core records.
--   - Application cannot create or alter database objects.
--   - Database migrations must use a separate privileged account.
-- =====================================================================


-- =====================================================================
-- 1. CREATE APPLICATION ROLE
-- =====================================================================

-- Create once, using a secure password-management process.
-- Do not commit passwords to Git.

-- CREATE ROLE searchforge_app LOGIN;


-- =====================================================================
-- 2. SCHEMA PERMISSIONS
-- =====================================================================

-- Remove default PUBLIC access.
REVOKE ALL ON SCHEMA public FROM PUBLIC;

-- Application can access objects inside the schema.
GRANT USAGE ON SCHEMA public TO searchforge_app;

-- Application cannot create tables, functions or other objects.
REVOKE CREATE ON SCHEMA public FROM searchforge_app;


-- =====================================================================
-- 3. REMOVE PUBLIC TABLE AND SEQUENCE ACCESS
-- =====================================================================

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;

REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;


-- =====================================================================
-- 4. APPLICATION TABLE PERMISSIONS
-- =====================================================================

-- Normal API and background workers.
-- No hard DELETE permission is granted.

GRANT SELECT, INSERT, UPDATE ON
    "User",
    "Session",
    "EmailVerificationToken",
    "PasswordResetToken",

    "Workspace",
    "WorkspaceMember",

    "Document",
    "DocumentVersion",
    "DocumentVersionText",
    "WorkspaceDocument",
    "DocumentUploadAttempt",

    "WorkspaceCategory",
    "WorkspaceTag",
    "WorkspaceDocumentTag",

    "MalwareScanJob",
    "MalwareScanAttempt",

    "DocumentProcessingJob",
    "DocumentProcessingAttempt",

    "DocumentPassage",
    "DocumentIndexGeneration",

    "IndexingJob",
    "IndexingAttempt",
    "InvertedIndexEntry",

    "SearchHistory",
    "GeneratedAnswer",
    "AnswerSource"

TO searchforge_app;


-- =====================================================================
-- 5. SEQUENCE PERMISSIONS
-- =====================================================================

-- Supports database-generated sequence values if used.
-- Harmless if the current schema uses UUIDs exclusively.

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public
TO searchforge_app;


-- =====================================================================
-- 6. SECURITY NOTES
-- =====================================================================

-- Application role intentionally has no:
--
-- DELETE
-- TRUNCATE
-- REFERENCES
-- TRIGGER
-- CREATE
-- ALTER DATABASE
-- DROP
--
-- Normal application operations should use:
-- - Soft deletion for workspaces and documents.
-- - Session revocation instead of deleting sessions.
-- - Explicit state transitions for jobs and processing attempts.
--
-- Permanent deletion and database maintenance require a separate,
-- explicitly authorized administrative process.
--
-- IMPORTANT:
-- Re-run reviewed grants after future migrations introduce new tables.
--
-- Do not use searchforge_app as the Prisma migration account.
-- Use a separate database-owner/migration account for migrations.
--
-- Verify effective permissions using a separate searchforge_app login.
-- =====================================================================
