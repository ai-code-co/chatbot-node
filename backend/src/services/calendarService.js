import dotenv from "dotenv";
dotenv.config();
import fs from "fs";
import path from "path";
import { google } from "googleapis";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Path to OAuth2 tokens generated via getToken.js
const TOKEN_PATH = path.join(__dirname, "../google/calendar_token.json");
// Path to OAuth2 credentials.json downloaded from Google Cloud
const CREDENTIALS_PATH = path.join(__dirname, "../google/credentials.json");

// Load credentials
function loadCredentials() {
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    throw new Error("Missing credentials.json for Google OAuth2.");
  }
  return JSON.parse(fs.readFileSync(CREDENTIALS_PATH, "utf8"));
}

// Load saved refresh token
function loadTokens() {
  if (!fs.existsSync(TOKEN_PATH)) {
    throw new Error("Missing calendar_token.json. Run getCalendarToken.js first to authenticate.");
  }
  return JSON.parse(fs.readFileSync(TOKEN_PATH, "utf8"));
}

// Create authenticated OAuth2 client
function getAuthClient() {
  const credentials = loadCredentials();
  const tokens = loadTokens();

  const { client_id, client_secret, redirect_uris } = credentials.installed || credentials.web;

  const oAuth2Client = new google.auth.OAuth2(
    client_id,
    client_secret,
    redirect_uris[0]
  );

  // Set refresh token
  oAuth2Client.setCredentials({
    refresh_token: tokens.refresh_token,
  });

  return oAuth2Client;
}

// Google Calendar ID from .env
export const CALENDAR_ID = process.env.GOOGLE_CALENDAR_ID;

// Check if slot is free
export async function checkSlotAvailability(datetime, durationMinutes = 60) {
  if (!CALENDAR_ID) throw new Error("Missing GOOGLE_CALENDAR_ID in .env");

  const auth = getAuthClient();
  const calendar = google.calendar({ version: "v3", auth });

  const start = new Date(datetime);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);

  const res = await calendar.events.list({
    calendarId: CALENDAR_ID,
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: true,
    orderBy: "startTime",
  });

  const events = res.data.items || [];
  return {
    available: events.length === 0,
    conflictingEvents: events,
  };
}

// Book an event
export async function bookAppointment({ name, phone, email, purpose, datetime, durationMinutes = 60 }) {
  if (!CALENDAR_ID) throw new Error("Missing GOOGLE_CALENDAR_ID in .env");

  const auth = getAuthClient();
  const calendar = google.calendar({ version: "v3", auth });

  const start = new Date(datetime);
  const end = new Date(start.getTime() + durationMinutes * 60 * 1000);

  const event = {
    summary: `Appointment with ${name}`,
    description: `Purpose: ${purpose}\nPhone: ${phone}\nEmail: ${email}`,
    start: { dateTime: start.toISOString() },
    end: { dateTime: end.toISOString() },
    attendees: email ? [{ email }] : [],
  };

  const response = await calendar.events.insert({
    calendarId: CALENDAR_ID,
    requestBody: event,
    sendUpdates: "none",
  });

  return response.data;
}
