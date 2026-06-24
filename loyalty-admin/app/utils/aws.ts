const AWS = require('aws-sdk');
require('dotenv').config({ quiet: true });

export const region = process.env.S3_REGION;
export const accessKeyId = process.env.S3_ACCESS_KEY_ID;
export const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
export const bucketName = process.env.S3_PREFIX_BUCKET_NAME || '';
if (!bucketName) {
  throw new Error('S3_PREFIX_BUCKET_NAME environment variable is not set');
}
AWS.config.update({
  accessKeyId,
  secretAccessKey,
  region,
});

export const s3 = new AWS.S3();
interface S3UploadParams {
  Bucket: string;
  Key: string;
  Body: Buffer | string;
  ContentEncoding: string;
  ContentType: string;
}

interface UploadCallback {
  (result: 'success' | 'failed'): void;
}

export const uploadtos3 = (
  key: string,
  body: Buffer | string,
  encoding: string,
  fileType: string,
  callback: UploadCallback
): void => {
  const param: S3UploadParams = {
    Bucket: bucketName,
    Key: key,
    Body: body,
    ContentEncoding: encoding,
    ContentType: fileType,
  };

  s3.putObject(param, (err: AWS.AWSError, data: AWS.S3.PutObjectOutput): void => {
    if (err) {
      return callback('failed');
    }
    callback('success');
  });
};

interface S3GetSignedUrlParams {
  Bucket: string;
  Key: string;
  Expires: number;
}

export const getSignedUrl = async (key: string): Promise<string | Error> => {
  const s3 = new AWS.S3();
  const s3Param: S3GetSignedUrlParams = {
    Bucket: bucketName,
    Key: key,
    Expires: 7200,
  };
  try {
    const url = await s3.getSignedUrl('getObject', s3Param);
    return url;
  } catch (error) {
    return error as Error;
  }
};
