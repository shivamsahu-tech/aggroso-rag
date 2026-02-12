import { Pinecone } from '@pinecone-database/pinecone';

if (!process.env.PINECONE_API_KEY) {
    throw new Error('PINECONE_API_KEY is not defined');
}

const pinecone = new Pinecone({
    apiKey: process.env.PINECONE_API_KEY,
});

export const getPineconeIndex = async (indexName: string) => {
    const existingIndexes = await pinecone.listIndexes();
    const indexExists = existingIndexes.indexes?.some(index => index.name === indexName);

    if (!indexExists) {
        await pinecone.createIndex({
            name: indexName,
            dimension: 384, // Matching all-MiniLM-L6-v2 dimension
            metric: 'cosine',
            spec: {
                serverless: {
                    cloud: 'aws',
                    region: 'us-east-1'
                }
            }
        });
    }

    return pinecone.index(indexName);
};

export interface ScoredChunk {
    id: string;
    score: number;
    metadata: {
        text: string;
        pdfUrl: string;
        pageNumber: number;
        docs: string;
        projectId: string;
    };
}

export const queryPineconeVectorStore = async (
    indexName: string,
    vector: number[],
    topK: number = 5
): Promise<ScoredChunk[]> => {
    const index = pinecone.index(indexName);

    const queryResponse = await index.query({
        vector,
        topK,
        includeMetadata: true,
    });

    return queryResponse.matches.map(match => ({
        id: match.id,
        score: match.score || 0,
        metadata: match.metadata as any,
    }));
};
