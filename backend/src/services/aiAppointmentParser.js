import dotenv from "dotenv";
dotenv.config();

import { ChatOpenAI } from "@langchain/openai";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// ----------------------------
// LOAD JSON SCHEMA
// ----------------------------

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const schemaPath = path.join(__dirname, "../config/appointment_schema.json");
const FORM_SCHEMA = JSON.parse(fs.readFileSync(schemaPath, "utf-8"));

// ----------------------------
// AI MODEL (STRICT, CHEAP)
// ----------------------------

const aiValidator = new ChatOpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  modelName: "gpt-4o-mini",
  temperature: 0
});

// ----------------------------
// CORE PARSER
// ----------------------------

export async function parseAndValidateAnswer({
  question,
  fieldId,
  userMessage
}) {
  const fieldSchema = FORM_SCHEMA.find(
    q => q.id === fieldId || q.key === fieldId
  );

  const schemaText = JSON.stringify(fieldSchema || {}, null, 2);

  const prompt = `
You are a STRICT but EXTRACTION-FIRST appointment form parser.

CURRENT QUESTION:
"${question}"

FIELD ID:
"${fieldId}"

FIELD SCHEMA (JSON):
${schemaText}

USER MESSAGE:
"${userMessage}"

Your tasks:
1. Decide if the message is:
   - "valid"      → correct answer to this question
   - "invalid"    → wrong format but user clearly tried to answer
   - "unrelated"  → general question, chat, weather, time, AQI, jokes, etc.

2. If valid:
   - Extract the correct value even if the user speaks naturally.
   - Examples:
     - "my name is love chauhan" → "Love Chauhan"
     - "john doe" → "John Doe"
     - "you can reach me at 9898989898" → "9898989898"
   - Normalize it into a clean value.

3. NAME-SPECIFIC RULES (IMPORTANT):
   - Accept lowercase, uppercase, or mixed case names.
   - Accept sentences containing the name.
   - Convert output to Title Case.
   - Reject ONLY if:
     - Digits are present
     - Less than 2 alphabetic characters

4. If invalid:
   - Return a SHORT correction message for the SAME question.

5. If unrelated:
   - DO NOT use validation language.
   - This means the user is trying to chat instead of answering.

Return ONLY raw JSON in exactly this format:

{
  "status": "valid" | "invalid" | "unrelated",
  "message": "short user-facing message",
  "normalized": "clean extracted value or empty string"
}

No backticks.
No markdown.
No explanation.
`;

  try {
    const result = await aiValidator.invoke([{
      role: "user",
      content: prompt
    }]);

    let clean = result.content
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const parsed = JSON.parse(clean);

    return {
      status: parsed.status,
      message: parsed.message || "",
      normalized: parsed.normalized || ""
    };

  } catch (err) {
    console.error("AI Appointment Parser Error:", err);

    // ✅ FAIL-SAFE: Never block booking if AI breaks
    return {
      status: "valid",
      message: "",
      normalized: userMessage
    };
  }
}