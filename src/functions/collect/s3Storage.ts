import {
  GetObjectCommand,
  NoSuchKey,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import type { PutOptions, Storage } from './storage';

export const createS3Storage = (bucket: string): Storage => {
  const client = new S3Client({});
  return {
    get: async (key) => {
      try {
        const response = await client.send(
          new GetObjectCommand({ Bucket: bucket, Key: key }),
        );
        return await response.Body?.transformToString();
      } catch (error) {
        if (error instanceof NoSuchKey) return undefined;
        throw error;
      }
    },
    put: async (key, body, options: PutOptions = {}) => {
      await client.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: options.contentType ?? 'application/json',
          CacheControl: options.cacheControl,
        }),
      );
    },
  };
};
