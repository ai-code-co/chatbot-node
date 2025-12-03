import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { DocxLoader } from "@langchain/community/document_loaders/fs/docx";
import { PPTXLoader } from "@langchain/community/document_loaders/fs/pptx";
import { TextLoader } from "@langchain/classic/document_loaders/fs/text";
import { JSONLoader } from "@langchain/classic/document_loaders/fs/json";
import { CSVLoader } from "@langchain/community/document_loaders/fs/csv";

console.log("📁 fileProcessing.js loaded");

export async function extractTextFromFile(file) {
  console.log("🚀 extractTextFromFile called");

  const { mimetype, originalname, buffer } = file;
  console.log("📩 File:", originalname, mimetype);

  let loader = null;

  try {
    if (mimetype === "application/pdf") loader = new PDFLoader(new Blob([new Uint8Array(buffer)]));
    else if (mimetype.includes("word")) loader = new DocxLoader(new Blob([new Uint8Array(buffer)]));
    else if (mimetype.includes("presentation")) loader = new PPTXLoader(new Blob([new Uint8Array(buffer)]));
    else if (mimetype === "text/plain") loader = new TextLoader(new Blob([new Uint8Array(buffer)]));
    else if (mimetype === "application/json") loader = new JSONLoader(new Blob([new Uint8Array(buffer)]));
    else if (mimetype.includes("csv")) loader = new CSVLoader(new Blob([new Uint8Array(buffer)]), { columns: true });
    else return "[Unsupported file type]";

    const docs = await loader.load();
    const text = docs.map((d) => d.pageContent).join("\n\n");

    console.log("✂ Extracted text length:", text.length);
    return text;
  } catch (err) {
    console.log("❌ Error in extractTextFromFile:", err);
    return "";
  }
}