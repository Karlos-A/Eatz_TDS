import { v2 as cloudinary } from 'cloudinary';
import { AppError } from '../utils/app-error.js';

export interface UploadedImage {
  url: string;
  publicId: string;
}

function ensureConfigured(): void {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    throw new AppError(503, 'MEDIA_SERVICE_UNAVAILABLE', 'Cloudinary credentials are not configured');
  }

  cloudinary.config({
    cloud_name: cloudName,
    api_key: apiKey,
    api_secret: apiSecret,
    secure: true
  });
}

export class CloudinaryService {
  static async uploadBuffer(buffer: Buffer, folder: string): Promise<UploadedImage> {
    ensureConfigured();

    return new Promise<UploadedImage>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          resource_type: 'image',
          transformation: [{ width: 1200, crop: 'limit', quality: 'auto', fetch_format: 'auto' }]
        },
        (error, result) => {
          if (error || !result) {
            reject(new AppError(502, 'MEDIA_UPLOAD_FAILED', 'Could not upload image to Cloudinary'));
            return;
          }
          resolve({ url: result.secure_url, publicId: result.public_id });
        }
      );

      stream.end(buffer);
    });
  }

  static async deleteImage(publicId: string): Promise<void> {
    if (!publicId) return;
    ensureConfigured();
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  }
}