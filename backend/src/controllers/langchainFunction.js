import dotenv from "dotenv";
dotenv.config();

import { ChatOpenAI } from "@langchain/openai";
import { HumanMessage, AIMessage } from "@langchain/core/messages";
import { saveChatTurn, getChatHistory, getLastFileUploadEntry } from "../services/chatHistory.js";
import db from "../memory/firestore.js";
import { getGmailTools } from "../tools/gmailTools.js";
import { parseAndValidateAnswer } from "../services/aiAppointmentParser.js";

import {
  startSession,
  getSession,
  getCurrentQuestion,
  handleAnswer,
  finalizeBooking,
  endSession
} from "../services/receptionistFlow.js";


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
    console.log("Intent detection error:", err);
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

const detectAppointmentIntent = (msg) => {
  if (!msg) return false;
  const lower = msg.toLowerCase();

  // Strict detection — ensures assistant never asks for "service type"
  return (
    lower.includes("appointment") ||
    lower.includes("appoint") ||       // catches "I want to appoint", "appointment"
    lower.includes("book") ||
    lower.includes("booking") ||
    lower.includes("schedule") ||
    lower.includes("scheduling") ||
    lower.includes("meeting") ||
    lower.includes("slot") ||
    lower.includes("time") ||
    lower.includes("visit") ||
    lower.includes("reserve") ||
    lower.includes("reservation")
  );
};

const model = new ChatOpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  modelName: "gpt-4o",
  temperature: 0.7
});

const langChain = async (req, res) => {
  try {
    let userMessage = req.body.message;

    console.log("🟦 User Message:", userMessage);
    console.log("🟩 detectAppointmentIntent:", detectAppointmentIntent(userMessage));
    console.log("🟨 Existing session:", !!getSession(req.ip));

    if (detectAppointmentIntent(userMessage) || getSession(req.ip)) {
      console.log("🟪 Entering appointment flow");
      const id = req.ip;

      let session = getSession(id);

      // Start a new appointment session
      if (!session) {
        session = startSession(id);
        const firstQObj = getCurrentQuestion(session);
        const firstQ = firstQObj.question || firstQObj.prompt || "May I have your full name?";
        await saveChatTurn(userMessage, firstQ, null, "appointment");
        return res.status(200).send(firstQ);
      }

      // Get current question from schema-driven flow
      const currentQ = getCurrentQuestion(session);
      const fieldId = currentQ?.id || currentQ?.key || "generic";
      const questionText = currentQ?.question || currentQ?.prompt || "";

      // 🤖 AI parses + validates + normalizes the answer
      try {
        const parsed = await parseAndValidateAnswer({
          fieldId,
          question: questionText,
          userMessage: userMessage
        });

        if (parsed.status === "unrelated") {
          const warnMsg =
            "Please complete your appointment booking first. I will answer your questions right after.";
          await saveChatTurn(userMessage, warnMsg, null, "appointment-guard");
          return res.status(200).send(warnMsg);
        }

        if (parsed.status === "invalid") {
          const retryMsg = parsed.message || "❌ Invalid input. Please try again.";
          await saveChatTurn(userMessage, retryMsg, null, "appointment-validation");
          return res.status(200).send(retryMsg);
        }

        // ✅ VALID INPUT → replace userMessage with normalized value if provided
        if (parsed.status === "valid" && parsed.normalized) {
          userMessage = parsed.normalized;
        }
      } catch (err) {
        console.log("⚠️ AI appointment validation failed, allowing raw input:", err);
      }

      console.log("🟧 handleAnswer called for session:", id);
      const result = handleAnswer(id, userMessage);
      console.log("🟧 handleAnswer result:", result);

      if (result.error === "no_session") {
        const s = startSession(id);
        const qObj = getCurrentQuestion(s);
        const q = qObj.question || qObj.prompt || "May I have your full name?";
        await saveChatTurn(userMessage, q, null, "appointment");
        return res.status(200).send(q);
      }

      if (result.retry) {
        await saveChatTurn(userMessage, result.message, null, "appointment");
        return res.status(200).send(result.message);
      }

      if (!result.finished) {
        const nextPrompt = result.nextPrompt;
        await saveChatTurn(userMessage, nextPrompt, null, "appointment");
        return res.status(200).send(nextPrompt);
      }

      console.log("🟦 Finalizing booking with answers:", session.answers);
      const booking = await finalizeBooking(session);
      endSession(id);

      let reply;
      if (booking.success) {
        const when = result.answers?.datetime || session.answers?.datetime || "the selected time";
        reply = `Your appointment is booked successfully for ${when}. A confirmation email has been sent.`;
      } else {
        reply = `Sorry, that time slot is not available. Please choose another time.`;
      }

      await saveChatTurn(userMessage, reply, null, "appointment");
      return res.status(200).send(reply);
    }

    console.log("🟥 Not in appointment flow — falling back to normal LLM response.");

    const recentFiles = req.app.locals.recentFiles || {};
    const recent = recentFiles[req.ip];

    if (recent && userMessage.toLowerCase().includes("send") && userMessage.toLowerCase().includes("file")) {
      const tools = getGmailTools();
      const attachTool = tools.find(t => t.name === "gmail_send_attachment");

      const toMatch = userMessage.match(/to\s+([\w.-]+@[\w.-]+\.\w+)/i);
      if (!toMatch) {
        return res.status(200).send("I could not detect who to send the file to.");
      }

      const subjectMatch = userMessage.match(/subject\s+"([^"]+)"/i);
      const bodyMatch = userMessage.match(/body\s+"([^"]+)"/i);

      let subject = subjectMatch ? subjectMatch[1] : "";
      let body = bodyMatch ? bodyMatch[1] : "";

      // If subject/body missing → generate AI-based summaries from file content
      if (!subject || !body) {
        try {
          const summaryPrompt = [
            new HumanMessage(
              `You are an assistant. Summarize the following document.

              Document filename: ${recent.filename}

              Document text:
              ${recent.text}

              Requirements:
              1. Produce a one-line concise subject summarizing the document.
              2. Produce a 3–4 line body summary.

              Return output ONLY in this JSON format:
              {
                "subject": "...",
                "body": "..."
              }`
            )
          ];

          const aiResponse = await model.invoke(summaryPrompt);

          // Clean JSON (remove code fences, extra text)
          let clean = aiResponse.content
            .replace(/```json/gi, "")
            .replace(/```/g, "")
            .trim();

          const parsed = JSON.parse(clean);

          if (!subject) subject = parsed.subject || `Summary of ${recent.filename}`;
          if (!body) body = parsed.body || `Attached summary for file: ${recent.filename}.`;

        } catch (err) {
          console.log("❌ Summarization failed, using fallback:", err);
          if (!subject) subject = `Summary of ${recent.filename}`;
          if (!body) body = `Here is the attached file: ${recent.filename}`;
        }
      }

      const emailObj = {
        to: toMatch[1],
        subject,
        body,
        filename: recent.filename,
        base64: recent.base64
      };

      const result = await attachTool._call(JSON.stringify(emailObj));
      await saveChatTurn(userMessage, result, null, "gmail-attachment");
      return res.status(200).send(result);
    }

    const previousHistory = await getChatHistory();

    const uploadedDocsSnapshot = await db.collection("uploaded_docs").get();
    const uploadedDocs = uploadedDocsSnapshot.docs.map((d) => ({ id: d.id, ...d.data() }));

    const historyMessages = [];
    previousHistory.forEach((h) => {
      if (h.user) historyMessages.push(new HumanMessage(h.user));
      if (h.bot) historyMessages.push(new AIMessage(h.bot));
    });

    let promptMessages = [...historyMessages];


    const simpleDocKeywords = ["file", "document", "pdf", "doc", "uploaded"];
    const simpleDocIntent = simpleDocKeywords.some(k =>
      userMessage.toLowerCase().includes(k)
    );
    const isDocumentQuery = simpleDocIntent || await detectDocIntent(userMessage);
    const isGmailQuery = detectGmailIntent(userMessage);
    const isConfirm = userMessage.trim().toLowerCase() === "confirm";


    if (isGmailQuery || isConfirm) {
      try {
        const tools = getGmailTools();

        global.pendingEmails = global.pendingEmails || new Map();
        global.conversationMemory = global.conversationMemory || new Map();
        const id = "global-session";

        const lowerMsg = userMessage.toLowerCase();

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
        console.log("Gmail handler error:", err);
        return res.status(500).json({ error: "Gmail operation failed" });
      }
    }

    let selectedDoc = null;


    if (isDocumentQuery) {
      try {
        selectedDoc = await getLastFileUploadEntry();
      } catch (err) {
        console.log("getLastFileUploadEntry error:", err);
      }

      if (!selectedDoc && uploadedDocs.length > 0) {
        selectedDoc = uploadedDocs[uploadedDocs.length - 1];
      }
    }

    if (selectedDoc) {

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


    const response = await model.invoke(promptMessages);
    const finalText = response?.content || "No response generated.";

    await saveChatTurn(userMessage, finalText, selectedDoc?.id || null, "text");

    return res.status(200).send(finalText);

  } catch (err) {
    console.log("langChain error:", err);
    return res.status(500).json({ error: "Internal server error" });
  }
};

export default langChain;