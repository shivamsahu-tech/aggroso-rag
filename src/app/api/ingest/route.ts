import { NextRequest, NextResponse } from 'next/server';
import { uploadToCloudinary } from '@/lib/cloudinary';
import { extractTextFromUrl, OCRPage } from '@/lib/ocr';
import { parsePdfLocally, getPdfPageCount } from '@/lib/pdf-parser';
import { chunkText } from '@/lib/chunking';
import { generateEmbeddings } from '@/lib/embeddings';
import { getPineconeIndex } from '@/lib/pinecone';
import { v4 as uuidv4 } from 'uuid';

export async function POST(req: NextRequest) {
    try {
        const formData = await req.formData();
        const projectId = formData.get('projectId') as string;
        const file = formData.get('file') as File;

        if (!projectId || !file) {
            return NextResponse.json({ error: 'Missing projectId or file' }, { status: 400 });
        }

        // 1. Upload to Cloudinary
        const arrayBuffer = await file.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        const uploadResult = await uploadToCloudinary(buffer, file.name);
        const fileUrl = uploadResult.secure_url;

        // 2. Detect file type and extract text
        const isTxt = file.name.toLowerCase().endsWith('.txt');
        let pages: OCRPage[] = [];

        if (isTxt) {
            // For .txt files, read content directly — no OCR/parsing needed
            const textContent = buffer.toString('utf-8');
            console.log(`TXT file detected. Reading content directly.`);
            pages = [{ pageText: textContent, pageNumber: 1 }];
        } else {
            // PDF text extraction strategy
            const pageCount = await getPdfPageCount(buffer);

            if (pageCount < 3) {
                console.log(`PDF has ${pageCount} pages (< 3). Using OCR.space.`);
                pages = await extractTextFromUrl(fileUrl, process.env.OCR_SPACE_API_KEY || '');
            } else {
                console.log(`PDF has ${pageCount} pages (>= 3). Using local PDF parser.`);
                pages = await parsePdfLocally(buffer);
            }
        }

        // 3. Chunking & Embedding & Indexing
        const indexName = projectId.toLowerCase().replace(/[^a-z0-9-]/g, '-');
        const index = await getPineconeIndex(indexName);

        const vectors = [];

        for (const page of pages) {
            const chunks = chunkText(page.pageText, page.pageNumber);

            for (const chunk of chunks) {
                const embedding = await generateEmbeddings(chunk.text);

                vectors.push({
                    id: uuidv4(),
                    values: embedding,
                    metadata: {
                        text: chunk.text,
                        pdfUrl: fileUrl,
                        pageNumber: chunk.pageNumber,
                        docs: file.name,
                        projectId: projectId,
                    },
                });
            }
        }

        // Batch upsert to Pinecone (batch size of 100 recommended)
        const batchSize = 100;
        for (let i = 0; i < vectors.length; i += batchSize) {
            const batch = vectors.slice(i, i + batchSize);
            await index.upsert({ records: batch });
        }

        return NextResponse.json({
            success: true,
            pdfUrl: fileUrl,
            docs: file.name,
            chunksProcessed: vectors.length
        });

    } catch (error) {
        console.error('Ingestion Error:', error);
        return NextResponse.json({ error: 'Ingestion failed', details: (error as Error).message }, { status: 500 });
    }
}
