import { getDocumentProxy } from 'unpdf';
import { OCRPage } from '@/lib/ocr';

export const parsePdfLocally = async (fileBuffer: Buffer): Promise<OCRPage[]> => {
    try {
        // Convert Buffer to Uint8Array
        const data = new Uint8Array(fileBuffer);

        // Get PDF Document Proxy
        const pdf = await getDocumentProxy(data);
        const pages: OCRPage[] = [];

        for (let i = 1; i <= pdf.numPages; i++) {
            // Get the page proxy
            const page = await pdf.getPage(i);

            // Get text content using standard PDF.js API exposed by unpdf 
            const textContent = await page.getTextContent();

            // Extract text items with basic layout preservation (newlines)
            let lastY, text = '';
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            for (const item of textContent.items as any[]) {
                if (lastY == item.transform[5] || !lastY) {
                    text += item.str;
                } else {
                    text += '\n' + item.str;
                }
                lastY = item.transform[5];
            }

            const trimmedText = text.trim();
            if (trimmedText) {
                pages.push({
                    pageNumber: i,
                    pageText: trimmedText,
                });
            }
        }

        return pages;
    } catch (error) {
        console.error('unpdf Parsing Failed:', error);
        throw error;
    }
};

export const getPdfPageCount = async (fileBuffer: Buffer): Promise<number> => {
    try {
        const data = new Uint8Array(fileBuffer);
        const pdf = await getDocumentProxy(data);
        return pdf.numPages;
    } catch (error) {
        console.error('unpdf Page Count Failed:', error);
        throw error;
    }
}