import React, { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { uploadVideo } from "../api";
import { UploadedVideo } from "../types";

interface Props {
  onUpload: (video: UploadedVideo) => void;
}

export default function DropZone({ onUpload }: Props) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);

  const onDrop = useCallback(
    async (files: File[]) => {
      const file = files[0];
      if (!file) return;
      setUploading(true);
      setError(null);
      setProgress(10);

      try {
        const interval = setInterval(() => {
          setProgress((p) => Math.min(p + 8, 85));
        }, 300);

        const result = await uploadVideo(file);
        clearInterval(interval);
        setProgress(100);
        setTimeout(() => {
          setUploading(false);
          onUpload(result);
        }, 400);
      } catch (err: unknown) {
        setError("Upload failed. Make sure the backend is running.");
        setUploading(false);
        setProgress(0);
      }
    },
    [onUpload]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "video/*": [".mp4", ".mov", ".avi", ".mkv", ".webm"] },
    maxFiles: 1,
    disabled: uploading,
  });

  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] p-8">
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-black text-white mb-3 tracking-tight">
          Claude AI Video Editor
        </h1>
        <p className="text-gray-400 text-lg max-w-xl">
          Drop your footage. Pick a template or prompt. Download a polished, agency-quality video.
        </p>
      </div>

      <div
        {...getRootProps()}
        className={`
          w-full max-w-2xl rounded-2xl border-2 border-dashed p-16
          flex flex-col items-center justify-center cursor-pointer
          transition-all duration-200
          ${isDragActive
            ? "border-violet-400 bg-violet-500/10 scale-102"
            : "border-gray-600 bg-gray-800/50 hover:border-violet-500 hover:bg-gray-800"}
          ${uploading ? "cursor-not-allowed opacity-70" : ""}
        `}
      >
        <input {...getInputProps()} />

        {uploading ? (
          <div className="flex flex-col items-center gap-4 w-full max-w-xs">
            <div className="text-5xl animate-bounce">⚙️</div>
            <p className="text-white font-semibold">Uploading & analyzing...</p>
            <div className="w-full bg-gray-700 rounded-full h-2">
              <div
                className="bg-violet-500 h-2 rounded-full transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <p className="text-gray-400 text-sm">{progress}%</p>
          </div>
        ) : (
          <>
            <div className="text-6xl mb-4">{isDragActive ? "🎬" : "📁"}</div>
            <p className="text-xl font-semibold text-white mb-2">
              {isDragActive ? "Drop it!" : "Drag & drop your video"}
            </p>
            <p className="text-gray-400 mb-6">or click to browse</p>
            <div className="flex gap-2 flex-wrap justify-center">
              {["MP4", "MOV", "AVI", "MKV", "WEBM"].map((fmt) => (
                <span key={fmt} className="px-3 py-1 bg-gray-700 rounded-full text-xs text-gray-300">
                  {fmt}
                </span>
              ))}
            </div>
          </>
        )}
      </div>

      {error && (
        <div className="mt-4 bg-red-500/20 border border-red-500/50 text-red-300 rounded-lg px-4 py-3 text-sm">
          {error}
        </div>
      )}

      <div className="mt-12 grid grid-cols-3 gap-6 max-w-2xl w-full">
        {[
          { icon: "🤖", title: "AI-Powered", desc: "Prompt the AI to edit exactly how you want" },
          { icon: "⚡", title: "Instant Templates", desc: "8 pro templates for any business type" },
          { icon: "💰", title: "Agency Quality", desc: "Results that rival $2-3k/month agencies" },
        ].map((f) => (
          <div key={f.title} className="bg-gray-800/50 rounded-xl p-4 text-center">
            <div className="text-3xl mb-2">{f.icon}</div>
            <div className="text-white font-semibold text-sm mb-1">{f.title}</div>
            <div className="text-gray-400 text-xs">{f.desc}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
