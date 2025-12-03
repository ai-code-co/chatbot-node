import express from "express"
import langChain from "../controllers/langchainFunction.js";

const router = express.Router();


router.post('/', (req, res, next) => {
  next();
}, langChain);

export default router
