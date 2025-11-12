import type { AudioChunk, VolumeDataPoint } from './types';

const DB_NAME = 'SmartAudioRecorderDB';
const AUDIO_STORE_NAME = 'audioChunks';
const VOLUME_HISTORY_STORE_NAME = 'volumeHistory';
const DB_VERSION = 2; // Incremented version for new object store

let db: IDBDatabase;

const openDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    if (db) {
      return resolve(db);
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      console.error('IndexedDB error:', request.error);
      reject('Error opening database.');
    };

    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };

    request.onupgradeneeded = (event) => {
      const dbInstance = (event.target as IDBOpenDBRequest).result;
      if (!dbInstance.objectStoreNames.contains(AUDIO_STORE_NAME)) {
        dbInstance.createObjectStore(AUDIO_STORE_NAME, { keyPath: 'id' });
      }
      if (!dbInstance.objectStoreNames.contains(VOLUME_HISTORY_STORE_NAME)) {
        dbInstance.createObjectStore(VOLUME_HISTORY_STORE_NAME, { keyPath: 'id' });
      }
    };
  });
};

// Audio Chunk Functions
export const addChunk = async (chunk: AudioChunk): Promise<string> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(AUDIO_STORE_NAME, 'readwrite');
    const store = transaction.objectStore(AUDIO_STORE_NAME);
    const request = store.put(chunk);
    request.onsuccess = () => resolve(request.result as string);
    request.onerror = () => reject(request.error);
  });
};

export const getChunk = async (id: string): Promise<AudioChunk | undefined> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(AUDIO_STORE_NAME, 'readonly');
    const store = transaction.objectStore(AUDIO_STORE_NAME);
    const request = store.get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

export const getAllChunksMeta = async (): Promise<Omit<AudioChunk, 'blob'>[]> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(AUDIO_STORE_NAME, 'readonly');
      const store = transaction.objectStore(AUDIO_STORE_NAME);
      const request = store.getAll();
  
      request.onsuccess = () => {
        const chunksWithBlobs = request.result as AudioChunk[];
        const chunksMeta = chunksWithBlobs.map(({ id, duration }) => ({ id, duration }));
        resolve(chunksMeta);
      };
      request.onerror = () => reject(request.error);
    });
};

export const getAllChunks = async (): Promise<AudioChunk[]> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(AUDIO_STORE_NAME, 'readonly');
      const store = transaction.objectStore(AUDIO_STORE_NAME);
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
};

// Volume History Functions
const VOLUME_HISTORY_ID = 'current_session';

export const saveVolumeHistory = async (history: VolumeDataPoint[]): Promise<string> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(VOLUME_HISTORY_STORE_NAME, 'readwrite');
      const store = transaction.objectStore(VOLUME_HISTORY_STORE_NAME);
      const request = store.put({ id: VOLUME_HISTORY_ID, history });
      request.onsuccess = () => resolve(request.result as string);
      request.onerror = () => reject(request.error);
    });
};

export const getVolumeHistory = async (): Promise<VolumeDataPoint[]> => {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(VOLUME_HISTORY_STORE_NAME, 'readonly');
      const store = transaction.objectStore(VOLUME_HISTORY_STORE_NAME);
      const request = store.get(VOLUME_HISTORY_ID);
      request.onsuccess = () => resolve(request.result?.history || []);
      request.onerror = () => reject(request.error);
    });
};


// General Functions
export const clearAllData = async (): Promise<void> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([AUDIO_STORE_NAME, VOLUME_HISTORY_STORE_NAME], 'readwrite');
    const audioStore = transaction.objectStore(AUDIO_STORE_NAME);
    const volumeStore = transaction.objectStore(VOLUME_HISTORY_STORE_NAME);
    
    const audioClearReq = audioStore.clear();
    const volumeClearReq = volumeStore.clear();

    let completed = 0;
    const checkCompletion = () => {
        completed++;
        if (completed === 2) {
            resolve();
        }
    }
    
    audioClearReq.onsuccess = checkCompletion;
    volumeClearReq.onsuccess = checkCompletion;

    audioClearReq.onerror = () => reject(audioClearReq.error);
    volumeClearReq.onerror = () => reject(volumeClearReq.error);
  });
};
