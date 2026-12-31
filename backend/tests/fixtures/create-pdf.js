
import fs from "node:fs/promises";

const pdfObjects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length 58 >>\nstream\nBT\n/F1 18 Tf\n50 120 Td\n(SearchForge PDF test) Tj\nET\nendstream"
];

let pdf = "%PDF-1.4\n";
const offsets = [0];

for (let i = 0; i < pdfObjects.length; i++) {
    offsets.push(Buffer.byteLength(pdf, "binary"));
    pdf += `${i + 1} 0 obj\n${pdfObjects[i]}\nendobj\n`;
}

const xrefOffset = Buffer.byteLength(pdf, "binary");

pdf += `xref\n0 ${pdfObjects.length + 1}\n`;
pdf += "0000000000 65535 f \n";

for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
}

pdf += `trailer\n<< /Size ${pdfObjects.length + 1} /Root 1 0 R >>\n`;
pdf += `startxref\n${xrefOffset}\n%%EOF`;

await fs.writeFile(
    new URL("./valid.pdf", import.meta.url),
    pdf,
    "binary"
);

console.log("Valid PDF fixture generated.");
