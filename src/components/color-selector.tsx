"use client";

import { useState } from "react";

const PRESET_COLORS = [
  "#ffffff",
  "#000000",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#3b82f6",
  "#a855f7",
];

const HEX_COLOR_REGEX = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;

interface ColorSelectorProps {
  title: string;
  color: string;
  onChange: (color: string) => void;
}

export function ColorSelector({ title, color, onChange }: ColorSelectorProps) {
  const [hexInput, setHexInput] = useState(color);
  const [lastColor, setLastColor] = useState(color);

  // Sync the text field when the color changes from outside (swatches/picker)
  if (color !== lastColor) {
    setLastColor(color);
    setHexInput(color);
  }

  const handleHexInput = (value: string) => {
    setHexInput(value);
    if (HEX_COLOR_REGEX.test(value)) {
      onChange(value.toLowerCase());
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <span className="text-sm text-white/60">{title}</span>
      <div className="flex items-center gap-2 rounded-lg bg-white/5 p-2">
        {PRESET_COLORS.map((preset) => (
          <button
            key={preset}
            title={preset}
            onClick={() => onChange(preset)}
            style={{ backgroundColor: preset }}
            className={`h-6 w-6 rounded-full border border-white/30 transition-transform hover:scale-110 ${
              color.toLowerCase() === preset ? "ring-2 ring-blue-500" : ""
            }`}
          />
        ))}
        <label
          title="Pick a custom color"
          className="relative h-6 w-6 cursor-pointer rounded-full border border-white/30 bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)] transition-transform hover:scale-110"
        >
          <input
            type="color"
            value={HEX_COLOR_REGEX.test(color) ? color : "#ffffff"}
            onChange={(e) => onChange(e.target.value)}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        </label>
      </div>
      <input
        type="text"
        value={hexInput}
        onChange={(e) => handleHexInput(e.target.value)}
        spellCheck={false}
        className="w-24 rounded-lg bg-white/5 px-3 py-1.5 text-center text-sm text-white"
        placeholder="#ffffff"
      />
    </div>
  );
}
