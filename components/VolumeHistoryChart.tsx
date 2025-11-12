import React from 'react';
import type { AudioChunk, VolumeDataPoint } from '../types';
import {
  ResponsiveContainer,
  LineChart,
  XAxis,
  YAxis,
  Tooltip,
  Line,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';

interface VolumeHistoryChartProps {
  chunks: Omit<AudioChunk, 'blob' | 'url'>[];
  volumeHistory: VolumeDataPoint[];
  totalDuration: number;
}

const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
    const secs = Math.floor(seconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
};

const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="p-2 bg-gray-900 text-white text-xs rounded shadow-lg border border-gray-700">
          <p>Time: {formatDuration(label)}</p>
          <p className="text-indigo-400">{`Volume: ${payload[0].value.toFixed(2)}`}</p>
        </div>
      );
    }
    return null;
};

const VolumeHistoryChart: React.FC<VolumeHistoryChartProps> = ({ chunks, volumeHistory, totalDuration }) => {
  if (volumeHistory.length < 2) {
    return (
        <div className="w-full py-4 text-center text-gray-500">
            <h4 className="text-lg font-semibold text-gray-300 mb-3">Session Analysis</h4>
            <p>Record for a few seconds to see the volume history chart.</p>
        </div>
    );
  }

  let cumulativeDuration = 0;
  const chunkMarkers = chunks.map((chunk, index) => {
    cumulativeDuration += chunk.duration;
    if (index === chunks.length - 1 && cumulativeDuration >= totalDuration) {
        return null;
    }
    return (
        <ReferenceLine 
            key={`chunk-marker-${index}`} 
            x={cumulativeDuration} 
            stroke="#f472b6" 
            strokeDasharray="3 3"
        >
             <YAxis label={`Chunk ${index + 2}`} />
        </ReferenceLine>
    );
  }).filter(Boolean);

  return (
    <div className="w-full py-4">
        <h4 className="text-lg font-semibold text-gray-300 mb-3 text-center">Session Analysis</h4>
        <div className="w-full h-48 mt-4">
            <ResponsiveContainer width="100%" height="100%">
                <LineChart
                    data={volumeHistory}
                    margin={{
                        top: 5,
                        right: 30,
                        left: 0,
                        bottom: 20,
                    }}
                >
                    <CartesianGrid strokeDasharray="3 3" stroke="#4a5568" />
                    <XAxis 
                        dataKey="timestamp" 
                        type="number"
                        domain={[0, Math.ceil(totalDuration)]}
                        tickFormatter={formatDuration}
                        stroke="#9ca3af"
                        label={{ value: 'Time', position: 'insideBottom', offset: -10, fill: '#9ca3af', fontSize: 12 }}
                    />
                    <YAxis 
                        dataKey="volume" 
                        type="number" 
                        domain={[0, 'dataMax + 10']} 
                        stroke="#9ca3af"
                        label={{ value: 'Volume', angle: -90, position: 'insideLeft', fill: '#9ca3af', fontSize: 12, dx: 10 }}
                    />
                    <Tooltip 
                        cursor={{ strokeDasharray: '3 3' }}
                        content={<CustomTooltip />}
                    />
                    <Line 
                        type="monotone" 
                        dataKey="volume" 
                        stroke="#818cf8" 
                        strokeWidth={2} 
                        dot={false}
                    />
                    {chunkMarkers}
                </LineChart>
            </ResponsiveContainer>
        </div>
    </div>
  );
};

export default VolumeHistoryChart;
