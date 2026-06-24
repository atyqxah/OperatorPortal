// import { json } from 'express'
import type { UploadHandler, UploadHandlerPart } from '@remix-run/node';
import { writeAsyncIterableToWritable } from '@remix-run/node';
import AWS from 'aws-sdk';
import { PassThrough } from 'stream';

import { getNewId } from './helpers';

require('dotenv').config({ quiet: true });

const region = process.env.S3_REGION || 'ap-southeast-1';
const accessKeyId = process.env.S3_ACCESS_KEY_ID;
const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
const bucketName = process.env.S3_PREFIX_BUCKET_NAME;
AWS.config.update({
  accessKeyId,
  secretAccessKey,
  region,
});

// const s3 = new AWS.S3()

const uploadStream = ({ Key }: Pick<AWS.S3.Types.PutObjectRequest, 'Key'>) => {
  if (!bucketName) {
    throw new Error('S3 bucket name is not defined');
  }
  const s3 = new AWS.S3({
    credentials: {
      accessKeyId: accessKeyId as string,
      secretAccessKey: secretAccessKey || '', // Add default value of an empty string
    },
    region: region,
  });
  const pass = new PassThrough();
  return {
    writeStream: pass,
    promise: s3.upload({ Bucket: bucketName as string, Key, Body: pass }).promise(),
  };
};

export async function uploadStreamToS3(data: any, filename: string) {
  // console.log('filename ------', filename)
  if (!filename) return;
  const stream = uploadStream({
    Key: filename,
  });
  await writeAsyncIterableToWritable(data, stream.writeStream);
  const file = await stream.promise;
  // console.log('file', file)
  return file.Location;
}

export const s3UploadHandler: UploadHandler = async ({
  data,
  name,
  filename,
}: UploadHandlerPart) => {
  // console.log('data ---', data)
  const uniqueId = getNewId();
  const fileName = `${uniqueId}/${filename}`;
  const uploadedFileLocation = await uploadStreamToS3(data, fileName);

  if (uploadedFileLocation) {
    return fileName;
  } else {
    return null;
  }
};

export const s3UploadPublicHandler: UploadHandler = async ({
  data,
  filename,
  name,
}: UploadHandlerPart) => {
  const env = process.env.ENV_TYPE === 'production' ? 'live' : 'sandbox';

  console.log('env,env ------', env);
  const uniqueId = getNewId();
  const fileName = `${env}/public/${name}${uniqueId}/${filename}`;
  const uploadedFileLocation = await uploadStreamToS3(data, fileName);

  console.log('uploadedFileLocation ---', uploadedFileLocation);
  if (uploadedFileLocation) {
    return uploadedFileLocation;
  } else {
    return null;
  }
};
