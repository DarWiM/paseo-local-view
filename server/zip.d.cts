// Public subset used by Lobi. Paseo resolves even type imports during installation.
export interface Entry {
  fileName: string;
  compressedSize: number;
  uncompressedSize: number;
  crc32: number;
  compressionMethod: number;
  externalFileAttributes: number;
  isEncrypted(): boolean;
}
export interface ZipFile {
  entryCount: number;
  eachEntry(): AsyncIterable<Entry>;
  openReadStreamPromise(entry: Entry): Promise<import("node:stream").Readable>;
  close(): void;
}
export function openPromise(path: string, options: {autoClose: boolean;strictFileNames?:boolean}): Promise<ZipFile>;
export function zipSync(parts: Record<string, Uint8Array>, options:{level:1}): Uint8Array;
