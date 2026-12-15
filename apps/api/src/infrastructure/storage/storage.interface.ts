import type { Readable } from "node:stream";

export interface PutObjectInput {
  key: string;
  body: Buffer | Readable;
  contentType: string;
  contentLength?: number;
}

export interface StorageProvider {
  putObject(input: PutObjectInput): Promise<void>;
  getObjectStream(key: string): Promise<Readable>;
  getObjectBuffer(key: string): Promise<Buffer>;
  deleteObject(key: string): Promise<void>;
}
