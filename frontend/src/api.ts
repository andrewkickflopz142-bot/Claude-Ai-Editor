import axios from "axios";
import { UploadedVideo, ChatMessage, EditPlan, Template, SoundEffect, ColorPreset } from "./types";

const BASE = process.env.REACT_APP_API_URL || "http://localhost:8000";

const api = axios.create({ baseURL: BASE });

export async function uploadVideo(file: File): Promise<UploadedVideo> {
  const form = new FormData();
  form.append("file", file);
  const res = await api.post("/upload", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return res.data;
}

export async function getVideoInfo(videoId: string) {
  const res = await api.get(`/info/${videoId}`);
  return res.data;
}

export async function sendChat(
  messages: { role: string; content: string }[],
  videoId?: string,
  templateId?: string
): Promise<{ message: string; plan?: EditPlan }> {
  const res = await api.post("/chat", { messages, video_id: videoId, template_id: templateId });
  return res.data;
}

export async function analyzeVideo(videoId: string, businessType?: string) {
  const res = await api.post("/analyze", { video_id: videoId, business_type: businessType });
  return res.data;
}

export async function applyTemplate(videoId: string, templateId: string, customText?: string) {
  const res = await api.post("/edit/apply-template", {
    video_id: videoId,
    template_id: templateId,
    custom_text: customText || "",
  });
  return res.data;
}

export async function applyOperations(videoId: string, operations: unknown[], customText?: string) {
  const res = await api.post("/edit/apply", {
    video_id: videoId,
    operations,
    custom_text: customText || "",
  });
  return res.data;
}

export async function trimVideo(videoId: string, start: number, end: number) {
  const res = await api.post("/edit/trim", { video_id: videoId, start, end });
  return res.data;
}

export async function cutVideo(videoId: string, cuts: { start: number; end: number }[]) {
  const res = await api.post("/edit/cut", { video_id: videoId, cuts });
  return res.data;
}

export async function addTextOverlay(
  videoId: string,
  text: string,
  position: string,
  style: string,
  fontSize: number,
  color: string
) {
  const res = await api.post("/edit/text", {
    video_id: videoId,
    text,
    position,
    style,
    font_size: fontSize,
    color,
  });
  return res.data;
}

export async function applyColorGrade(videoId: string, preset: string) {
  const res = await api.post("/edit/color", { video_id: videoId, preset });
  return res.data;
}

export async function changeSpeed(videoId: string, speed: number) {
  const res = await api.post("/edit/speed", { video_id: videoId, speed });
  return res.data;
}

export async function changeAspectRatio(videoId: string, ratio: string) {
  const res = await api.post("/edit/aspect-ratio", { video_id: videoId, ratio });
  return res.data;
}

export async function adjustAudio(videoId: string, volume: number, normalize: boolean) {
  const res = await api.post("/edit/audio", { video_id: videoId, volume, normalize });
  return res.data;
}

export async function pollJob(jobId: string): Promise<{ status: string; output_id?: string; error?: string }> {
  const res = await api.get(`/job/${jobId}`);
  return res.data;
}

export async function getTemplates(): Promise<Template[]> {
  const res = await api.get("/templates");
  return res.data.templates;
}

export async function getSoundEffects(): Promise<SoundEffect[]> {
  const res = await api.get("/sound-effects");
  return res.data.sound_effects;
}

export async function getColorPresets(): Promise<ColorPreset[]> {
  const res = await api.get("/color-presets");
  return res.data.presets;
}

export function getVideoUrl(videoId: string): string {
  return `${BASE}/video/${videoId}`;
}

export function getOutputUrl(jobId: string): string {
  return `${BASE}/output/${jobId}`;
}

export function getThumbnailUrl(videoId: string): string {
  return `${BASE}/thumbnail/${videoId}`;
}
