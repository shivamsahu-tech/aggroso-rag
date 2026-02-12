<p align="center">
  <h1 align="center">🧠 Aggroso RAG</h1>
  <p align="center">
    <strong>AI-Powered Document Intelligence — Upload, Index & Chat with Your Documents</strong>
  </p>
  <p align="center">
    <a href="https://aggroso-rag.vercel.app">🌐 Live Demo</a> · 
    <a href="https://drive.google.com/file/d/1Y9Sv7FaX0_C_qz2N2WKfTcaSllQBcSAW/view">🎬 Demo Video</a>
  </p>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-16-black?style=for-the-badge&logo=next.js" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/Pinecone-Vector_DB-00C7B7?style=for-the-badge" />
  <img src="https://img.shields.io/badge/HuggingFace-Mistral_7B-FFD21E?style=for-the-badge&logo=huggingface&logoColor=black" />
  <img src="https://img.shields.io/badge/Cloudinary-File_Storage-3448C5?style=for-the-badge&logo=cloudinary" />
</p>

---

## 📖 Overview

**Aggroso RAG** is a full-stack **Retrieval-Augmented Generation** system that enables users to upload documents (PDF/TXT), automatically index them as vector embeddings, and query them using natural language. The system retrieves the most relevant document chunks and generates AI-powered answers with precise source citations.

### ✨ Key Features

- 📄 **Multi-format Document Upload** — Support for PDF and TXT files
- 🔍 **Intelligent Text Extraction** — Adaptive strategy using OCR.space (scanned PDFs) or unpdf (text-layer PDFs)
- 🧩 **Smart Chunking** — Overlapping text chunks with word-boundary awareness  
- 🧠 **Semantic Vector Search** — 384-dim embeddings via `all-MiniLM-L6-v2`
- 💬 **AI-Powered Chat** — Context-grounded answers using `Mistral-7B-Instruct-v0.2`
- 📚 **Source Citations** — Top 5 de-duplicated source pages with PDF preview
- ☁️ **Cloud File Storage** — Persistent document storage via Cloudinary
- 🎨 **Modern Dark UI** — Glassmorphism design with gradient accents

---

## 🏗️ Pipeline Architecture

The system is composed of two core pipelines — **Ingestion** and **Retrieval** — as shown in the diagram below:

<p align="center">
  <img src="public/assets/pipeline-flow-diagram.png" alt="Aggroso RAG - Ingestion & Retrieval Pipeline Flow Diagram" width="100%" />
</p>

### 📥 Ingestion Pipeline (`POST /api/ingest`)

| Step | Description | File |
|------|-------------|------|
| **1. File Upload** | Upload to Cloudinary (PDFs as `image/pdf`, TXT as `raw`) | `src/lib/cloudinary.ts` |
| **2. Text Extraction** | Adaptive: OCR.space for scanned PDFs < 3 pages, unpdf for text-heavy PDFs ≥ 3 pages | `src/lib/ocr.ts`, `src/lib/pdf-parser.ts` |
| **3. Text Chunking** | Split into ~1000-char overlapping chunks with word-boundary awareness | `src/lib/chunking.ts` |
| **4. Embedding** | Generate 384-dim vectors using `all-MiniLM-L6-v2` via HuggingFace API | `src/lib/embeddings.ts` |
| **5. Indexing** | Batch upsert vectors to Pinecone with metadata (text, URL, page, doc name) | `src/lib/pinecone.ts` |

> **Why Conditional PDF Parsing?** OCR.space provides superior results for scanned/image-based PDFs but has page limits on the free tier. `unpdf` is significantly faster for text-heavy, digitally-created PDFs with 3+ pages and has no API rate limits.

### 💬 Retrieval Pipeline (`POST /api/chat`)

| Step | Description | File |
|------|-------------|------|
| **1. Query Embedding** | Same model as ingestion ensures consistent vector space | `src/lib/embeddings.ts` |
| **2. Vector Search** | Cosine similarity search returning top 10 chunks with metadata | `src/lib/pinecone.ts` |
| **3. Context Assembly** | Format top chunks as numbered context blocks with source info | `src/app/api/chat/route.ts` |
| **4. LLM Response** | System prompt instructs model to answer from context only (temp: 0.7, max: 1024 tokens) | `src/lib/llm.ts` |
| **5. Source Extraction** | De-duplicate by `(docsUrl, pageNumber)` → return top 5 unique sources | `src/app/api/chat/route.ts` |

### API Response Format

```json
{
  "answer": "Based on the documents, the terms and conditions state that...",
  "sources": [
    { "docsUrl": "https://res.cloudinary.com/...", "pageNo": 1, "docsName": "terms.pdf" },
    { "docsUrl": "https://res.cloudinary.com/...", "pageNo": 5, "docsName": "terms.pdf" },
    { "docsUrl": "https://res.cloudinary.com/...", "pageNo": 1, "docsName": "notes.txt" }
  ]
}
```

---

## 🖥️ Frontend Flow

| Page | Route | Features |
|------|-------|----------|
| **Home** | `/` | Create projects (auto-generated Pinecone-compatible IDs), list all projects, delete projects |
| **Project Detail** | `/project/[id]` | Upload PDF/TXT files, view uploaded documents with type badges, open files in new tab |
| **Chat** | `/project/[id]/chat` | Natural language query input, Markdown-rendered AI responses, source citation sidebar with PDF previews |

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Framework** | Next.js 16 (App Router) | Full-stack React framework with API routes |
| **Language** | TypeScript 5 | Type-safe development |
| **File Storage** | Cloudinary | Persistent cloud storage for uploaded documents |
| **OCR** | OCR.space API | Image-based text extraction for scanned PDFs |
| **PDF Parsing** | unpdf (pdfjs-dist wrapper) | Local text-layer extraction for digital PDFs |
| **Embeddings** | HuggingFace `all-MiniLM-L6-v2` | 384-dimensional sentence embeddings |
| **Vector DB** | Pinecone (serverless, cosine) | Scalable vector similarity search |
| **LLM** | HuggingFace `Mistral-7B-Instruct-v0.2` | Instruction-tuned language model for chat |
| **Markdown Rendering** | react-markdown | Rich AI response formatting |
| **Frontend State** | localStorage | Lightweight project metadata persistence |
| **Styling** | TailwindCSS + Custom CSS Design System | Dark mode, glassmorphism, gradient accents |

---

## 📂 Project Structure

```
aggroso-rag/
├── public/
│   └── assets/
│       └── pipeline-flow-diagram.png  # Architecture diagram
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── ingest/route.ts        # 📥 Document ingestion endpoint
│   │   │   └── chat/route.ts          # 💬 Retrieval & chat endpoint
│   │   ├── project/
│   │   │   └── [id]/
│   │   │       ├── page.tsx           # 📁 Project detail (upload + docs list)
│   │   │       └── chat/page.tsx      # 💬 Chat interface + source sidebar
│   │   ├── page.tsx                   # 🏠 Home (project list + create)
│   │   ├── layout.tsx                 # Root layout
│   │   └── globals.css                # 🎨 Design system (dark theme)
│   ├── lib/
│   │   ├── cloudinary.ts              # ☁️ Cloudinary file upload
│   │   ├── ocr.ts                     # 🔍 OCR.space integration
│   │   ├── pdf-parser.ts              # 📖 unpdf local PDF parsing
│   │   ├── chunking.ts                # ✂️ Text chunking with overlap
│   │   ├── embeddings.ts              # 🧠 HuggingFace embeddings
│   │   ├── pinecone.ts                # 📦 Vector DB operations
│   │   ├── llm.ts                     # 🤖 LLM chat completion
│   │   └── storage.ts                # 💾 localStorage project helpers
│   └── types/                         # TypeScript type definitions
├── PIPELINE.md                        # Detailed pipeline documentation
├── package.json
├── tsconfig.json
└── next.config.ts
```

---

##  Getting Started

### Prerequisites

- **Node.js** ≥ 18.x
- **npm** or **yarn**
- API Keys for: Cloudinary, Pinecone, HuggingFace, OCR.space

### Installation

```bash
# Clone the repository
git clone https://github.com/shivamsahu-tech/aggroso-rag.git
cd aggroso-rag

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env
```

### Environment Variables

Create a `.env` file in the root directory:

```env
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
PINECONE_API_KEY=your_pinecone_api_key
HUGGINGFACE_API_KEY=your_huggingface_token
OCR_SPACE_API_KEY=your_ocr_space_key
```

| Variable | Required | Purpose |
|----------|----------|---------|
| `CLOUDINARY_CLOUD_NAME` | ✅ | Cloudinary cloud name |
| `CLOUDINARY_API_KEY` | ✅ | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | ✅ | Cloudinary API secret |
| `PINECONE_API_KEY` | ✅ | Pinecone vector database key |
| `HUGGINGFACE_API_KEY` | ✅ | HuggingFace Inference API token |
| `OCR_SPACE_API_KEY` | ✅ | OCR.space API key (free tier) |

### Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to access the application.

### API Endpoints

#### `POST /api/ingest` — Document Ingestion

```bash
curl -X POST http://localhost:3000/api/ingest \
  -F "projectId=proj-abc12345" \
  -F "file=@document.pdf"
```

#### `POST /api/chat` — Chat with Documents

```bash
curl -X POST http://localhost:3000/api/chat \
  -H "Content-Type: application/json" \
  -d '{"query": "What are the key terms?", "projectId": "proj-abc12345"}'
```

---

## 🎬 Demo

🔗 **Live Application**: [aggroso-rag.vercel.app](https://aggroso-rag.vercel.app)

🎥 **Demo Video**: [Watch on Google Drive](https://drive.google.com/file/d/1Y9Sv7FaX0_C_qz2N2WKfTcaSllQBcSAW/view)

---

## 📝 Personal Note

Hey! 👋

I created the required project API (`http://localhost:3000/api/chat`) and also integrated a full-featured webpage. I used **Next.js + TypeScript + HuggingFace + Cloudinary + Pinecone** to build a complete RAG pipeline with both ingestion and retrieval capabilities.

The system uses a clean modular architecture where each responsibility (file upload, OCR, PDF parsing, chunking, embeddings, vector search, LLM generation) is isolated into its own module under `src/lib/`, making it highly maintainable and testable.

> I tried to deploy successfully on Vercel, but got some issues — as debugging can take time (less time available), and also not mentioned in assignment, I submitted before successful deployment.

---

### 🧑‍💻 Past Related Work

I'm passionate about building AI-powered systems and have extensive experience with agentic architectures, RAG systems, and AI tooling:

| Project | Tech Highlights | Description |
|---------|----------------|-------------|
| 🔌 **[Circuit Designer MCP](https://github.com/shivamsahu-tech/circuit-designer-mcp)** | MCP, Anthropic, ngspice | Built after Anthropic released MCP — provides tools like `get_datasheet_pdf()`, `get_research_papers()`, `run_netlist_code()`. Gives LLM an ngspice software interface for testing circuit designs. |
| 🧬 **[CodeRAG Agent](https://github.com/shivamsahu-tech/coderag-ai)** | Neo4j Graph DB, Tree-sitter, DFS | Graph-based code understanding agent. Creates dependency graphs for entire codebases, resolving function calls, class references, and imports using tree-sitter and DFS traversal. Inspired by Cursor/Windsurf and the cAST research paper. |
| 🎙️ **[MeetRAG AI](https://github.com/shivamsahu-tech/meeting-rag)** | WebSocket, Deepgram API, Redis, Cloudinary | Multimodal real-time meeting RAG. Uses real-time transcription via WebSocket + Deepgram API (dual channel for cost effectiveness), document ingestion with manual + OCR, Cloudinary for data storage, and Redis for caching. |
| 💬 **Slack Project Tracker** | Slack Webhooks, Memory Agent | Bot that joins Slack workspaces, reads project progress chats via webhooks, and maintains persistent memory so project managers can instantly get suggestions or check development progress by chatting with the agent. |

---

## 📄 License

This project was built as part of an assignment submission.

---

<p align="center">
  Built with 💜 by <a href="https://github.com/shivamsahu-tech">Shivam Sahu</a>
</p>
