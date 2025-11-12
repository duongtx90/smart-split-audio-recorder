import React from 'react';

interface SettingsSliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step: number;
  unit: string;
}

const SettingsSlider: React.FC<SettingsSliderProps> = ({ label, value, onChange, min, max, step, unit }) => {
  return (
    <div className="w-full">
      <label className="flex justify-between items-center text-sm text-gray-400 mb-2">
        <span>{label}</span>
        <span className="font-semibold text-indigo-400">{value}{unit}</span>
      </label>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-indigo-500"
      />
    </div>
  );
};

export default SettingsSlider;
