import AWS from 'aws-sdk';

require('dotenv').config({ quiet: true });

// Function to generate a unique key
function generateUniqueKey() {
  const timestamp = new Date().getTime().toString(16);
  const randomHash = Math.random().toString(16).substr(2, 7);
  return `${timestamp}-${randomHash}`;
}

class S3Service {
  #s3: AWS.S3;

  constructor() {
    this.#s3 = new AWS.S3({
      accessKeyId: process.env.S3_ACCESS_KEY_ID,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
      region: process.env.S3_REGION,
    });
  }

  async uploadFile(key: string, data: any, type: string, _companyId: string) {
    const bucketName = process.env.S3_PREFIX_BUCKET_NAME || '';
    let folderPrefix = 'sandbox';

    switch (process.env.ENV_TYPE) {
      case 'production':
        folderPrefix = 'live';
        break;
      default:
        folderPrefix = 'sandbox';
        break;
    }

    try {
      const uniqueKey = generateUniqueKey(); // Generate unique key
      const fileBuffer = Buffer.from(data); // Convert data to buffer
      const params: AWS.S3.PutObjectRequest = {
        Bucket: bucketName,
        Key: `${folderPrefix}/comp_${_companyId.slice(
          -12
        )}/${key}-${uniqueKey.slice(-7)}`,
        Body: fileBuffer,
        ContentType: type,
      };

      const res = await this.#s3.upload(params).promise();

      if (!res) {
        throw new Error('Error uploading file.');
      }

      return {
        url: res.Location,
        key: res.Key,
        bucketName: res.Bucket,
      };
    } catch (err) {
      console.error('uploadFile:', err);
      throw new Error('Error in upload File.');
    }
  }

  async uploadBufferFile(key: string, data: Buffer, type: string, _companyId: string) {
    const bucketName = process.env.S3_PREFIX_BUCKET_NAME || '';
    let folderPrefix = 'sandbox';

    switch (process.env.ENV_TYPE) {
      case 'production':
        folderPrefix = 'live';
        break;
      default:
        folderPrefix = 'sandbox';
        break;
    }

    try {
      const uniqueKey = generateUniqueKey(); // Generate unique key
      const params: AWS.S3.PutObjectRequest = {
        Bucket: bucketName,
        Key: `${folderPrefix}/comp_${_companyId.slice(
          -12
        )}/${key}-${uniqueKey.slice(-7)}`,
        Body: data, // Using data directly as Buffer
        ContentType: type,
      };

      const res = await this.#s3.upload(params).promise();

      if (!res) {
        throw new Error('Error uploading file.');
      }

      return {
        url: res.Location,
        key: res.Key,
        bucketName: res.Bucket,
      };
    } catch (err) {
      console.error('uploadFile:', err);
      throw new Error('Error in upload File.');
    }
  }

  async getSignedUrl(key: string | null) {
    if (!key) {
      return null;
    }
    const params = {
      Bucket: `${process.env.S3_PREFIX_BUCKET_NAME}`,
      Key: key,
      // Expires: 60, // YT: how long ah??
    };
    return this.#s3.getSignedUrlPromise('getObject', params);
  }
}

export const s3Service = new S3Service();
