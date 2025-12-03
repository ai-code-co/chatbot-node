import db from "../memory/firestore.js";

console.log("📁 chatHistory.js loaded");

export async function saveChatTurn(user, bot, fileId = null, type = "text", filename = null) {
  try {
    await db.collection("chat_history").add({
      user,
      bot,
      fileId,
      filename,
      type,
      timestamp: Date.now()
    });
  } catch (err) {
    console.log("❌ Error saving chat turn:", err);
  }
}

export async function getChatHistory() {
  try {
    const snapshot = await db
      .collection("chat_history")
      .orderBy("timestamp", "asc")
      .get();

    return snapshot.docs.map((d) => d.data());
  } catch (err) {
    console.log("❌ chatHistory read error:", err);
    return [];
  }
}

// NO FIRESTORE INDEX REQUIRED
export async function getLastFileUploadEntry() {
  try {
    const snapshot = await db
      .collection("chat_history")
      .where("type", "==", "file")
      .orderBy("timestamp", "desc")
      .limit(1)
      .get();

    if (snapshot.empty) return null;

    const entry = snapshot.docs[0].data();
    const fileId = entry.fileId;

    if (!fileId) return null;

    const doc = await db.collection("uploaded_docs").doc(fileId).get();

    return { id: doc.id, ...doc.data() };
  } catch (err) {
    console.log("❌ getLastFileUploadEntry error:", err);
    return null;
  }
}