import fs from "fs";
import path from "path";
import { google } from "googleapis";
import { Tool } from "@langchain/core/tools";


function loadCredentials() {
    const filePath = path.resolve("./src/google/credentials.json");
    const content = fs.readFileSync(filePath, "utf8");
    return JSON.parse(content).web;
}


async function loadAuth(scopes) {
    const credentials = loadCredentials();
    const { client_id, client_secret, redirect_uris } = credentials;

    const oAuth2Client = new google.auth.OAuth2(
        client_id,
        client_secret,
        redirect_uris[0]
    );

    const tokenPath = path.resolve("./src/google/token.json");

    
    if (fs.existsSync(tokenPath)) {
        const token = JSON.parse(fs.readFileSync(tokenPath, "utf8"));
        oAuth2Client.setCredentials(token);
        return oAuth2Client;
    }

    throw new Error("token.json missing. Please generate it using getToken.js");
}


class GmailSearchTool extends Tool {
    name = "gmail_search";
    description = "Search Gmail messages. Input: a query string.";

    async _call(query) {
        const auth = await loadAuth([
          "https://www.googleapis.com/auth/gmail.readonly",
          "https://www.googleapis.com/auth/gmail.modify",
          "https://www.googleapis.com/auth/gmail.compose",
          "https://www.googleapis.com/auth/gmail.send"
        ]);
        const gmail = google.gmail({ version: "v1", auth });


        const q = (query && query.trim() !== "") ? query : "in:anywhere";

        const res = await gmail.users.messages.list({
            userId: "me",
            q,
            maxResults: 10,
        });

        const messages = res.data.messages || [];
        const results = [];

        for (const msg of messages) {
            const full = await gmail.users.messages.get({
                userId: "me",
                id: msg.id,
                format: "metadata",
                metadataHeaders: ["Subject", "Date"]
            });

            const headers = full.data.payload.headers || [];
            const subjectHeader = headers.find(h => h.name === "Subject");
            const dateHeader = headers.find(h => h.name === "Date");

            results.push({
                id: msg.id,
                subject: subjectHeader ? subjectHeader.value : "(no subject)",
                date: dateHeader ? dateHeader.value : "(no date)"
            });
        }

        return results
            .map((r, i) => `${i + 1}) ${r.subject} — ${r.date} (${r.id})`)
            .join("\n");
    }
}


class GmailGetMessageTool extends Tool {
    name = "gmail_get_message";
    description = "Get a Gmail message by ID.";

    async _call(id) {
        const auth = await loadAuth([
          "https://www.googleapis.com/auth/gmail.readonly",
          "https://www.googleapis.com/auth/gmail.modify",
          "https://www.googleapis.com/auth/gmail.compose",
          "https://www.googleapis.com/auth/gmail.send"
        ]);
        const gmail = google.gmail({ version: "v1", auth });

        const res = await gmail.users.messages.get({
            userId: "me",
            id,
            format: "full",
        });

     
        const headers = res.data.payload.headers;
        function getHeader(name) {
            const h = headers.find(x => x.name.toLowerCase() === name.toLowerCase());
            return h ? h.value : "";
        }

        const from = getHeader("From");
        const to = getHeader("To");
        const subject = getHeader("Subject");
        const date = getHeader("Date");

        
        let body = "";
        const parts = res.data.payload.parts || [];

        const textPart = parts.find(
            p => p.mimeType === "text/plain" || p.mimeType === "text/html"
        );

        if (textPart && textPart.body && textPart.body.data) {
            body = Buffer.from(textPart.body.data, "base64").toString("utf8");
        } else if (res.data.payload.body?.data) {
            body = Buffer.from(res.data.payload.body.data, "base64").toString("utf8");
        }

        return JSON.stringify(
            {
                from,
                to,
                subject,
                date,
            },
            null,
            2
        );
    }
}


class GmailCreateDraftTool extends Tool {
    name = "gmail_create_draft";
    description =
        "Create a Gmail draft. Input format: JSON {to, subject, body}";

    async _call(input) {
        try {
            console.log("📤 [GMAIL TOOL] gmail_send_message called with input:", input);
            const { to, subject, body } = JSON.parse(input);
            const auth = await loadAuth([
              "https://www.googleapis.com/auth/gmail.readonly",
              "https://www.googleapis.com/auth/gmail.modify",
              "https://www.googleapis.com/auth/gmail.compose",
              "https://www.googleapis.com/auth/gmail.send"
            ]);
            const gmail = google.gmail({ version: "v1", auth });

            const email = [
                `To: ${to}`,
                `Subject: ${subject}`,
                "",
                body,
            ].join("\n");

            const encodedMessage = Buffer.from(email)
                .toString("base64")
                .replace(/\+/g, "-")
                .replace(/\//g, "_");

            const res = await gmail.users.drafts.create({
                userId: "me",
                requestBody: {
                    message: {
                        raw: encodedMessage,
                    },
                },
            });

            return JSON.stringify(res.data || {});
        } catch (err) {
            return "Draft creation failed: " + err.message;
        }
    }
}

/** TOOL: Send Email */
class GmailSendMessageTool extends Tool {
    name = "gmail_send_message";
    description =
        "Send an email. Input format: JSON {to, subject, body}";

    async _call(input) {
        try {
            const { to, subject, body } = JSON.parse(input);
            const auth = await loadAuth([
              "https://www.googleapis.com/auth/gmail.readonly",
              "https://www.googleapis.com/auth/gmail.modify",
              "https://www.googleapis.com/auth/gmail.compose",
              "https://www.googleapis.com/auth/gmail.send"
            ]);
            const gmail = google.gmail({ version: "v1", auth });

            const email = [
                `To: ${to}`,
                `Subject: ${subject}`,
                "",
                body,
            ].join("\n");

            const encodedMessage = Buffer.from(email)
                .toString("base64")
                .replace(/\+/g, "-")
                .replace(/\//g, "_");

            console.log("📡 [GMAIL TOOL] Sending email via Gmail API...");
            const res = await gmail.users.messages.send({
                userId: "me",
                requestBody: { raw: encodedMessage },
            });
            console.log("✅ [GMAIL TOOL] Gmail API response:", res?.data);

            return JSON.stringify(res.data || {});
        } catch (err) {
            console.error("❌ [GMAIL] SEND ERROR:", err.message || err);
            throw err;
        }
    }
}

class GmailSendAttachmentTool extends Tool {
    name = "gmail_send_attachment";
    description = "Send an email with an attachment. Input: {to, subject, body, filename, base64}";

    async _call(input) {
        try {
            const { to, subject, body, filename, base64 } = JSON.parse(input);

            const auth = await loadAuth([
                "https://www.googleapis.com/auth/gmail.readonly",
                "https://www.googleapis.com/auth/gmail.modify",
                "https://www.googleapis.com/auth/gmail.compose",
                "https://www.googleapis.com/auth/gmail.send"
            ]);

            const gmail = google.gmail({ version: "v1", auth });

            const email =
                `To: ${to}\n` +
                `Subject: ${subject}\n` +
                `MIME-Version: 1.0\n` +
                `Content-Type: multipart/mixed; boundary="boundary123"\n\n` +
                `--boundary123\n` +
                `Content-Type: text/plain; charset="UTF-8"\n\n` +
                `${body}\n\n` +
                `--boundary123\n` +
                `Content-Type: application/octet-stream; name="${filename}"\n` +
                "Content-Transfer-Encoding: base64\n" +
                `Content-Disposition: attachment; filename="${filename}"\n\n` +
                `${base64}\n` +
                "--boundary123--";

            const encodedMessage = Buffer.from(email)
                .toString("base64")
                .replace(/\+/g, "-")
                .replace(/\//g, "_");

            await gmail.users.messages.send({
                userId: "me",
                requestBody: { raw: encodedMessage },
            });

            return "Email with attachment sent successfully.";
        } catch (err) {
            return "Attachment send failed: " + err.message;
        }
    }
}

/** Simple sendEmail function used by booking controller */
export async function sendEmail({ to, subject, text }) {
    console.log("📤 [GMAIL] sendEmail() called with:", { to, subject });
    const auth = await loadAuth([
        "https://www.googleapis.com/auth/gmail.readonly",
        "https://www.googleapis.com/auth/gmail.modify",
        "https://www.googleapis.com/auth/gmail.compose",
        "https://www.googleapis.com/auth/gmail.send",
    ]);

    const gmail = google.gmail({ version: "v1", auth });

    const email = [
        `From: ${process.env.ADMIN_EMAIL}`,
        `To: ${to}`,
        `Subject: ${subject}`,
        "",
        text,
    ].join("\n");

    const encodedMessage = Buffer.from(email)
        .toString("base64")
        .replace(/\+/g, "-")
        .replace(/\//g, "_");

    console.log("📡 [GMAIL] Sending email via Gmail API...");
    const res = await gmail.users.messages.send({
        userId: "me",
        requestBody: { raw: encodedMessage },
    });
    console.log("✅ [GMAIL] Gmail API send response:", res?.data);

    return res.data || {};
}

/** Export all tools */
export function getGmailTools() {
    return [
        new GmailSearchTool(),
        new GmailGetMessageTool(),
        new GmailCreateDraftTool(),
        new GmailSendMessageTool(),
        new GmailSendAttachmentTool(),
    ];
}