import fs from "fs";
import path from "path";
import { google } from "googleapis";
import readline from "readline";

const credentialsPath = path.resolve("./src/google/credentials.json");
const tokenPath = path.resolve("./src/google/token.json");

const SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.modify",
  "https://www.googleapis.com/auth/gmail.compose",
  "https://www.googleapis.com/auth/gmail.send"
];

function loadCredentials() {
  const content = fs.readFileSync(credentialsPath, "utf8");
  return JSON.parse(content).web || JSON.parse(content).installed;
}

async function main() {
  const { client_secret, client_id, redirect_uris } = loadCredentials();

  const oAuth2Client = new google.auth.OAuth2(
    client_id,
    client_secret,
    redirect_uris[0]
  );

  const authUrl = oAuth2Client.generateAuthUrl({
    access_type: "offline",
    scope: SCOPES,
    prompt: "consent",
  });

  console.log("\n OPEN THIS URL IN BROWSER:\n");
  console.log(authUrl);

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  rl.question("\n Paste the code from Google: ", async (code) => {
    try {
      const { tokens } = await oAuth2Client.getToken(code);

      fs.writeFileSync(tokenPath, JSON.stringify(tokens, null, 2));
      console.log("\n token.json saved successfully!");
      rl.close();
    } catch (err) {
      console.error(" Error exchanging code:", err);
      rl.close();
    }
  });
}

main();