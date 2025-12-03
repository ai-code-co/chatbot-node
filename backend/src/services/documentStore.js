import db from "../memory/firestore.js";


export async function saveDocument({ filename, mimetype, text }) {
  try {
    const docRef = await db.collection("uploaded_docs").add({
      filename,
      mimetype,
      text,
      timestamp: Date.now()
    });

    return docRef.id;
  } catch (err) {
    console.log("Firestore saveDocument error:", err);
    return null;
  }
}