import { registerAs } from '@nestjs/config';

export interface SeaweedFsConfig {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucketName: string;
  forcePathStyle: boolean;
}

// Missing values must fail at boot: an undefined endpoint makes the AWS SDK
// fall back to real AWS S3 instead of SeaweedFS.
function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export default registerAs('s3', (): SeaweedFsConfig => ({
  endpoint: required('SEAWEEDFS_ENDPOINT'),
  region: process.env.SEAWEEDFS_REGION || 'us-east-1',
  accessKeyId: required('SEAWEEDFS_ACCESS_KEY'),
  secretAccessKey: required('SEAWEEDFS_SECRET_KEY'),
  bucketName: required('SEAWEEDFS_BUCKET'),
  // SeaweedFS serves buckets as path segments, not as a virtual host.
  forcePathStyle: true,
}));
