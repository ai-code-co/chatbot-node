/**
 * Standalone OAuth2 flow for Google Calendar ONLY.
 * This does NOT affect your Gmail OAuth token.
 * Produces: calendar_token.json
 */

import fs from "fs";
import path from "path";
import { google } from "googleapis";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CREDENTIALS_PATH = path.join(__dirname, "./credentials.json");
const TOKEN_PATH = path.join(__dirname, "./getCalendarToken.json");

// Load OAuth2 credentials
function loadCredentials() {
  if (!fs.existsSync(CREDENTIALS_PATH)) {
    console.error("Missing credentials.json. Download OAuth client credentials from Google Cloud.");
    process.exit(1);
  }
  return JSON.parse(fs.readFileSync(CREDENTIALS_PATH, "utf8"));
}

// Generate OAuth2 client
function getOAuthClient() {
  const credentials = loadCredentials();
  const { client_id, client_secret, redirect_uris } = credentials.installed || credentials.web;

  return new google.auth.OAuth2(client_id, client_secret, redirect_uris[0]);
}

// STEP 1 — Generate Google Calendar auth URL
function authorizeCalendar() {
  const oAuth2Client = getOAuthClient();

  const authUrl = oAuth2Client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent", // ensures fresh refresh_token every time
    scope: [
      "https://www.googleapis.com/auth/calendar",
      "https://www.googleapis.com/auth/calendar.events",
    ],
  });

  console.log("\n==== GOOGLE CALENDAR AUTH URL ====");
  console.log(authUrl);
  console.log("\nOpen this URL in a browser, log in, and paste the ?code= value below.\n");

  askForCode(oAuth2Client);
}

// STEP 2 — Accept code from terminal input
function askForCode(oAuth2Client) {
  process.stdin.resume();
  process.stdout.write("Enter the code from Google: ");

  process.stdin.on("data", async (data) => {
    const code = data.toString().trim();

    try {
      const { tokens } = await oAuth2Client.getToken(code);

      if (!tokens.refresh_token) {
        console.error("\nERROR: Google did NOT return a refresh_token.");
        console.error("You MUST run this script again with `prompt: consent` enabled.");
        process.exit(1);
      }

      fs.writeFileSync(TOKEN_PATH, JSON.stringify(tokens, null, 2));

      console.log("\nSUCCESS! Calendar OAuth token saved to:");
      console.log(TOKEN_PATH);
      console.log("\nYou can now use Google Calendar API with OAuth2.\n");

      process.exit(0);

    } catch (err) {
      console.error("\nFailed to exchange code for tokens:", err.message);
      process.exit(1);
    }
  });
}

authorizeCalendar();
