import { getDocumentProxy } from "unpdf";

export function looksLikePdf(bytes: Uint8Array): boolean {
    return bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
}

const LINE_TOLERANCE = 2;
const WORD_GAP = 1;

export async function extractPdfText(bytes: Uint8Array): Promise<string> {
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    const pages: string[] = [];

    for (let number = 1; number <= pdf.numPages; number++) {
        const page = await pdf.getPage(number);
        const content = await page.getTextContent();
        const lines: string[] = [];
        let current = "";
        let lastY: number | undefined;
        let lastEnd = 0;

        for (const item of content.items) {
            if (!("str" in item)) continue;
            const x = Number(item.transform[4]);
            const y = Number(item.transform[5]);
            if (lastY !== undefined && Math.abs(y - lastY) > LINE_TOLERANCE) {
                lines.push(current);
                current = "";
            } else if (current.length > 0 && x - lastEnd > WORD_GAP && !current.endsWith(" ") && !item.str.startsWith(" ")) {
                current += " ";
            }
            current += item.str;
            lastY = y;
            lastEnd = x + Number(item.width);
            if (item.hasEOL) {
                lines.push(current);
                current = "";
                lastY = undefined;
            }
        }
        if (current.length > 0) lines.push(current);

        pages.push(
            lines
                .map((line) => line.replace(/[ \t]+/g, " ").trim())
                .filter((line) => line.length > 0)
                .join("\n"),
        );
    }

    return pages.join("\n\n");
}
