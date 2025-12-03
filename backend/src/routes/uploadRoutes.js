import express from "express";
import multer from "multer";
import { handleUpload } from "../controllers/uploadController.js";



const router = express.Router();

const upload = multer({ storage: multer.memoryStorage() });



router.post(
  "/",
  (req, res, next) => {
    next();
  },
  upload.array("files"),
  (req, res, next) => {
    req.files?.forEach((f, i) => {
    });
    next();
  },
  handleUpload
);

export default router;
