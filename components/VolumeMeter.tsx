import React from 'react';

interface VolumeMeterProps {
  volume: number; // A value between 0 and 1
}

const VolumeMeter: React.FC<VolumeMeterProps> = ({ volume }) => {
  const width = `${Math.min(100, Math.floor(volume * 100 * 2))}%`; // Scale for better visibility
  const color = volume > 0.3 ? 'bg-red-500' : volume > 0.1 ? 'bg-yellow-500' : 'bg-green-500';

  return (
    <div className="w-full h-4 bg-gray-700 rounded-full overflow-hidden my-4">
      <div
        className={`h-full rounded-full transition-all duration-75 ease-linear ${color}`}
        style={{ width }}
      ></div>
    </div>
  );
};

export default VolumeMeter;
