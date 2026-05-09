import React, { useState } from "react";
import { getOutputUrl, pollJob } from "../api";

interface Job {
  job_id: string;
  status: string;
  description?: string;
  output_url?: string;
}

interface Props {
  jobs: Job[];
  activeOutputUrl: string | null;
}

export default function ExportPanel({ jobs, activeOutputUrl }: Props) {
  const [downloading, setDownloading] = useState<string | null>(null);

  const download = async (jobId: string) => {
    setDownloading(jobId);
    const url = getOutputUrl(jobId);
    const a = document.createElement("a");
    a.href = url;
    a.download = `edited_video_${jobId.slice(0, 8)}.mp4`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => setDownloading(null), 2000);
  };

  const doneJobs = jobs.filter((j) => j.status === "done");
  const processingJobs = jobs.filter((j) => j.status === "processing");

  return (
    <div className="space-y-4">
      {/* Active output preview */}
      {activeOutputUrl && (
        <div className="bg-gray-800 rounded-xl p-4">
          <h3 className="text-white font-bold mb-3">🎬 Latest Edit Preview</h3>
          <video
            src={activeOutputUrl}
            controls
            className="w-full rounded-lg bg-black aspect-video mb-3"
          />
          <a
            href={activeOutputUrl}
            download="edited_video.mp4"
            className="block w-full bg-violet-600 hover:bg-violet-500 text-white font-bold py-3 rounded-lg text-center transition-colors text-sm"
          >
            ⬇️ Download Edited Video
          </a>
        </div>
      )}

      {/* Processing jobs */}
      {processingJobs.length > 0 && (
        <div className="bg-gray-800 rounded-xl p-4">
          <h3 className="text-white font-semibold mb-3">⚙️ Processing</h3>
          {processingJobs.map((j) => (
            <div key={j.job_id} className="flex items-center gap-3 bg-gray-700 rounded-lg p-3 mb-2">
              <div className="w-4 h-4 border-2 border-violet-500 border-t-transparent rounded-full animate-spin" />
              <div>
                <div className="text-white text-sm">Editing in progress...</div>
                <div className="text-gray-400 text-xs font-mono">{j.job_id.slice(0, 12)}...</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Completed jobs */}
      {doneJobs.length > 0 && (
        <div className="bg-gray-800 rounded-xl p-4">
          <h3 className="text-white font-semibold mb-3">✅ Completed Edits</h3>
          {doneJobs.map((j) => (
            <div key={j.job_id} className="flex items-center justify-between bg-gray-700 rounded-lg p-3 mb-2">
              <div>
                <div className="text-green-400 text-sm font-medium">Edit Complete</div>
                <div className="text-gray-400 text-xs font-mono">{j.job_id.slice(0, 12)}...</div>
              </div>
              <button
                onClick={() => download(j.job_id)}
                disabled={downloading === j.job_id}
                className="bg-violet-600 hover:bg-violet-500 disabled:bg-gray-500 text-white px-4 py-1.5 rounded-lg text-sm font-semibold transition-colors"
              >
                {downloading === j.job_id ? "Starting..." : "⬇️ Download"}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Export settings */}
      <div className="bg-gray-800 rounded-xl p-4">
        <h3 className="text-white font-semibold mb-3">📤 Export Settings</h3>
        <div className="space-y-3">
          <div>
            <label className="text-xs text-gray-400 block mb-1">Format</label>
            <select className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500">
              <option value="mp4">MP4 (H.264) — Recommended</option>
              <option value="webm">WebM</option>
            </select>
          </div>
          <div>
            <label className="text-xs text-gray-400 block mb-1">Quality</label>
            <select className="w-full bg-gray-700 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-violet-500">
              <option value="high">High (1080p)</option>
              <option value="medium">Medium (720p)</option>
              <option value="social">Social Optimized (compressed)</option>
            </select>
          </div>
        </div>
        <p className="text-gray-500 text-xs mt-3">
          Custom quality settings are applied at render time. Default is H.264 fast preset at source resolution.
        </p>
      </div>

      {doneJobs.length === 0 && processingJobs.length === 0 && !activeOutputUrl && (
        <div className="bg-gray-800 rounded-xl p-8 text-center">
          <div className="text-4xl mb-3">📭</div>
          <p className="text-gray-400 text-sm">No exports yet. Apply a template or run an edit to get started.</p>
        </div>
      )}
    </div>
  );
}
