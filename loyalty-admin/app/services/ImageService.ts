import { imageService } from './image.service';
import { s3Service } from './s3.service';

class ImageService {
  async userUploadImage(
    companyId: string,
    companyUserId: string,
    campaignId: string,
    formData: FormData
  ) {
    const file = formData.get('imageData') as File; // Assuming the key for the file in FormData is 'imageData'
    if (!file) {
      throw new Error('Image is required for upload.');
    }

    const fileType = file.type;
    const fileFormat = fileType?.split('/')[1];

    if (!fileType || !fileFormat) {
      throw new Error('Invalid file type.');
    }

    // Compress image with sharp before upload
    const compressedImageBuffer = await imageService.compreseImage(file, fileFormat);

    // Define S3 key path
    const key = `camp_${campaignId?.slice(-12)}/cu_${companyUserId?.slice(
      -12
    )}-${Date.now()}`;

    const uploadedFile = await s3Service.uploadBufferFile(
      key,
      compressedImageBuffer,
      fileType,
      companyId
    );

    return {
      data: {
        url: uploadedFile.url,
        key: uploadedFile.key,
      },
    };
  }
}

export default new ImageService();
