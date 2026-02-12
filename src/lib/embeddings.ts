import { HfInference } from '@huggingface/inference';

const hf = new HfInference(process.env.HUGGINGFACE_API_KEY);

export const generateEmbeddings = async (text: string): Promise<number[]> => {
    try {
        const response = await hf.featureExtraction({
            model: 'sentence-transformers/all-MiniLM-L6-v2',
            inputs: text,
        });
        return response as number[];
    } catch (error) {
        console.error('Embedding Generation Failed:', error);
        throw error;
    }
};
