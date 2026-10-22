import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { InternalServerErrorException, Logger } from '@nestjs/common';
import { S3Client } from '@aws-sdk/client-s3';
import { S3Service } from './s3.service';

const mockSend = jest.fn();

// @nestjs/config v12 is ESM-only; Jest's registry cannot load it.
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));

jest.mock('uuid', () => ({ v4: () => 'test-uuid' }));

jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn().mockImplementation(() => ({
    send: (...args: unknown[]): unknown => mockSend(...args) as unknown,
  })),
  PutObjectCommand: jest
    .fn()
    .mockImplementation((input: unknown) => ({ cmd: 'PutObject', input })),
  DeleteObjectCommand: jest
    .fn()
    .mockImplementation((input: unknown) => ({ cmd: 'DeleteObject', input })),
  GetObjectCommand: jest
    .fn()
    .mockImplementation((input: unknown) => ({ cmd: 'GetObject', input })),
  HeadBucketCommand: jest
    .fn()
    .mockImplementation((input: unknown) => ({ cmd: 'HeadBucket', input })),
  CreateBucketCommand: jest
    .fn()
    .mockImplementation((input: unknown) => ({ cmd: 'CreateBucket', input })),
}));

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest
    .fn()
    .mockResolvedValue('http://localhost:8333/bucket/key?sig=1'),
}));

const config = {
  endpoint: 'http://localhost:8333',
  region: 'us-east-1',
  accessKeyId: 'admin',
  secretAccessKey: 'secret',
  bucketName: 'cannopy-files',
  forcePathStyle: true,
};

const file = {
  originalname: 'receipt.png',
  mimetype: 'image/png',
  buffer: Buffer.from('png'),
} as Express.Multer.File;

describe('S3Service', () => {
  let service: S3Service;
  let errorSpy: jest.SpyInstance;

  beforeEach(async () => {
    mockSend.mockReset();
    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        S3Service,
        {
          provide: ConfigService,
          useValue: { getOrThrow: () => config },
        },
      ],
    }).compile();

    service = module.get<S3Service>(S3Service);
  });

  afterEach(() => {
    errorSpy.mockRestore();
  });

  it('points the client at SeaweedFS with path-style addressing', () => {
    expect(S3Client).toHaveBeenCalledWith(
      expect.objectContaining({
        endpoint: 'http://localhost:8333',
        forcePathStyle: true,
      }),
    );
  });

  it('creates the bucket when it does not exist yet', async () => {
    mockSend
      .mockRejectedValueOnce({ $metadata: { httpStatusCode: 404 } })
      .mockResolvedValueOnce({});

    await service.onModuleInit();

    expect(mockSend).toHaveBeenCalledWith(
      expect.objectContaining({ cmd: 'CreateBucket' }),
    );
  });

  it('does not create the bucket when the storage is unreachable', async () => {
    mockSend.mockRejectedValue({ $metadata: { httpStatusCode: 500 } });

    await service.onModuleInit();

    expect(mockSend).not.toHaveBeenCalledWith(
      expect.objectContaining({ cmd: 'CreateBucket' }),
    );
    expect(errorSpy).toHaveBeenCalled();
  });

  it('logs the cause and throws when an upload fails', async () => {
    mockSend.mockResolvedValue({});
    await service.onModuleInit();

    mockSend.mockRejectedValueOnce(new Error('connection reset'));

    await expect(service.uploadFile(file)).rejects.toThrow(
      InternalServerErrorException,
    );
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('connection reset'),
    );
  });

  it('ignores an empty key on delete', async () => {
    await service.deleteFile('');

    expect(mockSend).not.toHaveBeenCalled();
  });
});
