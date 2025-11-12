import React, { useState } from 'react';
import { useAudioRecorder } from './hooks/useAudioRecorder';
import AudioChunkPlayer from './components/AudioChunkPlayer';
import AudioWaveform from './components/AudioWaveform';
import SettingsSlider from './components/SettingsSlider';
import VolumeHistoryChart from './components/VolumeHistoryChart';
import { getAllChunks } from './db';

const RecordIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6 mr-2">
    <path d="M12 18.75a6.75 6.75 0 1 0 0-13.5 6.75 6.75 0 0 0 0 13.5Z" />
  </svg>
);

const StopIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6 mr-2">
    <path fillRule="evenodd" d="M4.5 7.5a3 3 0 0 1 3-3h9a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3v-9Z" clipRule="evenodd" />
  </svg>
);

const DownloadIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-5 h-5 mr-2">
        <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z" />
        <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
    </svg>
);


const formatDuration = (seconds: number) => {
  const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
};

function App() {
  const [silenceThreshold, setSilenceThreshold] = useState(5); // 0-100 scale
  const [silenceDuration, setSilenceDuration] = useState(2000); // in ms

  const { 
      isRecording, 
      audioChunks, 
      timeDomainData, 
      startRecording, 
      stopRecording, 
      error, 
      totalDuration, 
      clearRecordings, 
      volumeHistory 
  } = useAudioRecorder({
    silenceThreshold,
    silenceDuration,
  });

  const getStatusMessage = () => {
    if (error) return "Error";
    if (isRecording) return "Recording...";
    return "Ready to Record";
  };
  
  const statusColor = error ? "text-red-400" : isRecording ? "text-green-400" : "text-indigo-400";

  const handleDownloadAll = async () => {
    const allChunks = await getAllChunks();
    if (allChunks.length === 0) return;

    const combinedBlob = new Blob(
        allChunks.map(chunk => chunk.blob!).filter(Boolean), 
        { type: 'audio/wav' }
    );

    const url = URL.createObjectURL(combinedBlob);
    const a = document.createElement('a');
    a.style.display = 'none';
    a.href = url;
    a.download = `full-recording-${new Date().toISOString()}.wav`;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();
  };

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100 flex flex-col items-center p-4 font-sans">
      <main className="w-full max-w-3xl mx-auto space-y-8">
        <header className="text-center py-6">
          <h1 className="text-4xl sm:text-5xl font-bold bg-gradient-to-r from-indigo-400 to-purple-500 text-transparent bg-clip-text">
            Smart Audio Recorder
          </h1>
          <p className="text-gray-400 mt-2">Automatically splits long recordings by detecting silence.</p>
        </header>

        <div className="bg-gray-800/50 backdrop-blur-sm p-6 rounded-2xl shadow-2xl border border-gray-700 space-y-6">
          <div className="flex items-center justify-between">
              <h2 className={`text-lg font-medium ${statusColor}`}>{getStatusMessage()}</h2>
              <div className="flex items-center gap-3">
                {isRecording && <div className="w-3 h-3 rounded-full bg-red-500 animate-pulse"></div>}
                <span className="font-mono text-lg text-indigo-400">{formatDuration(totalDuration)}</span>
              </div>
          </div>
          
          {error && <p className="text-red-400 bg-red-900/50 p-3 rounded-md text-sm">{error}</p>}

          <AudioWaveform timeDomainData={timeDomainData} isRecording={isRecording} />

          <button
            onClick={isRecording ? stopRecording : startRecording}
            className={`w-full flex items-center justify-center py-4 px-6 rounded-xl text-lg font-semibold transition-all duration-300 focus:outline-none focus:ring-4 ${
              isRecording 
              ? 'bg-red-600 hover:bg-red-700 text-white focus:ring-red-500/50' 
              : 'bg-indigo-600 hover:bg-indigo-700 text-white focus:ring-indigo-500/50'
            }`}
          >
            {isRecording ? <><StopIcon /> Stop Recording</> : <><RecordIcon /> Start New Recording</>}
          </button>
        </div>
        
        <div className="bg-gray-800/50 backdrop-blur-sm p-6 rounded-2xl shadow-2xl border border-gray-700 space-y-6">
           <h3 className="text-xl font-semibold text-white">Settings</h3>
           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
             <SettingsSlider 
                label="Silence Threshold"
                value={silenceThreshold}
                onChange={setSilenceThreshold}
                min={1}
                max={50}
                step={1}
                unit="%"
             />
             <SettingsSlider 
                label="Silence Duration"
                value={silenceDuration}
                onChange={setSilenceDuration}
                min={500}
                max={5000}
                step={100}
                unit="ms"
             />
           </div>
        </div>

        {audioChunks.length > 0 && (
          <div className="space-y-4">
            <div className="bg-gray-800/50 backdrop-blur-sm p-6 rounded-2xl shadow-2xl border border-gray-700">
                <VolumeHistoryChart 
                    volumeHistory={volumeHistory}
                    chunks={audioChunks} 
                    totalDuration={totalDuration} 
                />
            </div>
            <div className="flex flex-col sm:flex-row justify-between items-center mt-8 gap-4">
                <h3 className="text-2xl font-semibold text-white text-center">Recorded Chunks</h3>
                {!isRecording && (
                    <div className="flex gap-2">
                        <button
                            onClick={handleDownloadAll}
                            className="flex items-center justify-center py-2 px-4 rounded-lg text-sm font-semibold bg-green-600 hover:bg-green-700 text-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-green-500 transition-colors"
                        >
                            <DownloadIcon /> Download All
                        </button>
                         <button
                            onClick={clearRecordings}
                            className="py-2 px-4 rounded-lg text-sm font-semibold bg-gray-600 hover:bg-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-gray-900 focus:ring-gray-500 transition-colors"
                        >
                            Clear
                        </button>
                    </div>
                )}
            </div>
            <ul className="space-y-3">
              {audioChunks.map((chunk, index) => (
                <AudioChunkPlayer key={chunk.id} chunk={chunk} index={index} />
              ))}
            </ul>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
