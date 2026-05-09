export interface VideoInfo {
  duration: number;
  width: number;
  height: number;
  fps: number;
  has_audio: boolean;
  size_bytes: number;
  codec: string;
  error?: string;
}

export interface UploadedVideo {
  video_id: string;
  filename: string;
  info: VideoInfo;
  thumbnail_url: string;
  video_url: string;
}

export interface Template {
  id: string;
  name: string;
  category: string;
  thumbnail: string;
  description: string;
  duration_hint: string;
  operations: TemplateOperation[];
  tags: string[];
}

export interface TemplateOperation {
  type: string;
  params: Record<string, unknown>;
}

export interface SoundEffect {
  id: string;
  name: string;
  category: string;
  emoji: string;
  duration: number;
}

export interface ColorPreset {
  id: string;
  name: string;
  description: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  plan?: EditPlan;
}

export interface EditPlan {
  operations: EditOperation[];
  summary: string;
  estimated_duration?: string;
}

export interface EditOperation {
  type: string;
  params: Record<string, unknown>;
  description: string;
}

export interface Job {
  job_id: string;
  status: "processing" | "done" | "error" | "not_found";
  output_id?: string;
  error?: string;
}

export type Tab = "upload" | "templates" | "editor" | "ai-chat" | "sounds" | "export";

export type EditorTool = "trim" | "cut" | "text" | "color" | "speed" | "audio" | "ratio";
