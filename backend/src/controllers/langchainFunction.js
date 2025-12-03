import dotenv from "dotenv";
dotenv.config();

import { ChatOpenAI } from "@langchain/openai";
import { HumanMessage, AIMessage } from "@langchain/core/messages";
import { saveChatTurn, getChatHistory, getLastFileUploadEntry } from "../services/chatHistory.js";
import db from "../memory/firestore.js";

console.log("📁 langchainFunction.js loaded");

// Detect document-related queries
const detectDocIntent = async (msg) => {
  if (!msg) return false;

  const intentModel = new ChatOpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    modelName: "gpt-4o",
    temperature: 0
  });

  const prompt = [
    new HumanMessage(
      `Is this message asking about the uploaded document? 
       Reply ONLY "yes" or "no".
       Message: "${msg}"`
    )
  ];

  try {
    const result = await intentModel.invoke(prompt);
    const answer = result?.content?.trim().toLowerCase();
    return answer === "yes";
  } catch (err) {
    console.log("❗ Intent detection error:", err);
    return false;
  }
};

const model = new ChatOpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  modelName: "gpt-4o",
  temperature: 0.7
});

const langChain = async (req, res) => {
  try {
    const userMessage = req.body.message;
    console.log("📩 Incoming user message:", userMessage);

    if (!userMessage)
      return res.status(400).json({ error: "message field is required" });

    // Load history
    const previousHistory = await getChatHistory();
    console.log("📜 Chat history length:", previousHistory.length);

    // Load all uploaded docs
    const uploadedDocsSnapshot = await db.collection("uploaded_docs").get();
    const uploadedDocs = uploadedDocsSnapshot.docs.map((d) => ({ id: d.id, ...d.data() }));

    console.log("📄 Total uploaded documents:", uploadedDocs.length);

    // Convert history into LLM messages
    const historyMessages = [];
    previousHistory.forEach((h) => {
      if (h.user) historyMessages.push(new HumanMessage(h.user));
      if (h.bot) historyMessages.push(new AIMessage(h.bot));
    });

    let promptMessages = [...historyMessages];

    // Check intent
    const isDocumentQuery = await detectDocIntent(userMessage);
    console.log("🧠 Detected document intent:", isDocumentQuery);

    let selectedDoc = null;

    // If LLM says message refers to document → use last uploaded file
    if (isDocumentQuery) {
      try {
        selectedDoc = await getLastFileUploadEntry();
      } catch (err) {
        console.log("❌ getLastFileUploadEntry error:", err);
      }

      if (!selectedDoc && uploadedDocs.length > 0) {
        selectedDoc = uploadedDocs[uploadedDocs.length - 1];
        console.log("🔎 Fallback to latest uploaded doc:", selectedDoc.filename);
      }
    }

    if (selectedDoc) {
      console.log("📄 Using document:", selectedDoc.filename);

      promptMessages.push(
        new HumanMessage(
          `The user uploaded a document named: ${selectedDoc.filename}.
           Content of the document is below:

           ${selectedDoc.text}

           User question: ${userMessage}

           Answer ONLY using the contents of the uploaded document.`
        )
      );
    } else {
      promptMessages.push(new HumanMessage(userMessage));
    }

    console.log("🚀 Sending prompt messages to model (message count):", promptMessages.length);

    const response = await model.invoke(promptMessages);
    const finalText = response?.content || "No response generated.";

    // Save
    await saveChatTurn(userMessage, finalText, selectedDoc?.id || null, "text");

    console.log("🤖 Final AI response:", finalText);
    return res.status(200).send(finalText);

  } catch (err) {
    console.log("❌ langChain error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

export default langChain;