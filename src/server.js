import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import minioRoutes from "./routes/minioRoutes.js";

// Load environment variables
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS
app.use(cors());

// Enable JSON Parsing
app.use(express.json());

// Base Route
app.get("/", (req, res) => {
  res.status(200).json({
    status: "ok",
    message: "API de teste MinIO em execução",
  });
});

// Mount MinIO Router
app.use("/minio", minioRoutes);

// Start Server
app.listen(PORT, () => {
  console.log(`\n=================================================`);
  console.log(`🚀 Servidor rodando em: http://localhost:${PORT}`);
  console.log(`=================================================\n`);
});
