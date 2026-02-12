import { HfInference } from '@huggingface/inference';

const hf = new HfInference(process.env.HUGGINGFACE_API_KEY);

const MODEL_NAME = 'mistralai/Mistral-7B-Instruct-v0.2';

export interface ChatMessage {
    role: 'user' | 'assistant' | 'system';
    content: string;
}

/**
 * Generates a complete (non-streaming) LLM response using context from retrieved documents.
 */
export const generateLLMResponse = async (
    userQuery: string,
    context: string
): Promise<string> => {
    const systemPrompt = `You are a helpful AI assistant. Use the following context to answer the user's question accurately and concisely.
If the answer is not in the context, say "I don't have enough information in the provided documents to answer this question."

Context:
${context}`;

    try {
        const response = await hf.chatCompletion({
            model: MODEL_NAME,
            messages: [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userQuery },
            ],
            max_tokens: 1024,
            temperature: 0.7,
        });

        return response.choices[0]?.message?.content || 'No response generated.';
    } catch (error) {
        console.error('LLM Generation Failed:', error);
        throw error;
    }
};
