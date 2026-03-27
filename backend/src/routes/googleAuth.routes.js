import express from "express";
import fs from "fs";
import path from "path";
import { google } from "googleapis";
import { fileURLToPath } from "url";

const router = express.Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Path to OAuth credentials.json
const CREDENTIALS_PATH = path.join(__dirname, "../google/credentials.json");
// Path to token.json (where refresh token will be saved)
const TOKEN_PATH = path.join(__dirname, "../google/token.json");

// Load credentials.json
function loadCredentials() {
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    throw new Error("Missing credentials.json file. Download from Google Cloud OAuth2.");
  }
  return JSON.parse(fs.readFileSync(CREDENTIALS_PATH, "utf8"));
}

// Generate OAuth2 client
function getOAuthClient() {
  const credentials = loadCredentials();
  const { client_id, client_secret, redirect_uris } = credentials.installed || credentials.web;

  return new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);
}

/**
 * STEP 1 — Start OAuth login flow
 * User visits:
 *   GET /auth/google/calendar
 */
router.get("/calendar", (req, res) => {
  try {
    const oAuth2Client = getOAuthClient();

    const authUrl = oAuth2Client.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      scope: [
        "https://www.googleapis.com/auth/calendar",
        "https://www.googleapis.com/auth/calendar.events",
      ],
    });

    res.redirect(authUrl);
  } catch (err) {
    console.error("OAuth error:", err);
    res.status(500).send("OAuth error: " + err.message);
  }
});

/**
 * STEP 2 — OAuth callback
 * Google redirects here with ?code=xxxx
 * We exchange code for tokens and save refresh_token to token.json
 */
router.get("/calendar/callback", async (req, res) => {
  try {
    const code = req.query.code;
    const oAuth2Client = getOAuthClient();

    const { tokens } = await oAuth2Client.getToken(code);

    if (!tokens.refresh_token) {
      return res.status(400).send("No refresh_token returned. Try removing tokens and re-authenticating.");
    }

    fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));

    res.send("Google Calendar OAuth successful! Token saved. You may now close this window.");
  } catch (err) {
    console.error("Token exchange error:", err);
    res.status(500).send("Error retrieving access token: " + err.message);
  }
});

export default router;
