# Aggroso RAG — Pipeline Architecture

## Overview

Aggroso RAG is a **Retrieval-Augmented Generation** system that lets users upload documents (PDF/TXT), index them as vector embeddings, and query them using natural language. The system retrieves relevant document chunks and generates AI-powered answers with source citations.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| File Storage | Cloudinary |
| OCR | OCR.space API |
| PDF Parsing | unpdf (pdfjs-dist wrapper) |
| Embeddings | HuggingFace `all-MiniLM-L6-v2` (384-dim) |
| Vector DB | Pinecone (serverless, cosine) |
| LLM | HuggingFace `Mistral-7B-Instruct-v0.2` |
| Frontend State | localStorage |

---

## 1. Ingestion Pipeline

```
POST /api/ingest
Content-Type: multipart/form-data
Body: { projectId, file (PDF or TXT) }
```

```mermaid
flowchart TD
    A[User uploads file] --> B[Upload to Cloudinary]
    B --> C{File type?}
    C -->|.txt| D[Read buffer as UTF-8]
    C -->|.pdf| E{Page count?}
    E -->|< 3 pages| F[OCR.space API]
    E -->|≥ 3 pages| G[unpdf local parser]
    D --> H[Text chunks]
    F --> H
    G --> H
    H --> I[Generate embeddings<br/>HuggingFace all-MiniLM-L6-v2]
    I --> J[Upsert vectors to Pinecone]
    J --> K[Return success + file URL]
```

### Step-by-Step Breakdown

#### 1.1 File Upload → Cloudinary
- **File**: `src/lib/cloudinary.ts`
- PDFs uploaded as `resource_type: 'image'` with `format: 'pdf'` (enables browser preview)
- TXT files uploaded as `resource_type: 'raw'`
- Returns `secure_url` for later reference

#### 1.2 Text Extraction (Conditional)

| Condition | Strategy | File |
|---|---|---|
| `.txt` file | `buffer.toString('utf-8')` | `src/app/api/ingest/route.ts` |
| PDF < 3 pages | OCR.space API (image-based OCR) | `src/lib/ocr.ts` |
| PDF ≥ 3 pages | unpdf local parser (text-layer extraction) | `src/lib/pdf-parser.ts` |

**Why conditional?** OCR.space gives better results for scanned/image PDFs but has page limits on free tier. `unpdf` is faster for text-heavy PDFs with 3+ pages.

Output format (both strategies):
```typescript
interface OCRPage {
    pageText: string;
    pageNumber: number;
}
```

#### 1.3 Text Chunking
- **File**: `src/lib/chunking.ts`
- Splits each page's text into overlapping chunks
- **Chunk size**: ~500 characters
- **Overlap**: ~50 characters
- Preserves `pageNumber` metadata per chunk

#### 1.4 Embedding Generation
- **File**: `src/lib/embeddings.ts`
- Model: `sentence-transformers/all-MiniLM-L6-v2`
- Output: 384-dimensional vector per chunk
- Provider: HuggingFace Inference API

#### 1.5 Vector Storage (Pinecone)
- **File**: `src/lib/pinecone.ts`
- Index name = `projectId` (lowercase, alphanumeric + hyphens)
- Auto-creates index if it doesn't exist (384 dims, cosine metric, AWS us-east-1)
- Each vector stored with metadata:

```typescript
{
    id: "uuid",
    values: [0.12, -0.34, ...],  // 384-dim embedding
    metadata: {
        text: "chunk content...",
        pdfUrl: "https://cloudinary.com/...",
        pageNumber: 3,
        docs: "document.pdf",
        projectId: "proj-abc12345"
    }
}
```

- Batch upsert in groups of 100

---

## 2. Retrieval Pipeline

```
POST /api/chat
Content-Type: application/json
Body: { query, projectId }
```

```mermaid
flowchart TD
    A[User sends query] --> B[Embed query<br/>all-MiniLM-L6-v2]
    B --> C[Search Pinecone<br/>Top 10 by cosine similarity]
    C --> D[Build context from<br/>top 10 chunks]
    D --> E[Send to LLM<br/>Mistral-7B-Instruct]
    E --> F[Return AI answer]
    C --> G[De-duplicate sources<br/>by URL + page number]
    G --> H[Return top 5 sources]
    F --> I[JSON Response]
    H --> I
```

### Step-by-Step Breakdown

#### 2.1 Query Embedding
- Same model as ingestion: `all-MiniLM-L6-v2`
- Ensures query vector lives in the same embedding space as stored chunks

#### 2.2 Vector Search
- **File**: `src/lib/pinecone.ts` → `queryPineconeVectorStore()`
- Searches the project's Pinecone index
- Returns **top 10** most similar chunks (by cosine similarity)
- Includes full metadata (text, source URL, page number, doc name)

#### 2.3 Context Assembly
- Top 10 chunks formatted as numbered context blocks:
```
[1] (Source: report.pdf, Page 5)
Chunk text content here...

[2] (Source: notes.txt, Page 1)
Another chunk content...
```

#### 2.4 LLM Response Generation
- **File**: `src/lib/llm.ts`
- Model: `mistralai/Mistral-7B-Instruct-v0.2`
- System prompt instructs the model to answer based on context only
- Non-streaming response (complete answer in one call)
- Max tokens: 1024, Temperature: 0.7

#### 2.5 Source Extraction
- De-duplicates sources by `(docsUrl, pageNumber)` pair
- Returns **top 5 unique source pages**:
```typescript
{
    docsUrl: "https://res.cloudinary.com/...",
    pageNo: 3,
    docsName: "report.pdf"
}
```

### Response Format

```json
{
    "answer": "Based on the documents, the terms and conditions state that...",
    "sources": [
        { "docsUrl": "https://...", "pageNo": 1, "docsName": "terms.pdf" },
        { "docsUrl": "https://...", "pageNo": 5, "docsName": "terms.pdf" },
        { "docsUrl": "https://...", "pageNo": 1, "docsName": "notes.txt" }
    ]
}
```

---

## 3. Frontend Flow

```mermaid
flowchart LR
    A["/ (Home)"] -->|Create Project| B["/project/[id]"]
    B -->|Upload docs| C["POST /api/ingest"]
    C -->|Success| B
    B -->|Chat with docs| D["/project/[id]/chat"]
    D -->|Send query| E["POST /api/chat"]
    E -->|Response| D
```

| Page | Route | Purpose |
|---|---|---|
| Home | `/` | List projects, create/delete projects |
| Project | `/project/[id]` | Upload PDF/TXT, view uploaded docs |
| Chat | `/project/[id]/chat` | Query docs, view AI answers + source sidebar |

---

## 4. File Structure

```
src/
├── app/
│   ├── api/
│   │   ├── ingest/route.ts    # Ingestion endpoint
│   │   └── chat/route.ts      # Retrieval endpoint
│   ├── project/
│   │   └── [id]/
│   │       ├── page.tsx        # Project detail (upload + docs)
│   │       └── chat/page.tsx   # Chat interface
│   ├── page.tsx                # Home (project list)
│   ├── layout.tsx              # Root layout
│   └── globals.css             # Design system
└── lib/
    ├── cloudinary.ts           # File upload
    ├── ocr.ts                  # OCR.space integration
    ├── pdf-parser.ts           # unpdf local parsing
    ├── chunking.ts             # Text chunking
    ├── embeddings.ts           # HF embeddings
    ├── pinecone.ts             # Vector DB operations
    ├── llm.ts                  # LLM chat completion
    └── storage.ts              # localStorage helpers
```

---

## 5. Environment Variables

| Variable | Required | Purpose |
|---|---|---|
| `CLOUDINARY_CLOUD_NAME` | ✅ | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | ✅ | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | ✅ | Cloudinary API secret |
| `PINECONE_API_KEY` | ✅ | Pinecone vector DB key |
| `HUGGINGFACE_API_KEY` | ✅ | HuggingFace Inference API token |
| `OCR_SPACE_API_KEY` | ✅ | OCR.space API key (free tier) |
