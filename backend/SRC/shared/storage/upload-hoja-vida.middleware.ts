import multer from 'multer';
import { CloudinaryStorage } from 'multer-storage-cloudinary';
import { cloudinary } from './cloudinary.config';
import { Request } from 'express';

/**
 * Adjuntos de la hoja de vida (resolución, diploma, certificado).
 * PDF o imagen, hasta 8 MB, en sidep/hoja-vida/{rut}.
 */
const storage = new CloudinaryStorage({
  cloudinary,
  params: async (req: Request, file: Express.Multer.File) => {
    const isImage = file.mimetype.startsWith('image/');
    const rut = String(req.params.rut || 'general').replace(/[^a-zA-Z0-9-]/g, '');
    return {
      folder: `sidep/hoja-vida/${rut || 'general'}`,
      resource_type: isImage ? 'image' : 'raw',
      allowed_formats: ['pdf', 'jpg', 'jpeg', 'png', 'webp'],
    };
  },
});

export const uploadHojaVida = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    const permitidos = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
    if (!permitidos.includes(file.mimetype.toLowerCase())) {
      return cb(new Error('Formato no válido. Usa PDF o imagen (PNG/JPG/WEBP).'));
    }
    cb(null, true);
  },
});

export default uploadHojaVida;
