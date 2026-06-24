const sharp = require('sharp');
// import sharp from 'sharp'

class ImageService {
  async compreseImage(
    file: File,
    fileFormat: string,
    _options?: {
      format?: {
        quality: number;
        compressionLevel: number;
      };
      resize?: {
        width: number;
        height: number;
        fit: string;
      };
    }
  ): Promise<Buffer> {
    // Default config for image compression
    const options = {
      format: {
        // edit your quality here, now is 50%
        quality: 70,
        compressionLevel: 7,
        ..._options?.format,
      },
      resize: {
        width: 500,
        height: 500,
        fit: 'inside',
        ..._options?.resize,
      },
    };

    const supportedFormats = ['png', 'jpeg', 'jpg', 'jpeg', 'webp'];
    //    @ts-ignore

    if (!supportedFormats.includes(fileFormat)) {
      console.error('Format not supported:', fileFormat);
      throw new Error('Image format not supported 1.');
    }

    //    @ts-ignore
    const buffer = await file.arrayBuffer();
    const image = await sharp(buffer);
    const meta = await image.metadata();
    const format = meta.format ? meta.format : '';

    if (!image[format](options.format)) {
      console.error('Format not supported:', image, format);
      throw new Error('Format not supported.');
    }

    const compressedImage = image[format](options.format).resize(1000).toBuffer();
    return compressedImage;
  }
}

export const imageService = new ImageService();
