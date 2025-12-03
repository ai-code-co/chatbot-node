import { extractTextFromFile } from "../services/fileProcessing.js";
import { saveDocument } from "../services/documentStore.js";
import { saveChatTurn } from "../services/chatHistory.js";

console.log("📁 uploadController.js loaded");

export async function handleUpload(req, res) {
  console.log("🚀 Entered uploadController.handleUpload");

  try {
    const files = req.files || [];
    console.log("📎 Files received:", files.length);

    if (!files.length)
      return res.status(400).json({ error: "No files uploaded" });

    const results = [];

    for (const file of files) {
      console.log("📄 Processing:", file.originalname);

      const text = await extractTextFromFile(file);
      console.log("📚 Extracted text preview:", text.substring(0, 150));

      const docId = await saveDocument({
        filename: file.originalname,
        mimetype: file.mimetype,
        text
      });

      console.log("💾 Saved document with ID:", docId);

      // Add to chat history
      await saveChatTurn(null, null, docId, "file", file.originalname);

      results.push({ filename: file.originalname, documentId: docId });
    }

    return res.json({ success: true, results });

  } catch (err) {
    console.log("❌ upload error:", err);
    return res.status(500).json({ error: "Upload failed" });
  }
}