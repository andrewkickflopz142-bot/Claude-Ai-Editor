import React, { useState } from "react";
import {
  trimVideo, cutVideo, addTextOverlay, applyColorGrade,
  changeSpeed, changeAspectRatio, adjustAudio, pollJob, getOutputUrl,
} from "../api";
import { UploadedVideo, ColorPreset } from "../types";

interface Props {
  video: UploadedVideo;
  colorPresets: ColorPreset[];
  onJobDone: (outputUrl: string, jobId: string) => void;
}

type Tool = "trim" | "cut" | "text" | "color" | "speed" | "audio" | "ratio";

function usePollJob(onDone: (outputUrl: string, jobId: string) => void) {
  const startPolling = async (jobId: string) => {
    let attempts = 0;
    const max = 120;
    while (attempts < max) {
      await new Promise((r) => setTimeout(r, 2000));
      const job = await pollJob(jobId);
      if (job.status === "done") {
        onDone(getOutputUrl(jobId), jobId);
        return;
      }
      if (job.status === "error") {
        throw new Error(job.error || "Processing failed");
      }
      attempts++;
    }
    throw new Error("Processing timeout");
  };
  return startPolling;
}

export default function EditorPanel({ video, colorPresets, onJobDone }: Props) {
  const [tool, setTool] = useState<Tool>("trim");
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Trim
  const [trimStart, setTrimStart] = useState(0);
  const [trimEnd, setTrimEnd] = useState(Math.round(video.info.duration));

  // Cut
  const [cuts, setCuts] = useState<{ start: number; end: number }[]>([{ start: 0, end: 5 }]);

  // Text
  const [text, setText] = useState("Your Brand Name");
  const [textPos, setTextPos] = useState("bottom");
  const [textStyle, setTextStyle] = useState("minimal");
  const [fontSize, setFontSize] = useState(36);
  const [textColor, setTextColor] = useState("white");

  // Color
  const [colorPreset, setColorPreset] = useState("clean_corporate");

  // Speed
  const [speed, setSpeed] = useState(1.0);

  // Audio
  const [volume, setVolume] = useState(1.0);
  const [normalize, setNormalize] = useState(false);

  // Ratio
  const [ratio, setRatio] = useState("16:9");

  const startPolling = usePollJob(onJobDone);

  const run = async (fn: () => Promise<{ job_id: string }>) => {
    setProcessing(true);
    setError(null);
    setSuccess(null);
    try {
      const { job_id } = await fn();
      setSuccess(`Processing started... Job ID: ${job_id}`);
      await startPolling(job_id);
      setSuccess("✅ Done! Check the Export tab to download.");
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Operation failed");
    } finally {
      setProcessing(false);
    }
  };

  const TOOLS: { id: Tool; label: string; icon: string }[] = [
    { id: "trim", label: "Trim", icon: "✂️" },
    { id: "cut", label: "Cut / Remove", icon: "🔪" },
    { id: "text", label: "Text Overlay", icon: "✍️" },
    { id: "color", label: "Color Grade", icon: "🎨" },
    { id: "speed", label: "Speed", icon: "⚡" },
    { id: "audio", label: "Audio", icon: "🔊" },
    { id: "ratio", label: "Aspect Ratio", icon: "📐" },
  ];

  return (
    <div className="flex gap-4">
      {/* Sidebar tools */}
      <div className="w-36 flex-shrink-0 space-y-1">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTool(t.id)}
            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-lg text-sm transition-colors ${
              tool === t.id
                ? "bg-violet-600 text-white"
                : "bg-gray-800 text-gray-300 hover:bg-gray-700"
            }`}
          >
            <span>{t.icon}</span>
            <span className="font-medium">{t.label}</span>
          </button>
        ))}
      </div>

      {/* Tool UI */}
      <div className="flex-1 bg-gray-800 rounded-xl p-5">
        {tool === "trim" && (
          <div>
            <h3 className="text-white font-bold mb-4">✂️ Trim Video</h3>
            <p className="text-gray-400 text-sm mb-4">Keep only the section between start and end.</p>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="text-xs text-gray-400 block mb-1">Start (seconds)</label>
                <input type="number" min={0} max={video.info.duration} step={0.1}
                  value={trimStart} onChange={(e) => setTrimStart(parseFloat(e.target.value))}
                  className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500"
                />
              </div>
              <div>
                <label className="text-xs text-gray-400 block mb-1">End (seconds)</label>
                <input type="number" min={0} max={video.info.duration} step={0.1}
                  value={trimEnd} onChange={(e) => setTrimEnd(parseFloat(e.target.value))}
                  className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>
            <div className="text-sm text-gray-400 mb-4">
              Duration: {(trimEnd - trimStart).toFixed(1)}s of {video.info.duration.toFixed(1)}s total
            </div>
            <button onClick={() => run(() => trimVideo(video.video_id, trimStart, trimEnd))}
              disabled={processing}
              className="bg-violet-600 hover:bg-violet-500 disabled:bg-gray-600 text-white px-6 py-2.5 rounded-lg font-semibold text-sm transition-colors">
              {processing ? "Processing..." : "Apply Trim"}
            </button>
          </div>
        )}

        {tool === "cut" && (
          <div>
            <h3 className="text-white font-bold mb-4">🔪 Cut / Remove Segments</h3>
            <p className="text-gray-400 text-sm mb-4">Remove specific segments from the video (dead air, mistakes).</p>
            {cuts.map((cut, i) => (
              <div key={i} className="flex gap-3 items-center mb-3">
                <div>
                  <label className="text-xs text-gray-400 block mb-1">Remove from (s)</label>
                  <input type="number" min={0} step={0.1} value={cut.start}
                    onChange={(e) => {
                      const c = [...cuts]; c[i] = { ...c[i], start: parseFloat(e.target.value) }; setCuts(c);
                    }}
                    className="w-24 bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-400 block mb-1">To (s)</label>
                  <input type="number" min={0} step={0.1} value={cut.end}
                    onChange={(e) => {
                      const c = [...cuts]; c[i] = { ...c[i], end: parseFloat(e.target.value) }; setCuts(c);
                    }}
                    className="w-24 bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <button onClick={() => setCuts(cuts.filter((_, j) => j !== i))}
                  className="mt-5 text-red-400 hover:text-red-300 text-lg">×</button>
              </div>
            ))}
            <button onClick={() => setCuts([...cuts, { start: 0, end: 5 }])}
              className="text-violet-400 hover:text-violet-300 text-sm mb-4 block">+ Add segment</button>
            <button onClick={() => run(() => cutVideo(video.video_id, cuts))}
              disabled={processing}
              className="bg-violet-600 hover:bg-violet-500 disabled:bg-gray-600 text-white px-6 py-2.5 rounded-lg font-semibold text-sm transition-colors">
              {processing ? "Processing..." : "Remove Segments"}
            </button>
          </div>
        )}

        {tool === "text" && (
          <div>
            <h3 className="text-white font-bold mb-4">✍️ Text Overlay</h3>
            <div className="space-y-3 mb-4">
              <div>
                <label className="text-xs text-gray-400 block mb-1">Text</label>
                <input type="text" value={text} onChange={(e) => setText(e.target.value)}
                  className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-400 block mb-1">Position</label>
                  <select value={textPos} onChange={(e) => setTextPos(e.target.value)}
                    className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500">
                    <option value="bottom">Bottom Center</option>
                    <option value="top">Top Center</option>
                    <option value="center">Center</option>
                    <option value="bottom_left">Bottom Left</option>
                    <option value="bottom_right">Bottom Right</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-400 block mb-1">Style</label>
                  <select value={textStyle} onChange={(e) => setTextStyle(e.target.value)}
                    className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500">
                    <option value="minimal">Minimal</option>
                    <option value="minimal_lower_third">Lower Third</option>
                    <option value="bold_caption">Bold Caption</option>
                    <option value="cta_banner">CTA Banner</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-gray-400 block mb-1">Font size</label>
                  <input type="number" min={16} max={96} value={fontSize}
                    onChange={(e) => setFontSize(parseInt(e.target.value))}
                    className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-400 block mb-1">Color</label>
                  <select value={textColor} onChange={(e) => setTextColor(e.target.value)}
                    className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500">
                    <option value="white">White</option>
                    <option value="yellow">Yellow</option>
                    <option value="black">Black</option>
                    <option value="red">Red</option>
                  </select>
                </div>
              </div>
            </div>
            <button onClick={() => run(() => addTextOverlay(video.video_id, text, textPos, textStyle, fontSize, textColor))}
              disabled={processing}
              className="bg-violet-600 hover:bg-violet-500 disabled:bg-gray-600 text-white px-6 py-2.5 rounded-lg font-semibold text-sm transition-colors">
              {processing ? "Processing..." : "Add Text Overlay"}
            </button>
          </div>
        )}

        {tool === "color" && (
          <div>
            <h3 className="text-white font-bold mb-4">🎨 Color Grade</h3>
            <div className="grid grid-cols-2 gap-3 mb-4">
              {colorPresets.map((p) => (
                <div key={p.id}
                  onClick={() => setColorPreset(p.id)}
                  className={`p-3 rounded-lg border-2 cursor-pointer transition-colors ${
                    colorPreset === p.id ? "border-violet-500 bg-violet-500/10" : "border-gray-700 bg-gray-700 hover:border-gray-500"
                  }`}>
                  <div className="text-white font-medium text-sm">{p.name}</div>
                  <div className="text-gray-400 text-xs mt-0.5">{p.description}</div>
                </div>
              ))}
            </div>
            <button onClick={() => run(() => applyColorGrade(video.video_id, colorPreset))}
              disabled={processing}
              className="bg-violet-600 hover:bg-violet-500 disabled:bg-gray-600 text-white px-6 py-2.5 rounded-lg font-semibold text-sm transition-colors">
              {processing ? "Processing..." : "Apply Color Grade"}
            </button>
          </div>
        )}

        {tool === "speed" && (
          <div>
            <h3 className="text-white font-bold mb-4">⚡ Playback Speed</h3>
            <div className="mb-4">
              <label className="text-xs text-gray-400 block mb-2">Speed: {speed}x</label>
              <input type="range" min={0.25} max={4} step={0.25} value={speed}
                onChange={(e) => setSpeed(parseFloat(e.target.value))}
                className="w-full accent-violet-500"
              />
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>0.25x (slow)</span><span>1x (normal)</span><span>4x (fast)</span>
              </div>
            </div>
            <div className="flex gap-2 mb-4">
              {[0.25, 0.5, 0.75, 1, 1.5, 2, 4].map((s) => (
                <button key={s} onClick={() => setSpeed(s)}
                  className={`px-3 py-1 rounded-full text-xs transition-colors ${speed === s ? "bg-violet-600 text-white" : "bg-gray-700 text-gray-300 hover:bg-gray-600"}`}>
                  {s}x
                </button>
              ))}
            </div>
            <button onClick={() => run(() => changeSpeed(video.video_id, speed))}
              disabled={processing}
              className="bg-violet-600 hover:bg-violet-500 disabled:bg-gray-600 text-white px-6 py-2.5 rounded-lg font-semibold text-sm transition-colors">
              {processing ? "Processing..." : "Change Speed"}
            </button>
          </div>
        )}

        {tool === "audio" && (
          <div>
            <h3 className="text-white font-bold mb-4">🔊 Audio Adjustment</h3>
            <div className="mb-4">
              <label className="text-xs text-gray-400 block mb-2">Volume: {Math.round(volume * 100)}%</label>
              <input type="range" min={0} max={3} step={0.05} value={volume}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="w-full accent-violet-500"
              />
            </div>
            <label className="flex items-center gap-3 mb-4 cursor-pointer">
              <input type="checkbox" checked={normalize} onChange={(e) => setNormalize(e.target.checked)}
                className="w-4 h-4 accent-violet-500"
              />
              <div>
                <span className="text-white text-sm">Normalize audio</span>
                <span className="text-gray-400 text-xs block">Balance levels for consistent loudness</span>
              </div>
            </label>
            <button onClick={() => run(() => adjustAudio(video.video_id, volume, normalize))}
              disabled={processing}
              className="bg-violet-600 hover:bg-violet-500 disabled:bg-gray-600 text-white px-6 py-2.5 rounded-lg font-semibold text-sm transition-colors">
              {processing ? "Processing..." : "Apply Audio Settings"}
            </button>
          </div>
        )}

        {tool === "ratio" && (
          <div>
            <h3 className="text-white font-bold mb-4">📐 Aspect Ratio</h3>
            <div className="grid grid-cols-2 gap-3 mb-4">
              {[
                { r: "16:9", label: "16:9 Landscape", desc: "YouTube, Desktop", icon: "🖥️" },
                { r: "9:16", label: "9:16 Vertical", desc: "TikTok, Instagram Reels", icon: "📱" },
                { r: "1:1", label: "1:1 Square", desc: "Instagram Feed", icon: "⬜" },
                { r: "4:5", label: "4:5 Portrait", desc: "Instagram Portrait", icon: "📄" },
              ].map(({ r, label, desc, icon }) => (
                <div key={r} onClick={() => setRatio(r)}
                  className={`p-3 rounded-lg border-2 cursor-pointer transition-colors ${
                    ratio === r ? "border-violet-500 bg-violet-500/10" : "border-gray-700 bg-gray-700 hover:border-gray-500"
                  }`}>
                  <div className="text-2xl mb-1">{icon}</div>
                  <div className="text-white font-medium text-sm">{label}</div>
                  <div className="text-gray-400 text-xs">{desc}</div>
                </div>
              ))}
            </div>
            <button onClick={() => run(() => changeAspectRatio(video.video_id, ratio))}
              disabled={processing}
              className="bg-violet-600 hover:bg-violet-500 disabled:bg-gray-600 text-white px-6 py-2.5 rounded-lg font-semibold text-sm transition-colors">
              {processing ? "Processing..." : "Change Aspect Ratio"}
            </button>
          </div>
        )}

        {/* Status */}
        {error && (
          <div className="mt-4 bg-red-500/20 border border-red-500/50 text-red-300 rounded-lg px-4 py-3 text-sm">
            ❌ {error}
          </div>
        )}
        {success && (
          <div className="mt-4 bg-green-500/20 border border-green-500/50 text-green-300 rounded-lg px-4 py-3 text-sm">
            {success}
          </div>
        )}
      </div>
    </div>
  );
}
