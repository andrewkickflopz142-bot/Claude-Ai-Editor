import React, { useRef, useState, useEffect } from "react";
import { UploadedVideo } from "../types";

interface Props {
  video: UploadedVideo;
  outputUrl?: string;
  onTimeUpdate?: (time: number) => void;
  onDurationChange?: (duration: number) => void;
}

function formatTime(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

export default function VideoPreview({ video, outputUrl, onTimeUpdate, onDurationChange }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(video.info.duration || 0);
  const [volume, setVolume] = useState(1);
  const [showOutput, setShowOutput] = useState(false);

  const src = showOutput && outputUrl ? outputUrl : `http://localhost:8000/video/${video.video_id}`;

  useEffect(() => {
    if (outputUrl) setShowOutput(true);
  }, [outputUrl]);

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (playing) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
    setPlaying(!playing);
  };

  const seek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const t = parseFloat(e.target.value);
    if (videoRef.current) videoRef.current.currentTime = t;
    setCurrentTime(t);
  };

  return (
    <div className="bg-gray-900 rounded-xl overflow-hidden">
      {/* Video */}
      <div className="relative bg-black aspect-video flex items-center justify-center">
        <video
          ref={videoRef}
          src={src}
          className="w-full h-full object-contain"
          onTimeUpdate={(e) => {
            const t = e.currentTarget.currentTime;
            setCurrentTime(t);
            onTimeUpdate?.(t);
          }}
          onDurationChange={(e) => {
            const d = e.currentTarget.duration;
            setDuration(d);
            onDurationChange?.(d);
          }}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
        {!playing && (
          <button
            onClick={togglePlay}
            className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/20 transition-colors"
          >
            <div className="w-16 h-16 bg-white/90 rounded-full flex items-center justify-center shadow-xl">
              <span className="text-2xl ml-1">▶</span>
            </div>
          </button>
        )}
      </div>

      {/* Controls */}
      <div className="p-3 bg-gray-800">
        {/* Seek bar */}
        <input
          type="range"
          min={0}
          max={duration}
          step={0.1}
          value={currentTime}
          onChange={seek}
          className="w-full accent-violet-500 mb-3 cursor-pointer"
        />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={togglePlay}
              className="w-8 h-8 bg-violet-600 hover:bg-violet-500 rounded-full flex items-center justify-center text-sm transition-colors"
            >
              {playing ? "⏸" : "▶"}
            </button>
            <span className="text-gray-300 text-sm font-mono">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center gap-3">
            {outputUrl && (
              <div className="flex bg-gray-700 rounded-lg p-0.5">
                <button
                  onClick={() => setShowOutput(false)}
                  className={`px-2 py-0.5 rounded text-xs transition-colors ${!showOutput ? "bg-violet-600 text-white" : "text-gray-400 hover:text-white"}`}
                >
                  Original
                </button>
                <button
                  onClick={() => setShowOutput(true)}
                  className={`px-2 py-0.5 rounded text-xs transition-colors ${showOutput ? "bg-violet-600 text-white" : "text-gray-400 hover:text-white"}`}
                >
                  Edited
                </button>
              </div>
            )}
            <div className="flex items-center gap-1">
              <span className="text-gray-400 text-xs">🔊</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  setVolume(v);
                  if (videoRef.current) videoRef.current.volume = v;
                }}
                className="w-16 accent-violet-500 cursor-pointer"
              />
            </div>
          </div>
        </div>
      </div>

      {/* File info */}
      <div className="px-3 pb-3 flex gap-4 text-xs text-gray-500">
        <span>{video.filename}</span>
        <span>·</span>
        <span>{video.info.width}×{video.info.height}</span>
        <span>·</span>
        <span>{formatTime(video.info.duration)}</span>
        <span>·</span>
        <span>{video.info.fps?.toFixed(0) || 30}fps</span>
        {video.info.has_audio && <><span>·</span><span>🔊 Audio</span></>}
      </div>
    </div>
  );
}
