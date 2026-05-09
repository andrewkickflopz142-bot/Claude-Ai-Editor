import React, { useState } from "react";
import { SoundEffect } from "../types";

interface Props {
  soundEffects: SoundEffect[];
  onAddSound: (sound: SoundEffect, timestamp: number) => void;
}

const CATEGORIES = ["All", "Transitions", "UI", "Cinematic", "Crowd", "Business"];

export default function SoundsPanel({ soundEffects, onAddSound }: Props) {
  const [category, setCategory] = useState("All");
  const [timestamp, setTimestamp] = useState(0);
  const [added, setAdded] = useState<string | null>(null);

  const filtered = soundEffects.filter(
    (s) => category === "All" || s.category === category
  );

  const handleAdd = (sound: SoundEffect) => {
    onAddSound(sound, timestamp);
    setAdded(sound.id);
    setTimeout(() => setAdded(null), 2000);
  };

  return (
    <div className="space-y-4">
      <div className="bg-gray-800 rounded-xl p-4">
        <h3 className="text-white font-bold mb-3">🔊 Sound Effects Library</h3>
        <p className="text-gray-400 text-sm mb-4">
          Add professional sound effects to your video at any timestamp.
        </p>

        <div className="flex gap-3 items-center mb-4">
          <div className="flex-1">
            <label className="text-xs text-gray-400 block mb-1">Insert at (seconds)</label>
            <input
              type="number"
              min={0}
              step={0.1}
              value={timestamp}
              onChange={(e) => setTimestamp(parseFloat(e.target.value))}
              className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500"
            />
          </div>
        </div>

        <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap font-medium transition-colors ${
                category === cat
                  ? "bg-violet-600 text-white"
                  : "bg-gray-700 text-gray-300 hover:bg-gray-600"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-2">
          {filtered.map((sfx) => (
            <button
              key={sfx.id}
              onClick={() => handleAdd(sfx)}
              className={`
                flex items-center gap-3 p-3 rounded-lg border transition-all text-left
                ${added === sfx.id
                  ? "border-green-500 bg-green-500/10"
                  : "border-gray-700 bg-gray-700 hover:border-violet-500 hover:bg-gray-600"}
              `}
            >
              <span className="text-2xl">{sfx.emoji}</span>
              <div className="flex-1 min-w-0">
                <div className="text-white text-sm font-medium truncate">
                  {added === sfx.id ? "✅ Added!" : sfx.name}
                </div>
                <div className="text-gray-400 text-xs">{sfx.duration}s · {sfx.category}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-gray-800 rounded-xl p-4">
        <h3 className="text-white font-semibold mb-3">🎵 Background Music Moods</h3>
        <div className="grid grid-cols-2 gap-2">
          {[
            { mood: "corporate_upbeat", label: "Corporate Upbeat", icon: "💼" },
            { mood: "energetic", label: "High Energy", icon: "⚡" },
            { mood: "motivational", label: "Motivational", icon: "💪" },
            { mood: "cinematic_build", label: "Cinematic Build", icon: "🎬" },
            { mood: "upbeat_casual", label: "Upbeat Casual", icon: "😊" },
            { mood: "subtle_background", label: "Subtle BG", icon: "🎼" },
          ].map((m) => (
            <div key={m.mood}
              className="flex items-center gap-3 p-3 bg-gray-700 hover:bg-gray-600 rounded-lg cursor-pointer transition-colors border border-gray-600 hover:border-violet-500">
              <span className="text-xl">{m.icon}</span>
              <div>
                <div className="text-white text-sm font-medium">{m.label}</div>
                <div className="text-gray-400 text-xs">Royalty-free · Auto-ducking</div>
              </div>
            </div>
          ))}
        </div>
        <p className="text-gray-500 text-xs mt-3 text-center">
          Background music is applied automatically via templates. Individual track upload coming soon.
        </p>
      </div>
    </div>
  );
}
