import { Router } from "express";
import {
  statusMinio,
  uploadImagem,
  listarArquivos,
  gerarUrlTemporaria,
  downloadArquivo,
  upload,
} from "../controllers/minioController.js";

const router = Router();

// GET /minio/status
router.get("/status", statusMinio);

// POST /minio/upload
router.post("/upload", upload.single("imagem"), uploadImagem);

// GET /minio/list
router.get("/list", listarArquivos);

// GET /minio/url
router.get("/url", gerarUrlTemporaria);

// GET /minio/download
router.get("/download", downloadArquivo);

export default router;
