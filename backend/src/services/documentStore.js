import db from "../memory/firestore.js";

console.log("📁 documentStore.js loaded");

export async function saveDocument({ filename, mimetype, text }) {
  try {
    const docRef = await db.collection("uploaded_docs").add({
      filename,
      mimetype,
      text,
      timestamp: Date.now()
    });

    console.log("✅ Document saved to Firestore with ID:", docRef.id);
    return docRef.id;
  } catch (err) {
    console.log("❌ Firestore saveDocument error:", err);
    return null;
  }
}