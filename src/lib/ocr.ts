interface OCRResponse {
    ParsedResults: Array<{
        ParsedText: string;
        ErrorMessage: string;
        ErrorDetails: string;
    }>;
    OCRExitCode: number;
    IsErroredOnProcessing: boolean;
    ErrorMessage: string[];
}

export interface OCRPage {
    pageText: string;
    pageNumber: number;
}

export const extractTextFromUrl = async (url: string, apiKey: string): Promise<OCRPage[]> => {
    try {
        const formData = new FormData();
        formData.append('url', url);
        formData.append('apikey', apiKey);
        formData.append('language', 'eng');
        formData.append('isOverlayRequired', 'false');

        const response = await fetch('https://api.ocr.space/parse/image', {
            method: 'POST',
            body: formData,
        });

        const data: OCRResponse = await response.json();

        if (data.IsErroredOnProcessing) {
            throw new Error(`OCR Error: ${data.ErrorMessage?.join(', ') || 'Unknown error'}`);
        }

        if (!data.ParsedResults || data.ParsedResults.length === 0) {
            return [];
        }

        return data.ParsedResults.map((result, index) => ({
            pageText: result.ParsedText,
            pageNumber: index + 1,
        }));
    } catch (error) {
        console.error('OCR Extraction Failed:', error);
        throw error;
    }
};
