
-- =====================================================================
-- SearchForge V1: PostgreSQL constraints and integrity triggers
--
-- Apply only to a CLEAN database.
-- Append this file to the generated initial Prisma migration.
--
-- Prisma does not represent these CHECK constraints and triggers.
-- Preserve them in future migrations.
--
-- V1 only. V2 purge, invitation, audit, agent and notification
-- infrastructure is intentionally excluded.
-- =====================================================================


-- =====================================================================
-- 1. CHECK CONSTRAINTS
-- =====================================================================

-- User
ALTER TABLE "User"
  ADD CONSTRAINT "User_email_lowercase"
    CHECK ("email" = lower("email")),
  ADD CONSTRAINT "User_password_nonempty"
    CHECK (length("passwordHash") > 0);


-- Workspace lifecycle
ALTER TABLE "Workspace"
  ADD CONSTRAINT "Workspace_lifecycle"
    CHECK (
      ("status" = 'ACTIVE' AND "deletedAt" IS NULL)
      OR
      ("status" = 'SOFT_DELETED' AND "deletedAt" IS NOT NULL)
    );


-- Workspace membership lifecycle
ALTER TABLE "WorkspaceMember"
  ADD CONSTRAINT "WorkspaceMember_active_not_ended"
    CHECK (
      "status" <> 'ACTIVE'
      OR ("leftAt" IS NULL AND "removedAt" IS NULL)
    ),
  ADD CONSTRAINT "WorkspaceMember_left_has_leftAt"
    CHECK (
      "status" <> 'LEFT'
      OR ("leftAt" IS NOT NULL AND "removedAt" IS NULL)
    ),
  ADD CONSTRAINT "WorkspaceMember_removed_has_removedAt"
    CHECK (
      "status" <> 'REMOVED'
      OR ("removedAt" IS NOT NULL AND "leftAt" IS NULL)
    );


-- Document lifecycle
ALTER TABLE "Document"
  ADD CONSTRAINT "Document_lifecycle"
    CHECK (
      ("status" = 'ACTIVE' AND "deletedAt" IS NULL)
      OR
      ("status" = 'SOFT_DELETED' AND "deletedAt" IS NOT NULL)
    );


-- Document versions
ALTER TABLE "DocumentVersion"
  ADD CONSTRAINT "DocumentVersion_number_positive"
    CHECK ("versionNumber" > 0),
  ADD CONSTRAINT "DocumentVersion_size_positive"
    CHECK ("fileSize" > 0),
  ADD CONSTRAINT "DocumentVersion_sha256_format"
    CHECK ("sha256" ~ '^[0-9a-f]{64}$');


-- Upload attempts
ALTER TABLE "DocumentUploadAttempt"
  ADD CONSTRAINT "DocumentUploadAttempt_size_nonneg"
    CHECK ("fileSize" >= 0),
  ADD CONSTRAINT "DocumentUploadAttempt_sha256_format"
    CHECK ("sha256" ~ '^[0-9a-f]{64}$'),
  ADD CONSTRAINT "DocumentUploadAttempt_base_version_positive"
    CHECK (
      "baseVersionNumber" IS NULL
      OR "baseVersionNumber" > 0
    );


-- Document passages
ALTER TABLE "DocumentPassage"
  ADD CONSTRAINT "DocumentPassage_ordinal_nonneg"
    CHECK ("ordinal" >= 0),
  ADD CONSTRAINT "DocumentPassage_tokens_nonneg"
    CHECK ("tokenCount" >= 0),
  ADD CONSTRAINT "DocumentPassage_start_nonneg"
    CHECK ("startOffset" >= 0),
  ADD CONSTRAINT "DocumentPassage_end_after_start"
    CHECK ("endOffset" > "startOffset"),
  ADD CONSTRAINT "DocumentPassage_page_positive"
    CHECK ("pageNumber" IS NULL OR "pageNumber" > 0);


-- Index entries
ALTER TABLE "InvertedIndexEntry"
  ADD CONSTRAINT "InvertedIndexEntry_tf_positive"
    CHECK ("termFrequency" > 0),
  ADD CONSTRAINT "InvertedIndexEntry_term_nonempty"
    CHECK (length("term") > 0),
  ADD CONSTRAINT "InvertedIndexEntry_positions_count"
    CHECK (cardinality("positions") = "termFrequency");


-- Index generations
ALTER TABLE "DocumentIndexGeneration"
  ADD CONSTRAINT "DocumentIndexGeneration_count_nonneg"
    CHECK ("passageCount" >= 0);


-- Malware scanning
-- Exactly one target must be supplied:
-- either an upload attempt or an existing document version.
ALTER TABLE "MalwareScanJob"
  ADD CONSTRAINT "MalwareScanJob_exactly_one_target"
    CHECK (
      ("uploadAttemptId" IS NOT NULL AND "documentVersionId" IS NULL)
      OR
      ("uploadAttemptId" IS NULL AND "documentVersionId" IS NOT NULL)
    ),
  ADD CONSTRAINT "MalwareScanJob_count_nonneg"
    CHECK ("attemptCount" >= 0);


-- Job attempt counters
ALTER TABLE "DocumentProcessingJob"
  ADD CONSTRAINT "DocumentProcessingJob_count_nonneg"
    CHECK ("attemptCount" >= 0);

ALTER TABLE "IndexingJob"
  ADD CONSTRAINT "IndexingJob_count_nonneg"
    CHECK ("attemptCount" >= 0);


-- Attempt numbers
ALTER TABLE "MalwareScanAttempt"
  ADD CONSTRAINT "MalwareScanAttempt_number_positive"
    CHECK ("attemptNumber" >= 1);

ALTER TABLE "DocumentProcessingAttempt"
  ADD CONSTRAINT "DocumentProcessingAttempt_number_positive"
    CHECK ("attemptNumber" >= 1);

ALTER TABLE "IndexingAttempt"
  ADD CONSTRAINT "IndexingAttempt_number_positive"
    CHECK ("attemptNumber" >= 1);


-- Generated answers
ALTER TABLE "GeneratedAnswer"
  ADD CONSTRAINT "GeneratedAnswer_tokens_nonneg"
    CHECK (
      "inputTokens" >= 0
      AND "outputTokens" >= 0
    ),
  ADD CONSTRAINT "GeneratedAnswer_ms_nonneg"
    CHECK (
      ("retrievalMs" IS NULL OR "retrievalMs" >= 0)
      AND
      ("totalMs" IS NULL OR "totalMs" >= 0)
    );


-- Answer source ranking
ALTER TABLE "AnswerSource"
  ADD CONSTRAINT "AnswerSource_rank_positive"
    CHECK ("rank" >= 1);


-- =====================================================================
-- 2. PARTIAL UNIQUE AND PERFORMANCE INDEXES
-- =====================================================================

-- A user can have only one ACTIVE membership in a workspace.
CREATE UNIQUE INDEX "WorkspaceMember_one_active_membership"
  ON "WorkspaceMember" ("workspaceId", "userId")
  WHERE "status" = 'ACTIVE';


-- A workspace can have at most one ACTIVE owner.
-- Application transactions must also ensure at least one owner exists.
CREATE UNIQUE INDEX "WorkspaceMember_one_active_owner"
  ON "WorkspaceMember" ("workspaceId")
  WHERE "role" = 'OWNER' AND "status" = 'ACTIVE';


-- A generation can have only one indexing job.
-- NULL generation jobs remain possible.
CREATE UNIQUE INDEX "IndexingJob_one_job_per_generation"
  ON "IndexingJob" ("generationId")
  WHERE "generationId" IS NOT NULL;


-- =====================================================================
-- 3. WORKSPACE CATEGORY INTEGRITY
-- =====================================================================

-- A document's category must belong to the same workspace
-- as its WorkspaceDocument link.

CREATE OR REPLACE FUNCTION sf_check_workspace_document()
RETURNS trigger AS $$
BEGIN
  IF NEW."categoryId" IS NOT NULL
     AND NOT EXISTS (
       SELECT 1
       FROM "WorkspaceCategory" c
       WHERE c."id" = NEW."categoryId"
         AND c."workspaceId" = NEW."workspaceId"
     )
  THEN
    RAISE EXCEPTION
      'category does not belong to this workspace'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TRIGGER "WorkspaceDocument_integrity"
  BEFORE INSERT OR UPDATE ON "WorkspaceDocument"
  FOR EACH ROW
  EXECUTE FUNCTION sf_check_workspace_document();


-- =====================================================================
-- 4. WORKSPACE TAG INTEGRITY
-- =====================================================================

-- A tag must belong to the workspace containing the
-- WorkspaceDocument link.

CREATE OR REPLACE FUNCTION sf_check_document_tag()
RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM "WorkspaceDocument" wd
    JOIN "WorkspaceTag" t
      ON t."workspaceId" = wd."workspaceId"
    WHERE wd."id" = NEW."workspaceDocumentId"
      AND t."id" = NEW."tagId"
      AND wd."deletedAt" IS NULL
  )
  THEN
    RAISE EXCEPTION
      'tag must belong to the active workspace-document link'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TRIGGER "WorkspaceDocumentTag_integrity"
  BEFORE INSERT OR UPDATE ON "WorkspaceDocumentTag"
  FOR EACH ROW
  EXECUTE FUNCTION sf_check_document_tag();


-- =====================================================================
-- 5. ACTIVE DOCUMENT GENERATION INTEGRITY
-- =====================================================================

-- A document's active generation must:
-- 1. Exist.
-- 2. Belong to a version of that document.
-- 3. Have READY status.

CREATE OR REPLACE FUNCTION sf_check_active_generation()
RETURNS trigger AS $$
BEGIN
  IF NEW."activeGenerationId" IS NOT NULL
     AND NOT EXISTS (
       SELECT 1
       FROM "DocumentIndexGeneration" g
       JOIN "DocumentVersion" v
         ON v."id" = g."documentVersionId"
       WHERE g."id" = NEW."activeGenerationId"
         AND v."documentId" = NEW."id"
         AND g."status" = 'READY'
     )
  THEN
    RAISE EXCEPTION
      'active generation must belong to this document and be READY'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TRIGGER "Document_active_generation"
  BEFORE INSERT OR UPDATE OF "activeGenerationId" ON "Document"
  FOR EACH ROW
  EXECUTE FUNCTION sf_check_active_generation();


-- An active generation cannot leave READY status
-- until the document switches to another generation or clears its pointer.

CREATE OR REPLACE FUNCTION sf_protect_active_generation()
RETURNS trigger AS $$
BEGIN
  IF OLD."status" = 'READY'
     AND NEW."status" <> 'READY'
     AND EXISTS (
       SELECT 1
       FROM "Document" d
       WHERE d."activeGenerationId" = OLD."id"
     )
  THEN
    RAISE EXCEPTION
      'generation is active; switch the document pointer first'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TRIGGER "DocumentIndexGeneration_protect_active"
  BEFORE UPDATE OF "status" ON "DocumentIndexGeneration"
  FOR EACH ROW
  EXECUTE FUNCTION sf_protect_active_generation();


-- =====================================================================
-- 6. IMMUTABLE COLUMNS
-- =====================================================================

-- Some records contain historical or versioned data.
-- Their identity/scope/content columns must not be changed after creation.

CREATE OR REPLACE FUNCTION sf_immutable_columns()
RETURNS trigger AS $$
DECLARE
  col text;
BEGIN
  FOREACH col IN ARRAY TG_ARGV
  LOOP
    IF (to_jsonb(NEW) -> col) IS DISTINCT FROM
       (to_jsonb(OLD) -> col)
    THEN
      RAISE EXCEPTION
        '%.% is immutable',
        TG_TABLE_NAME,
        col
        USING ERRCODE = '23514';
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TRIGGER "WorkspaceCategory_immutable"
  BEFORE UPDATE ON "WorkspaceCategory"
  FOR EACH ROW
  EXECUTE FUNCTION sf_immutable_columns('workspaceId');


CREATE TRIGGER "WorkspaceTag_immutable"
  BEFORE UPDATE ON "WorkspaceTag"
  FOR EACH ROW
  EXECUTE FUNCTION sf_immutable_columns('workspaceId');


CREATE TRIGGER "WorkspaceDocument_immutable"
  BEFORE UPDATE ON "WorkspaceDocument"
  FOR EACH ROW
  EXECUTE FUNCTION sf_immutable_columns(
    'workspaceId',
    'documentId'
  );


CREATE TRIGGER "DocumentVersion_immutable"
  BEFORE UPDATE ON "DocumentVersion"
  FOR EACH ROW
  EXECUTE FUNCTION sf_immutable_columns(
    'documentId',
    'versionNumber',
    'sha256',
    'fileKey',
    'fileSize',
    'format'
  );


CREATE TRIGGER "DocumentPassage_immutable"
  BEFORE UPDATE ON "DocumentPassage"
  FOR EACH ROW
  EXECUTE FUNCTION sf_immutable_columns(
    'documentVersionId',
    'ordinal',
    'text',
    'tokenCount',
    'startOffset',
    'endOffset',
    'pageNumber',
    'sectionTitle'
  );


CREATE TRIGGER "DocumentIndexGeneration_immutable"
  BEFORE UPDATE ON "DocumentIndexGeneration"
  FOR EACH ROW
  EXECUTE FUNCTION sf_immutable_columns('documentVersionId');


-- =====================================================================
-- 7. INDEXING JOB INTEGRITY
-- =====================================================================

-- If an indexing job references a generation,
-- that generation must belong to the same document version.

CREATE OR REPLACE FUNCTION sf_check_indexing_job()
RETURNS trigger AS $$
BEGIN
  IF NEW."generationId" IS NOT NULL
     AND NOT EXISTS (
       SELECT 1
       FROM "DocumentIndexGeneration" g
       WHERE g."id" = NEW."generationId"
         AND g."documentVersionId" = NEW."documentVersionId"
     )
  THEN
    RAISE EXCEPTION
      'generation does not belong to the version being indexed'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TRIGGER "IndexingJob_integrity"
  BEFORE INSERT OR UPDATE ON "IndexingJob"
  FOR EACH ROW
  EXECUTE FUNCTION sf_check_indexing_job();


-- =====================================================================
-- 8. INVERTED INDEX VERSION INTEGRITY
-- =====================================================================

-- The passage and generation must belong to the same document version.
-- This prevents index entries from connecting unrelated versions.

CREATE OR REPLACE FUNCTION sf_check_inverted_index_entry()
RETURNS trigger AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM "DocumentIndexGeneration" g
    JOIN "DocumentPassage" p
      ON p."documentVersionId" = g."documentVersionId"
    WHERE g."id" = NEW."generationId"
      AND p."id" = NEW."passageId"
  )
  THEN
    RAISE EXCEPTION
      'passage and generation must belong to the same document version'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TRIGGER "InvertedIndexEntry_integrity"
  BEFORE INSERT OR UPDATE ON "InvertedIndexEntry"
  FOR EACH ROW
  EXECUTE FUNCTION sf_check_inverted_index_entry();


-- =====================================================================
-- 9. ACTIVE MEMBER ACCOUNT INTEGRITY
-- =====================================================================

-- Suspended accounts cannot become active workspace members.

CREATE OR REPLACE FUNCTION sf_check_member_account()
RETURNS trigger AS $$
BEGIN
  IF NEW."status" = 'ACTIVE'
     AND NOT EXISTS (
       SELECT 1
       FROM "User" u
       WHERE u."id" = NEW."userId"
         AND u."accountStatus" = 'ACTIVE'
     )
  THEN
    RAISE EXCEPTION
      'only ACTIVE accounts can become active workspace members'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TRIGGER "WorkspaceMember_account_active"
  BEFORE INSERT OR UPDATE ON "WorkspaceMember"
  FOR EACH ROW
  EXECUTE FUNCTION sf_check_member_account();


-- =====================================================================
-- 10. SEARCH HISTORY WORKSPACE INTEGRITY
-- =====================================================================

-- If a search is scoped to a workspace,
-- its user must be an active member of that workspace.

CREATE OR REPLACE FUNCTION sf_check_search_history()
RETURNS trigger AS $$
BEGIN
  IF NEW."workspaceId" IS NOT NULL
     AND NOT EXISTS (
       SELECT 1
       FROM "WorkspaceMember" m
       JOIN "Workspace" w
         ON w."id" = m."workspaceId"
       WHERE m."workspaceId" = NEW."workspaceId"
         AND m."userId" = NEW."userId"
         AND m."status" = 'ACTIVE'
         AND w."status" = 'ACTIVE'
     )
  THEN
    RAISE EXCEPTION
      'user must be an active member of the searched workspace'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TRIGGER "SearchHistory_integrity"
  BEFORE INSERT OR UPDATE ON "SearchHistory"
  FOR EACH ROW
  EXECUTE FUNCTION sf_check_search_history();


-- =====================================================================
-- 11. GENERATED ANSWER INTEGRITY
-- =====================================================================

-- The answer's search history must belong to the same user
-- and use the same workspace scope.
--
-- If workspaceId is supplied, the user must be an active member.

CREATE OR REPLACE FUNCTION sf_check_answer()
RETURNS trigger AS $$
BEGIN
  IF NEW."searchHistoryId" IS NOT NULL
     AND NOT EXISTS (
       SELECT 1
       FROM "SearchHistory" h
       WHERE h."id" = NEW."searchHistoryId"
         AND h."userId" = NEW."userId"
         AND h."workspaceId" IS NOT DISTINCT FROM NEW."workspaceId"
     )
  THEN
    RAISE EXCEPTION
      'search history user/workspace scope does not match answer'
      USING ERRCODE = '23514';
  END IF;

  IF NEW."workspaceId" IS NOT NULL
     AND NOT EXISTS (
       SELECT 1
       FROM "WorkspaceMember" m
       JOIN "Workspace" w
         ON w."id" = m."workspaceId"
       WHERE m."workspaceId" = NEW."workspaceId"
         AND m."userId" = NEW."userId"
         AND m."status" = 'ACTIVE'
         AND w."status" = 'ACTIVE'
     )
  THEN
    RAISE EXCEPTION
      'answer owner must be an active member of the workspace'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TRIGGER "GeneratedAnswer_integrity"
  BEFORE INSERT OR UPDATE ON "GeneratedAnswer"
  FOR EACH ROW
  EXECUTE FUNCTION sf_check_answer();


-- =====================================================================
-- 12. ANSWER SOURCE INTEGRITY
-- =====================================================================

-- A source passage must belong to the recorded document version.
--
-- If the answer has a workspace scope, the source document must be
-- actively linked to that workspace.
--
-- For workspaceId = NULL, the source must belong to an active
-- workspace the answer owner can access.

CREATE OR REPLACE FUNCTION sf_check_answer_source()
RETURNS trigger AS $$
DECLARE
  answer_user_id UUID;
  answer_workspace_id UUID;
  source_document_id UUID;
BEGIN
  SELECT a."userId", a."workspaceId"
  INTO answer_user_id, answer_workspace_id
  FROM "GeneratedAnswer" a
  WHERE a."id" = NEW."answerId";

  IF answer_user_id IS NULL THEN
    RAISE EXCEPTION
      'answer does not exist'
      USING ERRCODE = '23514';
  END IF;

  SELECT d."id"
  INTO source_document_id
  FROM "DocumentPassage" p
  JOIN "DocumentVersion" v
    ON v."id" = p."documentVersionId"
  JOIN "Document" d
    ON d."id" = v."documentId"
  WHERE p."id" = NEW."passageId"
    AND p."documentVersionId" = NEW."documentVersionId";

  IF source_document_id IS NULL THEN
    RAISE EXCEPTION
      'passage does not belong to recorded document version'
      USING ERRCODE = '23514';
  END IF;

  IF answer_workspace_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1
      FROM "WorkspaceDocument" wd
      WHERE wd."workspaceId" = answer_workspace_id
        AND wd."documentId" = source_document_id
        AND wd."deletedAt" IS NULL
    )
    THEN
      RAISE EXCEPTION
        'answer source is not actively linked to the answer workspace'
        USING ERRCODE = '23514';
    END IF;
  ELSE
    IF NOT EXISTS (
      SELECT 1
      FROM "WorkspaceDocument" wd
      JOIN "WorkspaceMember" m
        ON m."workspaceId" = wd."workspaceId"
      JOIN "Workspace" w
        ON w."id" = wd."workspaceId"
      WHERE wd."documentId" = source_document_id
        AND wd."deletedAt" IS NULL
        AND m."userId" = answer_user_id
        AND m."status" = 'ACTIVE'
        AND w."status" = 'ACTIVE'
    )
    THEN
      RAISE EXCEPTION
        'answer owner does not have access to the source document'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


CREATE TRIGGER "AnswerSource_integrity"
  BEFORE INSERT OR UPDATE ON "AnswerSource"
  FOR EACH ROW
  EXECUTE FUNCTION sf_check_answer_source();


-- =====================================================================
-- 13. VERIFICATION QUERIES
-- =====================================================================

-- Each query should return zero rows after application data exists.

-- Active workspaces without an active OWNER:
--
-- SELECT w."id"
-- FROM "Workspace" w
-- WHERE w."status" = 'ACTIVE'
-- AND NOT EXISTS (
--   SELECT 1
--   FROM "WorkspaceMember" m
--   WHERE m."workspaceId" = w."id"
--     AND m."role" = 'OWNER'
--     AND m."status" = 'ACTIVE'
-- );

-- Cross-version inverted index entries:
--
-- SELECT e."generationId", e."passageId"
-- FROM "InvertedIndexEntry" e
-- JOIN "DocumentIndexGeneration" g
--   ON g."id" = e."generationId"
-- JOIN "DocumentPassage" p
--   ON p."id" = e."passageId"
-- WHERE g."documentVersionId" <> p."documentVersionId";

-- Workspace categories assigned to the wrong workspace:
--
-- SELECT wd."id"
-- FROM "WorkspaceDocument" wd
-- JOIN "WorkspaceCategory" c
--   ON c."id" = wd."categoryId"
-- WHERE wd."workspaceId" <> c."workspaceId";

-- Workspace tags assigned to the wrong workspace:
--
-- SELECT wdt."id"
-- FROM "WorkspaceDocumentTag" wdt
-- JOIN "WorkspaceDocument" wd
--   ON wd."id" = wdt."workspaceDocumentId"
-- JOIN "WorkspaceTag" t
--   ON t."id" = wdt."tagId"
-- WHERE wd."workspaceId" <> t."workspaceId";

-- Answer sources whose passage and version do not match:
--
-- SELECT s."id"
-- FROM "AnswerSource" s
-- JOIN "DocumentPassage" p
--   ON p."id" = s."passageId"
-- WHERE p."documentVersionId" <> s."documentVersionId";
