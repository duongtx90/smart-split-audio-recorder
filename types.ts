export interface AudioChunk {
  id: string;
  blob?: Blob;
  url?: string;
  duration: number; // in seconds
}