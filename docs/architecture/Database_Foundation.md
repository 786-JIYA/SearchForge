# SearchForge — V1 Database Foundation

## Overview

SearchForge is an Engineering Knowledge Retrieval Platform designed to help engineering teams organize, index, search and retrieve technical knowledge from different types of engineering documents.

Engineering teams generate large amounts of technical knowledge through incident reports, debugging solutions, API documentation, architecture decision records (ADRs), runbooks and technical guides. However, this information is often scattered across multiple documents, making it difficult to locate reliable solutions when they are needed.

SearchForge aims to solve this problem by building a centralized, workspace-based knowledge retrieval system with document processing, custom indexing, relevance-based search and evidence-grounded AI answers.

This PR establishes the V1 PostgreSQL database foundation using Prisma ORM and custom PostgreSQL integrity constraints.

---

## V1 Product Features

### 1. Authentication and Account Management
- User registration and login.
- Email verification.
- Password reset.
- Session management.
- Secure token storage using hashes.
- Account status and platform-level roles.

### 2. Workspace Management
- Create and manage workspaces.
- Workspace owners and members.
- Workspace-level access control.
- Isolated document and search data.
- Workspace-specific categories and tags.

### 3. Document Management
- Support for PDF, DOCX, TXT and Markdown documents.
- Document upload validation.
- SHA-256 file integrity identification.
- Document versions and version history.
- Soft deletion and restoration.
- Workspace-document associations.
- Upload attempt tracking.

### 4. Background Document Processing
- Asynchronous processing architecture.
- Malware scanning jobs and attempts.
- Document extraction and text normalization.
- Passage-based document chunking.
- Processing status and retry tracking.
- Separate indexing and processing workflows.

### 5. Custom Search Infrastructure
- Document passages stored independently.
- Inverted index data structures.
- Term frequency and token-position storage.
- Index generations for document versions.
- Active index generation tracking.
- Foundation for BM25 relevance ranking.
- Workspace-scoped search and filtering.
- Search history and match modes.

### 6. Evidence-Grounded RAG
- Retrieve relevant document passages before generating an answer.
- Build AI context from retrieved evidence.
- Maintain source-to-answer traceability.
- Store generated answers and their supporting sources.
- Support insufficient-evidence handling.

The V1 foundation focuses on retrieval-first RAG rather than allowing an LLM to answer without supporting evidence.

---

## Database Architecture

The initial Prisma schema establishes 26 models across these functional areas:

| Area | Models |
|---|---|
| Authentication | User, Session, EmailVerificationToken, PasswordResetToken |
| Workspace | Workspace, WorkspaceMember |
| Documents | Document, DocumentVersion, DocumentVersionText, WorkspaceDocument |
| Uploads | DocumentUploadAttempt |
| Organization | WorkspaceCategory, WorkspaceTag, WorkspaceDocumentTag |
| Malware scanning | MalwareScanJob, MalwareScanAttempt |
| Processing | DocumentProcessingJob, DocumentProcessingAttempt |
| Passage storage | DocumentPassage |
| Indexing | DocumentIndexGeneration, IndexingJob, IndexingAttempt, InvertedIndexEntry |
| Search and RAG | SearchHistory, GeneratedAnswer, AnswerSource |

### Custom PostgreSQL Integrity

In addition to Prisma-generated tables and relationships, the initial migration includes custom SQL constraints, indexes, functions and triggers.

These enforce important rules such as:

- Valid account and document lifecycle states.
- Unique active workspace membership.
- At most one active workspace owner.
- Document version integrity.
- Valid passage offsets and token counts.
- Inverted-index term-frequency and position consistency.
- Index-generation and document-version consistency.
- Active index-generation integrity.
- Workspace isolation for search history.
- Answer and source relationship integrity.
- Immutable document and passage content where required.

These database-level checks provide additional protection beyond application-level validation.

---

## Technology Stack

- Node.js
- Express.js
- PostgreSQL
- Prisma ORM
- Redis and BullMQ (planned for background processing)
- React (planned for frontend)
- LLM integration for evidence-grounded answers (planned)

---

## Engineering Decisions

- PostgreSQL is the primary relational data store.
- Prisma manages the application data model and migrations.
- Custom SQL handles integrity rules that are not fully represented by Prisma schema declarations.
- Document versions and index generations are modeled separately to support reliable reprocessing and reindexing.
- Background jobs and attempts are represented explicitly for traceability and retry management.
- Workspace membership is the foundation for tenant-level data isolation.
- Database migrations are kept version-controlled and reproducible.

---

## Scope of This PR

This PR establishes the V1 database foundation:

- Initial Prisma schema.
- Initial PostgreSQL migration.
- Custom integrity constraints and triggers.
- Prisma 7 configuration.
- TypeScript configuration.
- Application database-role permission draft.
- V1 seed-file placeholder.

It does not implement the application APIs, upload pipeline, background workers, search engine or RAG execution yet.

---

## Upcoming Development Milestones

1. Express backend foundation and Prisma connection.
2. Authentication and session management.
3. Workspace and membership APIs.
4. Secure document upload and version management.
5. Background processing and text extraction.
6. Passage generation and custom inverted indexing.
7. Keyword search and BM25 ranking.
8. Evidence-grounded RAG with source citations.
9. React frontend and complete integration.

**Long-term engineering goal:** Build SearchForge as a reliable, explainable and scalable knowledge retrieval system, with a strong emphasis on backend architecture, data integrity, search algorithms and grounded AI.