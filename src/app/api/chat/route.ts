import { NextRequest, NextResponse } from 'next/server';
import { generateEmbeddings } from '@/lib/embeddings';
import { queryPineconeVectorStore } from '@/lib/pinecone';
import { generateLLMResponse } from '@/lib/llm';

export async function POST(req: NextRequest) {
    try {
        let query: string;
        let projectId: string;

        try {
            const body = await req.json();
            query = body.query;
            projectId = body.projectId;
        } catch {
            return NextResponse.json(
                { error: 'Invalid JSON body. Send: { "query": "your question", "projectId": "your-project-id" }' },
                { status: 400 }
            );
        }

        if (!query || !projectId) {
            return NextResponse.json(
                { error: 'Missing query or projectId' },
                { status: 400 }
            );
        }

        // 1. Embed the user query
        const queryEmbedding = await generateEmbeddings(query);

        // 2. Retrieve top 10 results from Pinecone
        const indexName = projectId.toLowerCase().replace(/[^a-z0-9-]/g, '-');
        const topResults = await queryPineconeVectorStore(indexName, queryEmbedding, 10);

        if (topResults.length === 0) {
            return NextResponse.json({
                answer: 'No relevant documents found for your query.',
                sources: [],
            });
        }

        // 3. Build context from retrieved chunks
        const context = topResults
            .map(
                (r, i) =>
                    `[${i + 1}] (Source: ${r.metadata.docs}, Page ${r.metadata.pageNumber})\n${r.metadata.text}`
            )
            .join('\n\n');

        // 4. Generate AI response
        const answer = await generateLLMResponse(query, context);

        // 5. Build top 5 unique source pages for frontend display
        //    De-duplicate by (docsUrl + pageNo) so we don't show the same page twice
        const seen = new Set<string>();
        const sources: { docsUrl: string; pageNo: number; docsName: string }[] = [];

        for (const result of topResults) {
            const key = `${result.metadata.pdfUrl}_${result.metadata.pageNumber}`;
            if (!seen.has(key)) {
                seen.add(key);
                sources.push({
                    docsUrl: result.metadata.pdfUrl,
                    pageNo: result.metadata.pageNumber,
                    docsName: result.metadata.docs,
                });
            }
            if (sources.length >= 5) break;
        }

        return NextResponse.json({
            answer,
            sources,
        });
    } catch (error) {
        console.error('Chat API Error:', error);
        return NextResponse.json(
            { error: 'Chat processing failed', details: (error as Error).message },
            { status: 500 }
        );
    }
}
