import React, { useRef, useEffect } from 'react';

interface AudioWaveformProps {
  timeDomainData: Uint8Array | null;
  isRecording: boolean;
}

const AudioWaveform: React.FC<AudioWaveformProps> = ({ timeDomainData, isRecording }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Handle high-DPI displays
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
    }
    
    // Scale context to match DPI, clearing any previous transforms
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const { width, height } = rect;

    // Clear canvas before drawing
    ctx.clearRect(0, 0, width, height);
    
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#818cf8'; // indigo-400

    // Draw the center line
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    ctx.stroke();

    if (isRecording && timeDomainData) {
      const bufferLength = timeDomainData.length;
      const sliceWidth = width / bufferLength;
      let x = 0;

      ctx.beginPath();

      for (let i = 0; i < bufferLength; i++) {
        // timeDomainData values are 0-255, with 128 being silence (the zero-crossing)
        const v = (timeDomainData[i] - 128) / 128.0; // normalize to a range of -1 to 1
        const y = (height / 2) + (v * height / 2);

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        x += sliceWidth;
      }

      ctx.stroke();
    }
  }, [timeDomainData, isRecording]);

  return <canvas ref={canvasRef} className="w-full h-24 rounded-lg bg-gray-700/50" />;
};

export default AudioWaveform;
