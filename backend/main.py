"""FastAPI backend for Claude AI Video Editor."""

import os
import uuid
import shutil
import asyncio
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, UploadFile, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

import video_processor as vp
import ai_agent
from templates import TEMPLATES, SOUND_EFFECTS, COLOR_PRESETS

app = FastAPI(title="Claude AI Video Editor", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

UPLOAD_DIR = Path("uploads")
OUTPUT_DIR = Path("outputs")
UPLOAD_DIR.mkdir(exist_ok=True)
OUTPUT_DIR.mkdir(exist_ok=True)

# Track processing jobs
jobs: dict[str, dict] = {}


# ─── Request Models ───────────────────────────────────────────────────────────

class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    messages: list[ChatMessage]
    video_id: Optional[str] = None
    template_id: Optional[str] = None


class ApplyEditRequest(BaseModel):
    video_id: str
    operations: list[dict]
    custom_text: Optional[str] = ""


class TrimRequest(BaseModel):
    video_id: str
    start: float
    end: float


class CutRequest(BaseModel):
    video_id: str
    cuts: list[dict]  # [{start, end}]


class TextOverlayRequest(BaseModel):
    video_id: str
    text: str
    position: str = "bottom"
    style: str = "minimal"
    start_time: float = 0
    end_time: Optional[float] = None
    font_size: int = 36
    color: str = "white"


class ColorGradeRequest(BaseModel):
    video_id: str
    preset: str


class SpeedRequest(BaseModel):
    video_id: str
    speed: float


class AspectRatioRequest(BaseModel):
    video_id: str
    ratio: str


class AudioRequest(BaseModel):
    video_id: str
    volume: float = 1.0
    normalize: bool = False


class TemplateRequest(BaseModel):
    video_id: str
    template_id: str
    custom_text: Optional[str] = ""


class AnalyzeRequest(BaseModel):
    video_id: str
    business_type: Optional[str] = ""


# ─── Helpers ─────────────────────────────────────────────────────────────────

def get_video_path(video_id: str) -> Path:
    path = UPLOAD_DIR / f"{video_id}.mp4"
    if not path.exists():
        raise HTTPException(status_code=404, detail=f"Video {video_id} not found")
    return path


def new_output_path(suffix: str = "") -> tuple[str, Path]:
    """Generate a unique output path and return (job_id, path)."""
    job_id = str(uuid.uuid4())
    path = OUTPUT_DIR / f"{job_id}{suffix}.mp4"
    return job_id, path


def run_job(job_id: str, fn, *args, **kwargs):
    """Run a processing function and track job status."""
    jobs[job_id] = {"status": "processing", "progress": 0}
    try:
        result = fn(*args, **kwargs)
        if result.get("error"):
            jobs[job_id] = {"status": "error", "error": result["error"]}
        else:
            jobs[job_id] = {"status": "done", "output_id": job_id}
    except Exception as e:
        jobs[job_id] = {"status": "error", "error": str(e)}


# ─── Routes ──────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"message": "Claude AI Video Editor API", "version": "1.0.0"}


@app.get("/health")
def health():
    return {"status": "ok"}


# Upload
@app.post("/upload")
async def upload_video(file: UploadFile = File(...)):
    """Upload a video file and return its ID + metadata."""
    if not file.content_type or "video" not in file.content_type:
        if not (file.filename or "").lower().endswith((".mp4", ".mov", ".avi", ".mkv", ".webm")):
            raise HTTPException(status_code=400, detail="Please upload a video file")

    video_id = str(uuid.uuid4())
    dest = UPLOAD_DIR / f"{video_id}.mp4"

    with open(dest, "wb") as f:
        content = await file.read()
        f.write(content)

    info = vp.probe_video(str(dest))

    # Generate thumbnail
    thumb_path = OUTPUT_DIR / f"{video_id}_thumb.jpg"
    vp.generate_thumbnail(str(dest), str(thumb_path), timestamp=min(1.0, info.get("duration", 1) * 0.1))

    return {
        "video_id": video_id,
        "filename": file.filename,
        "info": info,
        "thumbnail_url": f"/thumbnail/{video_id}",
        "video_url": f"/video/{video_id}",
    }


@app.get("/video/{video_id}")
def stream_video(video_id: str):
    path = UPLOAD_DIR / f"{video_id}.mp4"
    if not path.exists():
        path = OUTPUT_DIR / f"{video_id}.mp4"
    if not path.exists():
        raise HTTPException(404, "Video not found")
    return FileResponse(str(path), media_type="video/mp4")


@app.get("/thumbnail/{video_id}")
def get_thumbnail(video_id: str):
    path = OUTPUT_DIR / f"{video_id}_thumb.jpg"
    if not path.exists():
        raise HTTPException(404, "Thumbnail not found")
    return FileResponse(str(path), media_type="image/jpeg")


@app.get("/output/{job_id}")
def download_output(job_id: str):
    path = OUTPUT_DIR / f"{job_id}.mp4"
    if not path.exists():
        raise HTTPException(404, "Output not found")
    return FileResponse(str(path), media_type="video/mp4", filename=f"edited_{job_id[:8]}.mp4")


@app.get("/job/{job_id}")
def get_job_status(job_id: str):
    return jobs.get(job_id, {"status": "not_found"})


# Metadata
@app.get("/info/{video_id}")
def video_info(video_id: str):
    path = get_video_path(video_id)
    info = vp.probe_video(str(path))
    suggestions = ai_agent.generate_edit_suggestions(info)
    return {"video_id": video_id, "info": info, "suggestions": suggestions}


# AI Chat
@app.post("/chat")
def chat(req: ChatRequest):
    """Chat with the AI editing agent."""
    video_info = None
    if req.video_id:
        try:
            path = get_video_path(req.video_id)
            video_info = vp.probe_video(str(path))
        except Exception:
            pass

    template_context = ""
    if req.template_id:
        tmpl = next((t for t in TEMPLATES if t["id"] == req.template_id), None)
        if tmpl:
            template_context = f"{tmpl['name']}: {tmpl['description']}"

    messages = [{"role": m.role, "content": m.content} for m in req.messages]
    return ai_agent.chat_with_agent(messages, video_info, template_context)


@app.post("/analyze")
def analyze_video(req: AnalyzeRequest, background_tasks: BackgroundTasks):
    """AI-powered video analysis and editing suggestions."""
    path = get_video_path(req.video_id)
    info = vp.probe_video(str(path))
    return ai_agent.analyze_video_for_editing(info, req.business_type)


# Editing Operations
@app.post("/edit/trim")
def trim(req: TrimRequest, background_tasks: BackgroundTasks):
    path = get_video_path(req.video_id)
    job_id, out = new_output_path()
    background_tasks.add_task(run_job, job_id, vp.trim_video, str(path), str(out), req.start, req.end)
    return {"job_id": job_id}


@app.post("/edit/cut")
def cut(req: CutRequest, background_tasks: BackgroundTasks):
    path = get_video_path(req.video_id)
    job_id, out = new_output_path()
    background_tasks.add_task(run_job, job_id, vp.cut_segment, str(path), str(out), req.cuts)
    return {"job_id": job_id}


@app.post("/edit/text")
def add_text(req: TextOverlayRequest, background_tasks: BackgroundTasks):
    path = get_video_path(req.video_id)
    job_id, out = new_output_path()
    background_tasks.add_task(
        run_job, job_id, vp.add_text_overlay,
        str(path), str(out), req.text, req.position, req.style,
        req.start_time, req.end_time, req.font_size, req.color,
    )
    return {"job_id": job_id}


@app.post("/edit/color")
def color_grade(req: ColorGradeRequest, background_tasks: BackgroundTasks):
    path = get_video_path(req.video_id)
    job_id, out = new_output_path()
    background_tasks.add_task(run_job, job_id, vp.apply_color_grade, str(path), str(out), req.preset)
    return {"job_id": job_id}


@app.post("/edit/speed")
def speed(req: SpeedRequest, background_tasks: BackgroundTasks):
    path = get_video_path(req.video_id)
    job_id, out = new_output_path()
    background_tasks.add_task(run_job, job_id, vp.change_speed, str(path), str(out), req.speed)
    return {"job_id": job_id}


@app.post("/edit/aspect-ratio")
def aspect_ratio(req: AspectRatioRequest, background_tasks: BackgroundTasks):
    path = get_video_path(req.video_id)
    job_id, out = new_output_path()
    background_tasks.add_task(run_job, job_id, vp.change_aspect_ratio, str(path), str(out), req.ratio)
    return {"job_id": job_id}


@app.post("/edit/audio")
def adjust_audio(req: AudioRequest, background_tasks: BackgroundTasks):
    path = get_video_path(req.video_id)
    job_id, out = new_output_path()
    background_tasks.add_task(run_job, job_id, vp.adjust_audio, str(path), str(out), req.volume, req.normalize)
    return {"job_id": job_id}


@app.post("/edit/apply-template")
def apply_template(req: TemplateRequest, background_tasks: BackgroundTasks):
    path = get_video_path(req.video_id)
    tmpl = next((t for t in TEMPLATES if t["id"] == req.template_id), None)
    if not tmpl:
        raise HTTPException(400, f"Template '{req.template_id}' not found")

    job_id, out = new_output_path()
    background_tasks.add_task(
        run_job, job_id, vp.apply_template_operations,
        str(path), str(out), tmpl["operations"], req.custom_text,
    )
    return {"job_id": job_id, "template": tmpl["name"]}


@app.post("/edit/apply")
def apply_operations(req: ApplyEditRequest, background_tasks: BackgroundTasks):
    """Apply a custom list of operations (from AI plan)."""
    path = get_video_path(req.video_id)
    job_id, out = new_output_path()
    background_tasks.add_task(
        run_job, job_id, vp.apply_template_operations,
        str(path), str(out), req.operations, req.custom_text,
    )
    return {"job_id": job_id}


# Templates & Assets
@app.get("/templates")
def list_templates():
    return {"templates": TEMPLATES}


@app.get("/sound-effects")
def list_sound_effects():
    return {"sound_effects": SOUND_EFFECTS}


@app.get("/color-presets")
def list_color_presets():
    return {"presets": COLOR_PRESETS}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)
