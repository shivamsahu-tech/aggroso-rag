interface Chunk {
    text: string;
    pageNumber: number;
}

export const chunkText = (text: string, pageNumber: number, chunkSize: number = 1000, overlap: number = 200): Chunk[] => {
    const chunks: Chunk[] = [];
    let start = 0;

    while (start < text.length) {
        const end = Math.min(start + chunkSize, text.length);
        let chunkText = text.slice(start, end);

        // Ensure we don't cut words in half if possible (simple heuristic)
        const lastSpace = chunkText.lastIndexOf(' ');
        if (lastSpace > 0 && end < text.length) {
            chunkText = chunkText.slice(0, lastSpace);
            start += chunkText.length - overlap;
        } else {
            start += chunkSize - overlap;
        }

        chunks.push({
            text: chunkText.trim(),
            pageNumber,
        });
    }

    return chunks;
};
