import express from "express"
import langChain from "../controllers/langchainFunction.js";

const router = express.Router();


router.post('/', (req, res, next) => {
  console.log("🛬 Route hit: POST /chat");
  console.log("📦 Request body:", req.body);
  next();
}, langChain);

export default router
