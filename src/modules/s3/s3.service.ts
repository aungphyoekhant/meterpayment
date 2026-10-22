import {
  Injectable,
  InternalServerErrorException,
  Logger,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  CreateBucketCommand,
} from '@aws-sdk/client-s3';
import { v4 as uuidv4 } from 'uuid';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import type { SeaweedFsConfig } from '../../config/s3.config';

@Injectable()
export class S3Service implements OnModuleInit {
  private readonly logger = new Logger(S3Service.name);
  private readonly s3: S3Client;
  private readonly bucketName: string;

  constructor(private readonly configService: ConfigService) {
    const config = this.configService.getOrThrow<SeaweedFsConfig>('s3');

    this.bucketName = config.bucketName;

    this.s3 = new S3Client({
      region: config.region,
      endpoint: config.endpoint,
      forcePathStyle: config.forcePathStyle,
      credentials: {
        accessKeyId: config.accessKeyId,
        secretAccessKey: config.secretAccessKey,
      },
    });
  }

  async onModuleInit() {
    try {
      await this.s3.send(new HeadBucketCommand({ Bucket: this.bucketName }));
    } catch (error) {
      if (this.isNotFound(error)) {
        await this.createBucket();
        return;
      }
      this.logger.error(
        `Could not reach bucket "${this.bucketName}": ${this.formatError(error)}`,
      );
    }
  }

  private async createBucket() {
    try {
      await this.s3.send(new CreateBucketCommand({ Bucket: this.bucketName }));
      this.logger.log(`Created bucket "${this.bucketName}"`);
    } catch (error) {
      this.logger.error(
        `Could not create bucket "${this.bucketName}": ${this.formatError(error)}`,
      );
    }
  }

  async uploadFile(
    file: Express.Multer.File,
    folder = 'customers',
  ): Promise<string> {
    try {
      const fileExtension = file.originalname.split('.').pop();
      const key = `${folder}/${uuidv4()}.${fileExtension}`;

      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.bucketName,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype,
        }),
      );
      return key;
    } catch (error) {
      this.logger.error(`Upload failed: ${this.formatError(error)}`);
      throw new InternalServerErrorException('Failed to upload file to S3');
    }
  }

  async getPresignedUrl(key: string, expiresIn = 3600): Promise<string> {
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: key,
      });

      return await getSignedUrl(this.s3, command, {
        expiresIn,
      });
    } catch (error) {
      this.logger.error(`Presign failed: ${this.formatError(error)}`);
      throw new InternalServerErrorException(
        'Failed to generate presigned URL',
      );
    }
  }

  async deleteFile(key: string): Promise<void> {
    if (!key) return;

    try {
      await this.s3.send(
        new DeleteObjectCommand({
          Bucket: this.bucketName,
          Key: key,
        }),
      );
    } catch (error) {
      this.logger.error(`Delete failed: ${this.formatError(error)}`);
      throw new InternalServerErrorException('Failed to delete file from S3');
    }
  }

  private isNotFound(error: unknown): boolean {
    const status = (error as { $metadata?: { httpStatusCode?: number } })
      ?.$metadata?.httpStatusCode;
    return status === 404;
  }

  private formatError(error: unknown): string {
    const err = error as { name?: string; message?: string };
    return `${err?.name ?? 'Error'}: ${err?.message ?? String(error)}`;
  }
}
