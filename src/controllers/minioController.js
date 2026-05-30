import path from "path";
import fs from "fs";
import multer from "multer";
import minioClient from "../config/minioClient.js";

// Ensure the local uploads directory exists
const uploadDir = path.join(process.cwd(), "src", "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

export const upload = multer({ storage });

const getBucketName = () => {
  return process.env.MINIO_BUCKET || "gabaritos";
};

/**
 * 1. statusMinio
 * GET /minio/status
 * Checks if the bucket exists.
 */
export const statusMinio = async (req, res) => {
  try {
    const bucketName = getBucketName();
    const exists = await minioClient.bucketExists(bucketName);

    if (exists) {
      return res.status(200).json({
        status: "ok",
        bucket: bucketName,
        exists: true,
      });
    } else {
      return res.status(404).json({
        status: "error",
        message: "Bucket não encontrado",
      });
    }
  } catch (error) {
    return res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

/**
 * 2. uploadImagem
 * POST /minio/upload
 * Expects multipart/form-data with field name 'imagem'
 */
export const uploadImagem = async (req, res) => {
  let tempFilePath = null;
  try {
    if (!req.file) {
      return res.status(400).json({
        status: "error",
        message: "Nenhum arquivo enviado. Use o campo 'imagem'.",
      });
    }

    tempFilePath = req.file.path;
    const bucketName = getBucketName();
    
    // Format: originais/1727382828282-originalname.ext
    const sanitizedOriginalName = req.file.originalname.replace(/\s+/g, "_");
    const objectName = `originais/${Date.now()}-${sanitizedOriginalName}`;

    // Upload to MinIO VPS
    await minioClient.fPutObject(bucketName, objectName, tempFilePath);

    return res.status(200).json({
      status: "ok",
      message: "Upload realizado com sucesso",
      bucket: bucketName,
      objectName: objectName,
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      message: error.message,
    });
  } finally {
    // Delete local temporary file
    if (tempFilePath && fs.existsSync(tempFilePath)) {
      try {
        fs.unlinkSync(tempFilePath);
      } catch (err) {
        console.error("Erro ao deletar arquivo temporário:", err.message);
      }
    }
  }
};

/**
 * 3. listarArquivos
 * GET /minio/list
 * Lists all objects inside the bucket.
 */
export const listarArquivos = async (req, res) => {
  try {
    const bucketName = getBucketName();

    // Wrap MinIO stream in a Promise
    const listObjectsPromise = () => {
      return new Promise((resolve, reject) => {
        const stream = minioClient.listObjectsV2(bucketName, "", true);
        const objects = [];

        stream.on("data", (obj) => {
          objects.push({
            name: obj.name,
            size: obj.size,
            lastModified: obj.lastModified,
          });
        });

        stream.on("end", () => {
          resolve(objects);
        });

        stream.on("error", (err) => {
          reject(err);
        });
      });
    };

    const objects = await listObjectsPromise();

    return res.status(200).json({
      status: "ok",
      bucket: bucketName,
      objects: objects,
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

/**
 * 4. gerarUrlTemporaria
 * GET /minio/url?objectName=originais/nome-da-imagem.jpg
 * Generates a presigned URL valid for 15 minutes.
 */
export const gerarUrlTemporaria = async (req, res) => {
  try {
    const { objectName } = req.query;

    if (!objectName) {
      return res.status(400).json({
        status: "error",
        message: "O parâmetro 'objectName' é obrigatório na query string.",
      });
    }

    const bucketName = getBucketName();
    const expirySeconds = 15 * 60; // 15 minutes

    const presignedUrl = await minioClient.presignedGetObject(
      bucketName,
      objectName,
      expirySeconds
    );

    return res.status(200).json({
      status: "ok",
      objectName: objectName,
      url: presignedUrl,
    });
  } catch (error) {
    return res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};

/**
 * 5. downloadArquivo
 * GET /minio/download?objectName=originais/nome-da-imagem.jpg
 * Downloads the object as a stream directly back to the client.
 */
export const downloadArquivo = async (req, res) => {
  try {
    const { objectName } = req.query;

    if (!objectName) {
      return res.status(400).json({
        status: "error",
        message: "O parâmetro 'objectName' é obrigatório na query string.",
      });
    }

    const bucketName = getBucketName();

    // Check if object exists first to avoid headers getting stuck
    try {
      await minioClient.statObject(bucketName, objectName);
    } catch (statError) {
      return res.status(404).json({
        status: "error",
        message: `Arquivo não encontrado no bucket: ${statError.message}`,
      });
    }

    const dataStream = await minioClient.getObject(bucketName, objectName);
    
    // Extract file name from object path
    const fileName = path.basename(objectName);

    // Set inline content disposition
    res.setHeader("Content-Disposition", `inline; filename="${fileName}"`);
    
    // Handle error events during streaming
    dataStream.on("error", (streamError) => {
      console.error("Erro na stream de download do MinIO:", streamError.message);
      if (!res.headersSent) {
        res.status(500).json({
          status: "error",
          message: streamError.message,
        });
      }
    });

    dataStream.pipe(res);
  } catch (error) {
    return res.status(500).json({
      status: "error",
      message: error.message,
    });
  }
};
