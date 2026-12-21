import { Readable } from "node:stream";
import type { ReadableStream as NodeWebReadableStream } from "node:stream/web";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
  type S3ClientConfig,
} from "@aws-sdk/client-s3";
import { ExternalServiceError, NotFoundError } from "@bizpilot/shared";
import type { AppEnv } from "../../config/env.js";
import type { PutObjectInput, StorageProvider } from "./storage.interface.js";

function isS3NotFoundError(error: unknown): boolean {
  if (!error || typeof error !== "object") {
    return false;
  }
  const maybeErr = error as {
    name?: string;
    Code?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    maybeErr.name === "NoSuchKey" ||
    maybeErr.Code === "NoSuchKey" ||
    maybeErr.name === "NotFound" ||
    maybeErr.$metadata?.httpStatusCode === 404
  );
}

function toNodeReadable(body: unknown): Readable {
  if (body instanceof Readable) {
    return body;
  }
  if (body && typeof body === "object" && "transformToWebStream" in body) {
    const webStream = (
      body as { transformToWebStream: () => NodeWebReadableStream<Uint8Array> }
    ).transformToWebStream();
    return Readable.fromWeb(webStream);
  }
  throw new ExternalServiceError("Storage response body is not a readable stream");
}

/**
 * Private S3 / MinIO object storage adapter configured strictly from validated `AppEnv`.
 */
export class S3StorageService implements StorageProvider {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor(
    env: Pick<
      AppEnv,
      | "S3_ENDPOINT"
      | "S3_REGION"
      | "S3_BUCKET"
      | "S3_ACCESS_KEY_ID"
      | "S3_SECRET_ACCESS_KEY"
      | "S3_FORCE_PATH_STYLE"
    >,
  ) {
    const config: S3ClientConfig = {
      endpoint: env.S3_ENDPOINT,
      region: env.S3_REGION,
      forcePathStyle: env.S3_FORCE_PATH_STYLE,
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      credentials: {
        accessKeyId: env.S3_ACCESS_KEY_ID,
        secretAccessKey: env.S3_SECRET_ACCESS_KEY,
      },
    };
    this.client = new S3Client(config);
    this.bucket = env.S3_BUCKET;
  }

  async putObject(input: PutObjectInput): Promise<void> {
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: input.key,
          Body: input.body,
          ContentType: input.contentType,
          ContentLength: input.contentLength,
        }),
      );
    } catch (error) {
      throw new ExternalServiceError(
        "Failed to upload object to storage",
        { key: input.key },
        error,
      );
    }
  }

  async getObjectStream(key: string): Promise<Readable> {
    try {
      const result = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
      if (!result.Body) {
        throw new NotFoundError("Stored object body is empty", { key });
      }
      return toNodeReadable(result.Body);
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof ExternalServiceError) {
        throw error;
      }
      if (isS3NotFoundError(error)) {
        throw new NotFoundError("Stored object not found", { key });
      }
      throw new ExternalServiceError("Failed to stream object from storage", { key }, error);
    }
  }

  async getObjectBuffer(key: string): Promise<Buffer> {
    try {
      const result = await this.client.send(
        new GetObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
      if (!result.Body) {
        throw new NotFoundError("Stored object body is empty", { key });
      }
      if (
        typeof result.Body === "object" &&
        result.Body !== null &&
        "transformToByteArray" in result.Body
      ) {
        const bytes = await (
          result.Body as { transformToByteArray: () => Promise<Uint8Array> }
        ).transformToByteArray();
        return Buffer.from(bytes);
      }

      const stream = toNodeReadable(result.Body);
      const chunks: Buffer[] = [];
      for await (const chunk of stream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
      }
      return Buffer.concat(chunks);
    } catch (error) {
      if (error instanceof NotFoundError || error instanceof ExternalServiceError) {
        throw error;
      }
      if (isS3NotFoundError(error)) {
        throw new NotFoundError("Stored object not found", { key });
      }
      throw new ExternalServiceError("Failed to read object from storage", { key }, error);
    }
  }

  async deleteObject(key: string): Promise<void> {
    try {
      await this.client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: key,
        }),
      );
    } catch (error) {
      throw new ExternalServiceError("Failed to delete object from storage", { key }, error);
    }
  }
}
