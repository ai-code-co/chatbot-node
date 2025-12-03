import dotenv from "dotenv";
dotenv.config();
import express from "express";
import router from "./routes/chatRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import cors from "cors";

const app = express();

app.locals.recentFiles = {};

app.use((req, res, next) => {
  console.log(`➡️ Incoming Request: ${req.method} ${req.url}`);
  next();
});

app.use(express.json());

app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true,
}));

app.use("/chat", router);
app.use("/upload", uploadRoutes);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`🔥 Backend running on port ${PORT}`);
});