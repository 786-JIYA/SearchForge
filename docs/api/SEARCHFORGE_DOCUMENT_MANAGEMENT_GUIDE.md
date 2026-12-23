# SearchForge — Document Management Implementation Guide

**Project:** SearchForge — Engineering Knowledge Retrieval Platform  
**Module:** Document Management  
**Backend:** Node.js, Express 5, Prisma 7, PostgreSQL  
**Architecture:** Workspace-based, versioned document management  
**Starting Point:** Authentication and Workspace API foundations completed

---

# 1. Module Objective

Build a complete document management system that allows authenticated workspace members to:

- Upload engineering documents.
- Organize documents inside workspaces.
- Manage document metadata.
- Maintain document versions.
- View and download documents.
- Categorize and tag documents.
- Control document access through workspace membership.
- Track upload attempts and document processing status.
- Safely delete documents without immediately destroying historical records.

Supported document formats:

- PDF
- DOCX
- TXT
- MD

The module must also provide a reliable foundation for future document processing, indexing and RAG.

# 2. Existing Database Architecture

We will use the existing Prisma models instead of creating duplicate models.

| Model | Responsibility |
|---|---|
| Document | Main document identity and metadata |
| DocumentVersion | Uploaded file versions |
| DocumentVersionText | Extracted text |
| WorkspaceDocument | Workspace-document relationship |
| DocumentUploadAttempt | Upload lifecycle tracking |
| WorkspaceCategory | Workspace-specific categories |
| WorkspaceTag | Workspace-specific tags |
| WorkspaceDocumentTag | Document-tag relationship |
| MalwareScanJob | Malware scanning jobs |
| DocumentProcessingJob | Background processing jobs |
| DocumentPassage | Extracted text chunks |
| DocumentIndexGeneration | Index generation tracking |
| InvertedIndexEntry | Keyword search index |

Important design principles:

1. A Document represents a logical document.
2. A DocumentVersion represents a particular uploaded file.
3. A WorkspaceDocument connects a document to a workspace.
4. A document may have multiple versions.
5. Workspace membership determines access to workspace documents.

# 3. Implementation Roadmap

## PHASE 1 — Document Foundation

Goal: Understand and establish the document architecture.

Tasks:

- [ ] Review existing Document model.
- [ ] Review DocumentVersion model.
- [ ] Understand WorkspaceDocument relationships.
- [ ] Understand DocumentUploadAttempt.
- [ ] Verify Prisma relations and constraints.
- [ ] Identify existing migrations and database state.
- [ ] Define document access and ownership rules.
- [ ] Define storage strategy and file naming conventions.

Deliverable: Finalized document architecture before implementing APIs.

## PHASE 2 — Document Upload API

Goal: Allow authenticated workspace members to upload documents.

Features:

- [ ] Accept multipart/form-data uploads.
- [ ] Validate required metadata.
- [ ] Validate file extensions.
- [ ] Validate MIME types.
- [ ] Validate actual file signatures (magic bytes).
- [ ] Enforce maximum file size.
- [ ] Calculate SHA-256 file hash.
- [ ] Generate safe storage keys.
- [ ] Store files outside the public directory.
- [ ] Verify workspace membership and permissions.
- [ ] Create DocumentUploadAttempt.
- [ ] Detect duplicate uploads.
- [ ] Create Document metadata.
- [ ] Create DocumentVersion.
- [ ] Create WorkspaceDocument relationship.
- [ ] Handle upload failures and clean up orphaned files.

Initial implementation will use local file storage behind a storage abstraction so that cloud storage can be introduced later.

Deliverable: Working and tested document upload API.

## PHASE 3 — Document Retrieval APIs

Goal: Allow users to retrieve documents safely.

Features:

- [ ] List workspace documents.
- [ ] Get document details.
- [ ] Get document by ID.
- [ ] Search documents by title.
- [ ] Filter by format.
- [ ] Filter by category.
- [ ] Filter by tags.
- [ ] Filter by upload date.
- [ ] Pagination and sorting.
- [ ] Display uploader information.
- [ ] Display document creation and update dates.
- [ ] Display current version and indexing status.

Important: Every retrieval operation must enforce workspace-level authorization.

Deliverable: Complete document listing and retrieval APIs.

## PHASE 4 — Document Download API

Goal: Allow authorized users to download uploaded documents.

Features:

- [ ] Download document's active version.
- [ ] Download a specific version.
- [ ] Verify workspace access.
- [ ] Verify document is active.
- [ ] Resolve the storage key safely.
- [ ] Set correct Content-Type.
- [ ] Set safe Content-Disposition filename.
- [ ] Handle missing files.
- [ ] Prevent path traversal and unauthorized file access.

Deliverable: Secure document download functionality.

## PHASE 5 — Document Version Management

Goal: Support updates without losing document history.

Features:

- [ ] Upload a new version of an existing document.
- [ ] Automatically increment versionNumber.
- [ ] Store versionLabel where provided.
- [ ] Calculate SHA-256 for each version.
- [ ] Track uploadedById.
- [ ] Maintain fileSize and format.
- [ ] List all document versions.
- [ ] Retrieve individual version details.
- [ ] Download historical versions.
- [ ] Handle duplicate versions.
- [ ] Prevent concurrent version-number conflicts.
- [ ] Maintain indexing status for each version.

Deliverable: Complete document version history.

## PHASE 6 — Document Organization

Goal: Make documents easy to organize and discover.

### A. Categories

- [ ] Create workspace category.
- [ ] List workspace categories.
- [ ] Rename category.
- [ ] Delete category safely.
- [ ] Assign category to document.
- [ ] Change document category.
- [ ] Validate category belongs to the same workspace.

### B. Tags

- [ ] Create workspace tag.
- [ ] List workspace tags.
- [ ] Rename tag.
- [ ] Delete tag.
- [ ] Add tags to documents.
- [ ] Remove tags from documents.
- [ ] Support multiple tags per document.
- [ ] Prevent duplicate tags.

Deliverable: Complete document categorization and tagging APIs.

## PHASE 7 — Document Lifecycle Management

Goal: Manage document deletion and lifecycle safely.

Features:

- [ ] Soft-delete a document from a workspace.
- [ ] Record deletedAt.
- [ ] Record deletedById.
- [ ] Prevent access to deleted workspace links.
- [ ] Handle documents linked to multiple workspaces.
- [ ] Restore a document where permitted.
- [ ] Prevent accidental deletion of shared documents.
- [ ] Define permanent deletion and file-retention policies.
- [ ] Clean up orphaned files safely.

Important: Deleting a WorkspaceDocument relationship must not automatically destroy a Document that is still linked to another workspace.

Deliverable: Safe document lifecycle management.

## PHASE 8 — Upload Security and Processing Handoff

Goal: Make document uploads reliable and ready for intelligence processing.

Features:

- [ ] Track upload attempt status.
- [ ] Implement malware scan job creation.
- [ ] Handle CLEAN, MALICIOUS and UNSCANNED verdicts.
- [ ] Quarantine suspicious files.
- [ ] Handle rejected uploads.
- [ ] Track processing job status.
- [ ] Implement retry handling.
- [ ] Prevent duplicate job creation.
- [ ] Handle stale upload attempts.
- [ ] Expose document processing status to clients.

Use the existing:
- DocumentUploadAttempt
- MalwareScanJob
- MalwareScanAttempt
- DocumentProcessingJob
- DocumentProcessingAttempt

Deliverable: Reliable upload lifecycle and processing handoff.

# 4. API Endpoint Roadmap

These are proposed endpoint names. We will finalize them while implementing each controller and route.

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/workspaces/:workspaceId/documents | Upload document |
| GET | /api/workspaces/:workspaceId/documents | List documents |
| GET | /api/workspaces/:workspaceId/documents/:documentId | Get document details |
| GET | /api/workspaces/:workspaceId/documents/:documentId/download | Download active version |
| GET | /api/workspaces/:workspaceId/documents/:documentId/versions | List versions |
| POST | /api/workspaces/:workspaceId/documents/:documentId/versions | Upload new version |
| GET | /api/workspaces/:workspaceId/documents/:documentId/versions/:versionId | Get version details |
| GET | /api/workspaces/:workspaceId/documents/:documentId/versions/:versionId/download | Download specific version |
| PATCH | /api/workspaces/:workspaceId/documents/:documentId | Update metadata |
| DELETE | /api/workspaces/:workspaceId/documents/:documentId | Soft-delete workspace document |
| POST | /api/workspaces/:workspaceId/documents/:documentId/restore | Restore document |

Category, tag and upload-status endpoints will be designed separately when those phases begin.

# 5. Backend Code Organization

Maintain the existing ESM architecture and follow the current project conventions.

Proposed structure:

backend/
- src/
  - controllers/
    - document.controller.js
    - document-version.controller.js
    - document-category.controller.js
    - document-tag.controller.js
  - services/
    - document.service.js
    - document-upload.service.js
    - document-version.service.js
    - document-category.service.js
    - document-tag.service.js
  - routes/
    - document.routes.js
  - middleware/
    - upload.middleware.js
  - validators/
    - document.validator.js
  - utils/
    - file-validation.js
    - file-hash.js
  - storage/
    - storage.service.js
- prisma/
  - schema.prisma

Adjust filenames to match existing project conventions when we inspect the repository.

# 6. Testing Strategy

Every API must be tested before moving to the next feature.

For every endpoint, verify:

- [ ] Successful request.
- [ ] Missing required fields.
- [ ] Invalid input.
- [ ] Invalid or expired authentication.
- [ ] Unauthorized workspace access.
- [ ] Inactive workspace membership.
- [ ] Nonexistent document or workspace.
- [ ] Duplicate requests.
- [ ] Database consistency.
- [ ] File storage consistency.
- [ ] Concurrent operations where relevant.

Use Postman for manual API testing and automated tests for important business rules.

# 7. Git and PR Workflow

For each independent feature:

1. Check current branch and git status.
2. Pull latest main before creating a feature branch.
3. Create a dedicated feature branch.
4. Implement one feature.
5. Test the API.
6. Review changes.
7. Stage only relevant files.
8. Commit with a meaningful message.
9. Push the feature branch.
10. Create a PR with a proper description.
11. Merge after review and successful tests.
12. Return to main and pull latest changes.

Never stage unrelated migration backups, debugging scripts or other user changes.

# 8. Definition of Done

Document Management is complete when:

- [ ] Users can upload supported engineering documents.
- [ ] Files are validated and safely stored.
- [ ] Workspace permissions are enforced.
- [ ] Documents can be listed and retrieved.
- [ ] Documents can be downloaded securely.
- [ ] Document metadata can be updated.
- [ ] Document versions are maintained.
- [ ] Categories and tags work correctly.
- [ ] Soft deletion and restoration work.
- [ ] Upload attempts are tracked.
- [ ] Processing jobs can be created and monitored.
- [ ] Important business rules have automated tests.
- [ ] All feature PRs are merged into main.

# 9. What Comes After Document Management?

Document management is the foundation, not the end of SearchForge.

The next major development phase will be:

1. PDF, DOCX and TXT text extraction.
2. Text cleaning and normalization.
3. Document chunking.
4. Passage storage.
5. Inverted indexing.
6. Keyword search using BM25.
7. Permission-aware retrieval.
8. RAG context construction.
9. LLM-generated answers.
10. Source citations and answer traceability.

These are the features that will turn SearchForge into an Engineering Knowledge Retrieval Platform.

# 10. Our Development Rules

- Implement one API at a time.
- Understand the database design before writing services.
- Explain what, why and how for every important decision.
- Write service logic with proper error handling.
- Keep controllers thin.
- Never bypass workspace authorization.
- Test before moving to the next API.
- Avoid unnecessary schema changes.
- Never add duplicate functionality.
- Do not blindly copy code; understand and be able to explain it.
- Keep backend notes for every completed feature.

**Primary Goal:** Build SearchForge as a production-minded, permission-aware engineering knowledge platform, while developing the ability to independently design, implement, debug and test backend systems.