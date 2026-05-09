import React, { useState, useEffect } from "react";
import DropZone from "./components/DropZone";
import VideoPreview from "./components/VideoPreview";
import TemplateGallery from "./components/TemplateGallery";
import AIChat from "./components/AIChat";
import EditorPanel from "./components/EditorPanel";
import SoundsPanel from "./components/SoundsPanel";
import ExportPanel from "./components/ExportPanel";
import {
  getTemplates, getSoundEffects, getColorPresets,
  applyTemplate, pollJob, getOutputUrl,
} from "./api";
import { UploadedVideo, Template, SoundEffect, ColorPreset } from "./types";

type Tab = "upload" | "templates" | "editor" | "ai-chat" | "sounds" | "export";

interface JobRecord {
  job_id: string;
  status: string;
  description?: string;
  output_url?: string;
}

export default function App() {
  const [video, setVideo] = useState<UploadedVideo | null>(null);
  const [tab, setTab] = useState<Tab>("upload");
  const [templates, setTemplates] = useState<Template[]>([]);
  const [soundEffects, setSoundEffects] = useState<SoundEffect[]>([]);
  const [colorPresets, setColorPresets] = useState<ColorPreset[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [jobs, setJobs] = useState<JobRecord[]>([]);
  const [activeOutputUrl, setActiveOutputUrl] = useState<string | null>(null);
  const [applyingTemplate, setApplyingTemplate] = useState(false);

  useEffect(() => {
    getTemplates().then(setTemplates).catch(() => {});
    getSoundEffects().then(setSoundEffects).catch(() => {});
    getColorPresets().then(setColorPresets).catch(() => {});
  }, []);

  const handleUpload = (uploaded: UploadedVideo) => {
    setVideo(uploaded);
    setTab("templates");
  };

  const addJob = (jobId: string, description?: string) => {
    const record: JobRecord = { job_id: jobId, status: "processing", description };
    setJobs((prev) => [record, ...prev]);
    pollUntilDone(jobId);
  };

  const pollUntilDone = async (jobId: string) => {
    for (let i = 0; i < 120; i++) {
      await new Promise((r) => setTimeout(r, 2500));
      try {
        const result = await pollJob(jobId);
        if (result.status === "done") {
          const url = getOutputUrl(jobId);
          setJobs((prev) =>
            prev.map((j) => (j.job_id === jobId ? { ...j, status: "done", output_url: url } : j))
          );
          setActiveOutputUrl(url);
          return;
        }
        if (result.status === "error") {
          setJobs((prev) =>
            prev.map((j) => (j.job_id === jobId ? { ...j, status: "error" } : j))
          );
          return;
        }
      } catch {
        // continue polling
      }
    }
    setJobs((prev) =>
      prev.map((j) => (j.job_id === jobId ? { ...j, status: "error" } : j))
    );
  };

  const handleApplyTemplate = async (tmpl: Template, customText: string) => {
    if (!video) return;
    setApplyingTemplate(true);
    try {
      const result = await applyTemplate(video.video_id, tmpl.id, customText);
      addJob(result.job_id, `Template: ${tmpl.name}`);
      setTab("export");
    } catch (e) {
      alert("Failed to apply template. Make sure the backend is running.");
    } finally {
      setApplyingTemplate(false);
    }
  };

  const handleJobStarted = (jobId: string) => {
    addJob(jobId, "AI Edit");
    setTab("export");
  };

  const handleEditorJobDone = (outputUrl: string, jobId: string) => {
    setJobs((prev) =>
      prev.map((j) => (j.job_id === jobId ? { ...j, status: "done", output_url: outputUrl } : j))
    );
    setActiveOutputUrl(outputUrl);
  };

  const TABS: { id: Tab; label: string; icon: string; requiresVideo?: boolean }[] = [
    { id: "upload", label: "Upload", icon: "📁" },
    { id: "templates", label: "Templates", icon: "🎬", requiresVideo: false },
    { id: "ai-chat", label: "AI Editor", icon: "🤖" },
    { id: "editor", label: "Manual Edit", icon: "✂️", requiresVideo: true },
    { id: "sounds", label: "Sounds", icon: "🔊", requiresVideo: true },
    { id: "export", label: "Export", icon: "⬇️" },
  ];

  const renderTab = () => {
    switch (tab) {
      case "upload":
        return <DropZone onUpload={handleUpload} />;

      case "templates":
        return (
          <div className="p-6">
            {!video && (
              <div className="mb-4 bg-yellow-500/10 border border-yellow-500/30 text-yellow-300 rounded-lg px-4 py-3 text-sm">
                💡 Upload a video first to apply templates, or browse available templates below.
              </div>
            )}
            <TemplateGallery
              templates={templates}
              selectedId={selectedTemplate?.id || null}
              onSelect={setSelectedTemplate}
              onApply={handleApplyTemplate}
              applying={applyingTemplate}
            />
          </div>
        );

      case "ai-chat":
        return (
          <div className="p-4 h-[calc(100vh-120px)]">
            <AIChat
              video={video}
              selectedTemplateId={selectedTemplate?.id || null}
              onJobStarted={handleJobStarted}
            />
          </div>
        );

      case "editor":
        return video ? (
          <div className="p-6 space-y-4">
            <VideoPreview
              video={video}
              outputUrl={activeOutputUrl || undefined}
            />
            <EditorPanel
              video={video}
              colorPresets={colorPresets}
              onJobDone={handleEditorJobDone}
            />
          </div>
        ) : (
          <div className="p-6 text-center text-gray-400">
            <div className="text-4xl mb-3">📁</div>
            <p>Upload a video to start editing.</p>
            <button onClick={() => setTab("upload")} className="mt-3 text-violet-400 hover:underline text-sm">Go to Upload</button>
          </div>
        );

      case "sounds":
        return video ? (
          <div className="p-6 grid grid-cols-2 gap-6">
            <VideoPreview video={video} outputUrl={activeOutputUrl || undefined} />
            <SoundsPanel
              soundEffects={soundEffects}
              onAddSound={(sound, ts) => {
                alert(`Sound effect "${sound.name}" queued at ${ts}s. Full audio mixing is processed via the AI editor or template system.`);
              }}
            />
          </div>
        ) : (
          <div className="p-6 text-center text-gray-400">
            <div className="text-4xl mb-3">🔊</div>
            <p>Upload a video first to add sound effects.</p>
          </div>
        );

      case "export":
        return (
          <div className="p-6 grid grid-cols-2 gap-6">
            {video && (
              <VideoPreview video={video} outputUrl={activeOutputUrl || undefined} />
            )}
            <ExportPanel jobs={jobs} activeOutputUrl={activeOutputUrl} />
          </div>
        );

      default:
        return null;
    }
  };

  const processingCount = jobs.filter((j) => j.status === "processing").length;

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      {/* Top Nav */}
      <header className="bg-gray-900 border-b border-gray-800 px-6 py-3 flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xl">🎬</span>
          <span className="font-black text-lg tracking-tight">
            Claude<span className="text-violet-400">AI</span> Editor
          </span>
        </div>
        <div className="text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded-full">Beta</div>

        <nav className="flex gap-1 ml-4">
          {TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                tab === t.id
                  ? "bg-violet-600 text-white"
                  : "text-gray-400 hover:text-white hover:bg-gray-800"
              }`}
            >
              <span>{t.icon}</span>
              <span>{t.label}</span>
              {t.id === "export" && processingCount > 0 && (
                <span className="w-4 h-4 bg-orange-500 rounded-full text-[10px] flex items-center justify-center">
                  {processingCount}
                </span>
              )}
            </button>
          ))}
        </nav>

        {video && (
          <div className="ml-auto flex items-center gap-3">
            <div className="text-xs text-gray-500 text-right">
              <div className="text-gray-300 font-medium">{video.filename}</div>
              <div>{video.info.width}×{video.info.height} · {Math.round(video.info.duration)}s</div>
            </div>
            <img
              src={`http://localhost:8000/thumbnail/${video.video_id}`}
              alt="Video thumbnail"
              className="w-10 h-7 object-cover rounded"
              onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
            />
            <button
              onClick={() => { setVideo(null); setTab("upload"); setActiveOutputUrl(null); }}
              className="text-gray-500 hover:text-gray-300 text-xs px-2 py-1 rounded hover:bg-gray-800 transition-colors"
            >
              Change video
            </button>
          </div>
        )}
      </header>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        {renderTab()}
      </main>
    </div>
  );
}
