import { useState, useRef, useCallback, useEffect } from 'react';
import type { AudioChunk, VolumeDataPoint } from '../types';
import { addChunk, clearAllData, getAllChunksMeta, saveVolumeHistory, getVolumeHistory } from '../db';

interface UseAudioRecorderProps {
  silenceThreshold: number; // 0-100 from UI slider
  silenceDuration: number; // in milliseconds
}

const mapSliderToThreshold = (value: number) => {
  return (value / 100) * 50;
};

const VOLUME_SAMPLE_INTERVAL = 500; // ms

export const useAudioRecorder = ({ silenceThreshold, silenceDuration }: UseAudioRecorderProps) => {
  const [isRecording, setIsRecording] = useState(false);
  const [audioChunks, setAudioChunks] = useState<Omit<AudioChunk, 'blob' | 'url'>[]>([]);
  const [volumeHistory, setVolumeHistory] = useState<VolumeDataPoint[]>([]);
  const [timeDomainData, setTimeDomainData] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [totalDuration, setTotalDuration] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const silenceTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const totalDurationIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  
  const isSilentRef = useRef(false);
  const recordedChunksRef = useRef<Blob[]>([]);
  const chunkStartTimeRef = useRef<number>(0);
  const isRecordingRef = useRef(false);
  const lastVolumeSampleTimeRef = useRef(0);
  const localVolumeHistoryRef = useRef<VolumeDataPoint[]>([]);

  const settingsRef = useRef({ silenceThreshold, silenceDuration });

  useEffect(() => {
    settingsRef.current = { silenceThreshold, silenceDuration };
  }, [silenceThreshold, silenceDuration]);

  // Load existing data from DB on initial mount
  useEffect(() => {
    const loadExistingData = async () => {
      try {
        const [chunksMeta, history] = await Promise.all([getAllChunksMeta(), getVolumeHistory()]);
        setAudioChunks(chunksMeta);
        setVolumeHistory(history);
        if (chunksMeta.length > 0) {
            const lastTimestamp = history.length > 0 ? history[history.length - 1].timestamp : 0;
            const chunksDuration = chunksMeta.reduce((acc, c) => acc + c.duration, 0);
            setTotalDuration(Math.ceil(Math.max(lastTimestamp, chunksDuration)));
        }
      } catch (e) {
        console.error("Failed to load data from DB", e);
      }
    };
    loadExistingData();
  }, []);

  const cleanup = useCallback(() => {
    if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
    if (totalDurationIntervalRef.current) clearInterval(totalDurationIntervalRef.current);
    
    if (mediaRecorderRef.current?.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    mediaRecorderRef.current = null;

    audioContextRef.current?.close().catch(console.error);
    audioContextRef.current = null;
    
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    
    isRecordingRef.current = false;
    setIsRecording(false);
    setTimeDomainData(null);
  }, []);
  
  useEffect(() => {
    return cleanup;
  }, [cleanup]);

  const processAudioChunk = useCallback(async () => {
    if (recordedChunksRef.current.length === 0) return;

    const audioBlob = new Blob(recordedChunksRef.current, { type: 'audio/wav' });
    const duration = (Date.now() - chunkStartTimeRef.current) / 1000;
    
    const newChunk: AudioChunk = {
      id: crypto.randomUUID(),
      blob: audioBlob,
      duration: parseFloat(duration.toFixed(2)),
    };
    
    try {
      await addChunk(newChunk);
      setAudioChunks(prev => [...prev, { id: newChunk.id, duration: newChunk.duration }]);
    } catch (err) {
      console.error("Failed to save chunk to DB", err);
      setError("Could not save audio chunk. The database may be full or unavailable.");
    }

    recordedChunksRef.current = [];
  }, []);

  const startRecording = useCallback(async () => {
    setError(null);
    try {
      await clearAllData();
      setAudioChunks([]);
      setVolumeHistory([]);
      localVolumeHistoryRef.current = [];
      
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      mediaRecorderRef.current = new MediaRecorder(stream);
      isRecordingRef.current = true;
      setIsRecording(true);
      setTotalDuration(0);

      totalDurationIntervalRef.current = setInterval(() => {
        setTotalDuration(d => d + 1);
      }, 1000);

      mediaRecorderRef.current.ondataavailable = (event) => {
        if (event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      mediaRecorderRef.current.onstop = () => {
        processAudioChunk();
        if (isRecordingRef.current) {
          chunkStartTimeRef.current = Date.now();
          mediaRecorderRef.current?.start();
        }
      };
      
      chunkStartTimeRef.current = Date.now();
      mediaRecorderRef.current.start();

      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      const source = audioContextRef.current.createMediaStreamSource(stream);
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.minDecibels = -90;
      analyserRef.current.maxDecibels = -10;
      analyserRef.current.smoothingTimeConstant = 0.85;
      analyserRef.current.fftSize = 2048;
      source.connect(analyserRef.current);

      const freqBufferLength = analyserRef.current.frequencyBinCount;
      const freqDataArray = new Uint8Array(freqBufferLength);
      const timeDomainDataArray = new Uint8Array(analyserRef.current.fftSize);

      lastVolumeSampleTimeRef.current = Date.now();

      const analyseAudio = () => {
        if (!analyserRef.current || !isRecordingRef.current) {
          if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
          return;
        }

        analyserRef.current.getByteFrequencyData(freqDataArray);
        const average = freqDataArray.reduce((acc, val) => acc + val, 0) / freqBufferLength;
        
        analyserRef.current.getByteTimeDomainData(timeDomainDataArray);
        setTimeDomainData(new Uint8Array(timeDomainDataArray));

        const now = Date.now();
        if (now - lastVolumeSampleTimeRef.current > VOLUME_SAMPLE_INTERVAL) {
            const currentTotalDuration = totalDuration + (now - lastVolumeSampleTimeRef.current) / 1000;
            const newPoint: VolumeDataPoint = { timestamp: currentTotalDuration, volume: average };
            localVolumeHistoryRef.current.push(newPoint);
            setVolumeHistory(prev => [...prev, newPoint]);
            lastVolumeSampleTimeRef.current = now;
        }

        const threshold = mapSliderToThreshold(settingsRef.current.silenceThreshold);

        if (average < threshold) {
          if (!isSilentRef.current) {
            isSilentRef.current = true;
            silenceTimeoutRef.current = setTimeout(() => {
              if (mediaRecorderRef.current?.state === 'recording') {
                mediaRecorderRef.current.stop();
              }
            }, settingsRef.current.silenceDuration);
          }
        } else {
          if (isSilentRef.current) {
            isSilentRef.current = false;
            if (silenceTimeoutRef.current) clearTimeout(silenceTimeoutRef.current);
          }
        }
        animationFrameRef.current = requestAnimationFrame(analyseAudio);
      };
      analyseAudio();

    } catch (err) {
      console.error('Error accessing microphone:', err);
      setError('Microphone access denied. Please allow microphone access in your browser settings.');
      cleanup();
    }
  }, [cleanup, processAudioChunk, totalDuration]);

  const stopRecording = useCallback(async () => {
    isRecordingRef.current = false;
    setIsRecording(false);

    try {
        await saveVolumeHistory(localVolumeHistoryRef.current);
    } catch(err) {
        console.error("Failed to save volume history", err);
        setError("Could not save recording analysis data.");
    }
    
    // Final chunk processing
    if (mediaRecorderRef.current?.state === 'recording') {
        mediaRecorderRef.current.addEventListener('stop', () => {
            cleanup();
        }, { once: true });
        mediaRecorderRef.current.stop();
    } else {
        cleanup();
    }
  }, [cleanup]);

  const clearRecordings = useCallback(async () => {
    if (isRecording) return;
    try {
      await clearAllData();
      setAudioChunks([]);
      setVolumeHistory([]);
      localVolumeHistoryRef.current = [];
      setTotalDuration(0);
    } catch(err) {
      console.error("Failed to clear recordings", err);
      setError("Could not clear recordings.");
    }
  }, [isRecording]);

  return { isRecording, audioChunks, timeDomainData, startRecording, stopRecording, error, totalDuration, clearRecordings, volumeHistory };
};
