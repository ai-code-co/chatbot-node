import dotenv from "dotenv";
dotenv.config();

import { ChatOpenAI } from "@langchain/openai";
import { HumanMessage, AIMessage } from "@langchain/core/messages";
import { saveChatTurn, getChatHistory, getLastFileUploadEntry } from "../services/chatHistory.js";
import db from "../memory/firestore.js";
import { getGmailTools } from "../tools/gmailTools.js";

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

const detectGmailIntent = (msg) => {
  if (!msg) return false;
  const lower = msg.toLowerCase();
  return (
    lower.includes("read email") ||
    lower.includes("search email") ||
    lower.includes("gmail") ||
    lower.includes("check inbox")
  );
};

const extractSendEmailParams = (text) => {
  const toMatch = text.match(/to\s+([\w.-]+@[\w.-]+\.\w+)/i);
  const subjectMatch = text.match(/subject\s+"([^"]+)"/i);
  const bodyMatch = text.match(/body\s+"([^"]+)"/i);

  return {
    to: toMatch?.[1] || "",
    subject: subjectMatch?.[1] || "",
    body: bodyMatch?.[1] || ""
  };
};

const model = new ChatOpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  modelName: "gpt-4o",
  temperature: 0.7
});

const langChain = async (req, res) => {
  try {
    const userMessage = req.body.message;

    /** --- SEND ATTACHMENT IN SAME PROMPT --- */
    const recentFiles = req.app.locals.recentFiles || {};
    const recent = recentFiles[req.ip];

    if (recent && userMessage.toLowerCase().includes("send") && userMessage.toLowerCase().includes("file")) {
      const tools = getGmailTools();
      const attachTool = tools.find(t => t.name === "gmail_send_attachment");

      const toMatch = userMessage.match(/to\s+([\w.-]+@[\w.-]+\.\w+)/i);
      if (!toMatch) {
        return res.status(200).send("I could not detect who to send the file to.");
      }

      const emailObj = {
        to: toMatch[1],
        subject: "Attached file",
        body: "Here is the file you uploaded.",
        filename: recent.filename,
        base64: recent.base64
      };

      const result = await attachTool._call(JSON.stringify(emailObj));
      await saveChatTurn(userMessage, result, null, "gmail-attachment");
      return res.status(200).send(result);
    }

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
    const simpleDocKeywords = ["file", "document", "pdf", "doc", "uploaded"];
    const simpleDocIntent = simpleDocKeywords.some(k =>
      userMessage.toLowerCase().includes(k)
    );
    const isDocumentQuery = simpleDocIntent || await detectDocIntent(userMessage);
    const isGmailQuery = detectGmailIntent(userMessage);
    const isConfirm = userMessage.trim().toLowerCase() === "confirm";
    console.log("🧠 Detected document intent:", isDocumentQuery);
    console.log("📧 Gmail intent:", isGmailQuery);

    if (isGmailQuery || isConfirm) {
      try {
        const tools = getGmailTools();
        console.log("📧 Gmail handler engaged");

        // Confirmation Logic
        global.pendingEmails = global.pendingEmails || new Map();
        global.conversationMemory = global.conversationMemory || new Map();
        const id = "global-session";

        const lowerMsg = userMessage.toLowerCase();

        // Handle confirmation
        if (lowerMsg.trim() === "confirm") {
          if (!global.pendingEmails.has(id)) {
            const msg = "There is no email waiting for confirmation.";
            await saveChatTurn(userMessage, msg, null, "gmail");
            return res.status(200).send(msg);
          }

          const emailObj = global.pendingEmails.get(id);

          if (emailObj.mode === "draft") {
            const draftTool = tools.find(t => t.name === "gmail_create_draft");
            const result = await draftTool._call(JSON.stringify(emailObj));
            global.pendingEmails.delete(id);
            await saveChatTurn(userMessage, "Draft saved successfully.", null, "gmail");
            return res.status(200).send("Draft saved successfully.");
          }

          if (emailObj.mode === "send") {
            const sendTool = tools.find(t => t.name === "gmail_send_message");
            const result = await sendTool._call(JSON.stringify(emailObj));
            global.pendingEmails.delete(id);
            await saveChatTurn(userMessage, "Email sent successfully.", null, "gmail");
            return res.status(200).send("Email sent successfully.");
          }
        }

        // Powerful parsing
        const extractEmailDetails = (text) => {
          const toMatch = text.match(/to\s+([\w.-]+@[\w.-]+\.\w+)/i);
          const subjectMatch = text.match(/subject\s+"([^"]+)"/i);
          const bodyMatch = text.match(/body\s+"([^"]+)"/i);

          return {
            to: toMatch?.[1] || "",
            subject: subjectMatch?.[1] || "",
            body: bodyMatch?.[1] || ""
          };
        };

        // SEARCH inbox
        if (
          lowerMsg.includes("search") ||
          lowerMsg.includes("find") ||
          lowerMsg.includes("look for") ||
          lowerMsg.includes("check inbox")
        ) {
          let gmailQuery = userMessage;

          const fromMatch = userMessage.match(/search\s+emails?\s+from\s+([^\s]+)/i);
          if (fromMatch) gmailQuery = `from:${fromMatch[1]}`;

          const subjectMatch = userMessage.match(/search\s+subject\s+(.+)/i);
          if (subjectMatch) gmailQuery = `subject:${subjectMatch[1].trim()}`;

          const searchTool = tools.find(t => t.name === "gmail_search");
          const result = await searchTool._call(gmailQuery);
          await saveChatTurn(userMessage, result, null, "gmail-search");
          return res.status(200).send(result);
        }

        // READ EMAIL (full)
        if (
          lowerMsg.includes("read email") ||
          lowerMsg.includes("open email") ||
          lowerMsg.includes("latest email")
        ) {
          const searchTool = tools.find(t => t.name === "gmail_search");
          const getTool = tools.find(t => t.name === "gmail_get_message");

          const listResult = await searchTool._call("in:inbox");

          const lines = listResult.split("\n");
          const ids = lines.slice(0, 10).map(line => {
            const match = line.match(/\(([A-Za-z0-9_-]+)\)$/);
            return match ? match[1] : null;
          }).filter(Boolean);

          let finalOutput = "";
          for (const id of ids) {
            const fullMail = await getTool._call(id);
            const parsed = JSON.parse(fullMail);
            finalOutput +=
              `📧 Subject: ${parsed.subject}\n` +
              `👤 From: ${parsed.from}\n` +
              `📅 Date: ${parsed.date}\n\n`;
          }

          await saveChatTurn(userMessage, finalOutput, null, "gmail-read");
          return res.status(200).send(finalOutput);
        }

        // SEND or DRAFT email (prepare + confirm)
        const emailObj = extractEmailDetails(userMessage);

        if (!emailObj.to || !emailObj.body) {
          const msg = "I detected an email task, but couldn't understand the recipient or content.";
          await saveChatTurn(userMessage, msg, null, "gmail");
          return res.status(200).send(msg);
        }

        emailObj.mode = lowerMsg.includes("send") ? "send" : "draft";

        global.pendingEmails.set(id, emailObj);

        const confirmationMsg =
          emailObj.mode === "draft"
            ? `I prepared this draft:\n\nTo: ${emailObj.to}\nSubject: ${emailObj.subject || "(none)"}\nBody: ${emailObj.body}\n\nType "confirm" to save the draft.`
            : `I prepared this email:\n\nTo: ${emailObj.to}\nSubject: ${emailObj.subject || "(none)"}\nBody: ${emailObj.body}\n\nType "confirm" to send the email.`;

        await saveChatTurn(userMessage, confirmationMsg, null, "gmail");
        return res.status(200).send(confirmationMsg);

      } catch (err) {
        console.log("❌ Gmail handler error:", err);
        return res.status(500).json({ error: "Gmail operation failed" });
      }
    }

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