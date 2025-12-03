import { extractTextFromFile } from "../services/fileProcessing.js";
import { saveDocument } from "../services/documentStore.js";
import { saveChatTurn } from "../services/chatHistory.js";



export async function handleUpload(req, res) {


  try {
    const files = req.files || [];
    req.app.locals.recentFiles = req.app.locals.recentFiles || {};
    const recentFiles = req.app.locals.recentFiles;


    if (!files.length)
      return res.status(400).json({ error: "No files uploaded" });

    const results = [];

    for (const file of files) {


      const text = await extractTextFromFile(file);

      const docId = await saveDocument({
        filename: file.originalname,
        mimetype: file.mimetype,
        text
      });


      await saveChatTurn(null, null, docId, "file", file.originalname);

      recentFiles[req.ip] = {
        filename: file.originalname,
        mimetype: file.mimetype,
        base64: file.buffer.toString("base64")
      };

      results.push({ filename: file.originalname, documentId: docId });

    }

    return res.json({ success: true, results });

  } catch (err) {
    console.log("upload error:", err);
    return res.status(500).json({ error: "Upload failed" });
  }
}