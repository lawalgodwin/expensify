import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  v2 as cloudinary,
  UploadApiOptions,
  UploadApiResponse,
} from 'cloudinary';
import { Readable } from 'stream';

@Injectable()
export class CloudinaryService {
  constructor(private readonly configService: ConfigService) {
    cloudinary.config({
      cloud_name: this.configService.get<string>('CLOUDINARY_CLOUD_NAME'),
      api_key: this.configService.get<string>('CLOUDINARY_API_KEY'),
      api_secret: this.configService.get<string>('CLOUDINARY_API_SECRET'),
      secure: true,
    });
  }

  /**
   * Uploads a buffer (e.g. from Express.Multer.File.buffer) to Cloudinary.
   * @param fileBuffer raw file buffer
   * @param options optional Cloudinary upload options
   * @returns the upload response, including `public_id` and `secure_url`
   */
  async uploadBuffer(
    fileBuffer: Buffer,
    options?: UploadApiOptions,
  ): Promise<UploadApiResponse> {
    return new Promise<UploadApiResponse>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        options ?? {},
        (error, result) => {
          if (error)
            return reject(new InternalServerErrorException(error.message));
          resolve(result!);
        },
      );
      // Convert buffer to stream and pipe to Cloudinary
      Readable.from(fileBuffer).pipe(uploadStream);
    });
  }

  /**
   * Deletes a file from Cloudinary by its public ID.
   * @param publicId the Cloudinary public_id of the resource
   * @returns the API result, or throws on error
   */
  async deleteByPublicId(publicId: string): Promise<{ result: string }> {
    try {
      const result = await cloudinary.uploader.destroy(publicId, {
        resource_type: 'image',
        invalidate: true,
      });
      return result as { result: string };
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to delete image ${publicId}: ${error.message}`,
      );
    }
  }
}
