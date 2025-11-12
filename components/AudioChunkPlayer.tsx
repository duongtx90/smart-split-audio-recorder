import React, { useState, useEffect } from 'react';
import type { AudioChunk } from '../types';
import { getChunk } from '../db';

interface AudioChunkPlayerProps {
  chunk: Omit<AudioChunk, 'blob' | 'url'>;
  index: number;
}

const PlayIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6 mr-3 text-indigo-400">
        <path fillRule="evenodd" d="M4.5 5.653c0-1.426 1.529-2.33 2.779-1.643l11.54 6.647c1.295.742 1.295 2.545 0 3.286L7.279 20.99c-1.25.72-2.779-.217-2.779-1.643V5.653Z" clipRule="evenodd" />
    </svg>
);

const DownloadIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
        <path fillRule="evenodd" d="M12 2.25a.75.75 0 0 1 .75.75v11.69l3.22-3.22a.75.75 0 1 1 1.06 1.06l-4.5 4.5a.75.75 0 0 1-1.06 0l-4.5-4.5a.75.75 0 1 1 1.06-1.06l3.22 3.22V3a.75.75 0 0 1 .75-.75Zm-9 13.5a.75.75 0 0 1 .75.75v2.25a1.5 1.5 0 0 0 1.5 1.5h13.5a1.5 1.5 0 0 0 1.5-1.5V16.5a.75.75 0 0 1 1.5 0v2.25a3 3 0 0 1-3 3H5.25a3 3 0 0 1-3-3V16.5a.75.75 0 0 1 .75-.75Z" clipRule="evenodd" />
    </svg>
);

const AudioChunkPlayer: React.FC<AudioChunkPlayerProps> = ({ chunk, index }) => {
  const [audioUrl, setAudioUrl] = useState<string | undefined>();
  
  useEffect(() => {
    let url: string;
    const loadAudio = async () => {
        const fullChunk = await getChunk(chunk.id);
        if (fullChunk?.blob) {
            url = URL.createObjectURL(fullChunk.blob);
            setAudioUrl(url);
        }
    };
    loadAudio();
    return () => {
        if (url) {
            URL.revokeObjectURL(url);
        }
    };
  }, [chunk.id]);

  const handleDownload = async () => {
    const fullChunk = await getChunk(chunk.id);
    if (!fullChunk?.blob) return;

    const url = URL.createObjectURL(fullChunk.blob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = `chunk-${index + 1}.wav`;
    document.body.appendChild(a);
    a.click();
    URL.revokeObjectURL(url);
    a.remove();
  };

  return (
    <li className="bg-gray-800 p-4 rounded-lg flex flex-col sm:flex-row sm:items-center sm:justify-between shadow-md hover:bg-gray-700 transition-colors">
        <div className="flex items-center mb-3 sm:mb-0 flex-grow">
            <PlayIcon />
            <div>
                <p className="font-semibold text-white">Chunk {index + 1}</p>
                <p className="text-sm text-gray-400">{chunk.duration}s</p>
            </div>
        </div>
        <div className="flex items-center gap-4">
            <audio controls src={audioUrl} className="w-full sm:w-64 h-10 rounded-md" key={chunk.id}></audio>
            <button
              onClick={handleDownload}
              title="Download chunk"
              className="p-2 rounded-full bg-indigo-600 text-white hover:bg-indigo-500 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-800 focus:ring-indigo-500"
              aria-label={`Download chunk ${index + 1}`}
            >
              <DownloadIcon />
            </button>
        </div>
    </li>
  );
};

export default AudioChunkPlayer;