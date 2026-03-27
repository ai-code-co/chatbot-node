import { checkSlotAvailability, bookAppointment } from "../services/calendarService.js";
import { sendEmail } from "../tools/gmailTools.js";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const schemaPath = path.join(__dirname, "../config/appointment_schema.json");
export const QUESTIONNAIRE = JSON.parse(fs.readFileSync(schemaPath, "utf-8"));

// ----------------------------
// IN-MEMORY SESSION STORAGE
// Replace with DB if needed
// ----------------------------

const sessions = new Map();

export function startSession(sessionId) {
  const s = {
    sessionId,
    stepIndex: 0,
    answers: {},
    answersList: [],
    completed: false,
    createdAt: Date.now(),
  };

  sessions.set(sessionId, s);
  return s;
}

export function getSession(sessionId) {
  return sessions.get(sessionId);
}

export function endSession(sessionId) {
  sessions.delete(sessionId);
}

export function getCurrentQuestion(session) {
  return QUESTIONNAIRE[session.stepIndex];
}

// ✅ Normalize datetime display to: "13 December 10 AM"
function formatDisplayDate(input) {
  const d = new Date(input);
  if (isNaN(d)) return input; // fallback: keep original if parsing fails

  const day = String(d.getDate()).padStart(2, "0");
  const month = d.toLocaleString("en-US", { month: "long" });
  let hours = d.getHours();
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const ampm = hours >= 12 ? "PM" : "AM";
  hours = hours % 12 || 12;
  return `${day} ${month} ${hours}:${minutes} ${ampm}`;
}

// ----------------------------
// HANDLE ANSWER
// ----------------------------

export function handleAnswer(sessionId, text) {
  const session = getSession(sessionId);
  if (!session) return { error: "no_session" };

  const q = QUESTIONNAIRE[session.stepIndex];
  const val = text?.trim();

  const fieldId = q.id || q.key;

  // ✅ AI has already validated & normalized this
  const storedValue = fieldId === "datetime" ? formatDisplayDate(val) : val;
  session.answers[fieldId] = storedValue;
  session.answersList.push({ id: fieldId, value: storedValue });

  session.stepIndex += 1;

  if (session.stepIndex >= QUESTIONNAIRE.length) {
    session.completed = true;
    return {
      ok: true,
      finished: true,
      answers: session.answers,
      answersList: session.answersList,
    };
  }

  const nextQ = QUESTIONNAIRE[session.stepIndex];

  return {
    ok: true,
    nextPrompt: nextQ.question || nextQ.prompt,
    answers: session.answers,
    answersList: session.answersList,
  };
}

// ----------------------------
// FINAL BOOKING ACTION
// ----------------------------

export async function finalizeBooking(session) {
  const ans = session.answers;
  console.log("🚀 [FINALIZE] Starting booking with answers:", ans);

  console.log("🕓 [FINALIZE] Raw datetime input:", ans.datetime);

  function parseNaturalDate(input) {
  const now = new Date();
  let text = String(input).toLowerCase().trim();

  // Extract time (default 9:00 AM if missing)
  const timeMatch = text.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)/);
  let hours = 9;
  let minutes = 0;

  if (timeMatch) {
    let h = parseInt(timeMatch[1], 10);
    const m = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    const ampm = timeMatch[3];

    if (ampm === "pm" && h !== 12) h += 12;
    if (ampm === "am" && h === 12) h = 0;

    hours = h;
    minutes = m;
  }


  if (text.includes("tomorrow")) {
    const base = new Date(now);
    base.setDate(base.getDate() + 1);
    base.setHours(hours, minutes, 0, 0);
    return base;
  }

  if (text.includes("today")) {
    const base = new Date(now);
    base.setHours(hours, minutes, 0, 0);
    return base;
  }

  if (!/\b\d{4}\b/.test(text)) {
    text = text + " " + now.getFullYear();
  }

  text = text.replace(/(\d{1,2})\s*(am|pm)/, "$1:00 $2");
  text = text.replace(/\s+/g, " ");

  const dt = new Date(text);
  if (isNaN(dt)) return null;
  return dt;
}

  const parsedDate = parseNaturalDate(ans.datetime);

  if (!parsedDate) {
    console.error("❌ [FINALIZE] Invalid datetime after normalization:", ans.datetime);
    return {
      success: false,
      reason: "invalid_datetime",
      message: "Invalid date/time format. Please try again (example: 13 December 10 AM)."
    };
  }

  console.log("✅ [FINALIZE] Parsed datetime ISO:", parsedDate.toISOString());

  const datetime = parsedDate.toISOString();
  const durationMinutes = 60; // FIXED 1-HOUR APPOINTMENT

  // Slot check
  const slot = await checkSlotAvailability(datetime, durationMinutes);
  console.log("📆 [FINALIZE] Slot availability result:", slot);

  if (!slot.available) {
    return {
      success: false,
      reason: "slot_unavailable",
      conflictingEvents: slot.conflictingEvents || [],
    };
  }

  // Create calendar event
  const event = await bookAppointment({
    name: ans.name,
    phone: ans.phone,
    email: ans.email,
    purpose: ans.purpose,
    datetime,
    durationMinutes,
  });
  console.log("✅ [FINALIZE] Calendar event created:", event?.id || event);

  function formatDate(dt) {
    const d = new Date(dt);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    let hours = d.getHours();
    const minutes = String(d.getMinutes()).padStart(2, "0");
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    return `${day}/${month}/${year} ${hours}:${minutes} ${ampm}`;
  }

  const formattedDate = formatDate(datetime);

  // Send confirmation email
  try {
    console.log("📨 [EMAIL] Attempting to send to:", ans.email);

    const emailResult = await sendEmail({
      to: ans.email,
      subject: `Appointment Confirmation - ${ans.purpose} - ${formattedDate}`,
      text: `Your appointment has been successfully booked for ${formattedDate}.
Purpose: ${ans.purpose}

Details:
Name: ${ans.name}
Phone: ${ans.phone}

Thank you!`,
    });

    console.log("✅ [EMAIL] Sent successfully:", emailResult);
  } catch (err) {
    console.error("❌ [EMAIL] Sending FAILED:", err);
    throw err;
  }

  return { success: true, event, datetime };
}