import express from "express";
import multer from "multer";
import { handleUpload } from "../controllers/uploadController.js";

console.log("📁 uploadRoutes.js loaded");

const router = express.Router();

// Multer memory storage to handle multiple file uploads
const upload = multer({ storage: multer.memoryStorage() });

console.log("📥 Registering /upload route...");

router.post(
  "/",
  (req, res, next) => {
    console.log("➡️ Incoming Request: POST /upload");
    next();
  },
  upload.array("files"),
  (req, res, next) => {
    console.log("📎 Files received in route:", req.files?.length || 0);
    req.files?.forEach((f, i) => {
      console.log(`   • File ${i + 1}: ${f.originalname} (${f.mimetype})`);
    });
    next();
  },
  handleUpload
);

export default router;
