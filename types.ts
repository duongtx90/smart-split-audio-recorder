export interface AudioChunk {
  id: string;
  blob?: Blob;
  url?: string;
  duration: number; // in seconds
}

export interface VolumeDataPoint {
  timestamp: number;
  volume: number;
}
