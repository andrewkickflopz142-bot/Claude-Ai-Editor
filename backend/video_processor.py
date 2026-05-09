"""FFmpeg-based video processing engine."""

import os
import json
import subprocess
import shutil
import tempfile
from pathlib import Path
from typing import Optional


UPLOAD_DIR = Path("uploads")
OUTPUT_DIR = Path("outputs")
UPLOAD_DIR.mkdir(exist_ok=True)
OUTPUT_DIR.mkdir(exist_ok=True)


def probe_video(filepath: str) -> dict:
    """Get video metadata via ffprobe."""
    cmd = [
        "ffprobe", "-v", "quiet",
        "-print_format", "json",
        "-show_format", "-show_streams",
        filepath,
    ]
    try:
        result = subprocess.run(cmd, capture_output=True, text=True, timeout=30)
        data = json.loads(result.stdout)
        video_stream = next(
            (s for s in data.get("streams", []) if s.get("codec_type") == "video"), {}
        )
        audio_stream = next(
            (s for s in data.get("streams", []) if s.get("codec_type") == "audio"), {}
        )
        duration = float(data.get("format", {}).get("duration", 0))
        return {
            "duration": duration,
            "width": video_stream.get("width", 0),
            "height": video_stream.get("height", 0),
            "fps": eval(video_stream.get("r_frame_rate", "30/1")),
            "has_audio": bool(audio_stream),
            "size_bytes": int(data.get("format", {}).get("size", 0)),
            "codec": video_stream.get("codec_name", "unknown"),
        }
    except Exception as e:
        return {"error": str(e), "duration": 0}


def trim_video(input_path: str, output_path: str, start: float, end: float) -> dict:
    """Trim video between start and end seconds."""
    duration = end - start
    cmd = [
        "ffmpeg", "-y",
        "-ss", str(start),
        "-i", input_path,
        "-t", str(duration),
        "-c:v", "libx264", "-c:a", "aac",
        "-preset", "fast",
        output_path,
    ]
    return _run_ffmpeg(cmd)


def cut_segment(input_path: str, output_path: str, cuts: list[dict]) -> dict:
    """Remove segments from video (list of {start, end} dicts to remove)."""
    info = probe_video(input_path)
    total_duration = info.get("duration", 0)

    # Build keep segments
    keep = []
    prev = 0.0
    for cut in sorted(cuts, key=lambda x: x["start"]):
        if cut["start"] > prev:
            keep.append({"start": prev, "end": cut["start"]})
        prev = cut["end"]
    if prev < total_duration:
        keep.append({"start": prev, "end": total_duration})

    if not keep:
        return {"error": "No segments to keep"}

    # Create temp clips then concat
    tmp_dir = tempfile.mkdtemp()
    clips = []
    for i, seg in enumerate(keep):
        clip_path = os.path.join(tmp_dir, f"clip_{i}.mp4")
        trim_video(input_path, clip_path, seg["start"], seg["end"])
        clips.append(clip_path)

    result = concat_videos(clips, output_path)
    shutil.rmtree(tmp_dir, ignore_errors=True)
    return result


def concat_videos(input_paths: list[str], output_path: str) -> dict:
    """Concatenate multiple videos."""
    if len(input_paths) == 1:
        shutil.copy2(input_paths[0], output_path)
        return {"success": True}

    tmp_list = tempfile.NamedTemporaryFile(mode="w", suffix=".txt", delete=False)
    for path in input_paths:
        tmp_list.write(f"file '{os.path.abspath(path)}'\n")
    tmp_list.close()

    cmd = [
        "ffmpeg", "-y",
        "-f", "concat", "-safe", "0",
        "-i", tmp_list.name,
        "-c:v", "libx264", "-c:a", "aac",
        "-preset", "fast",
        output_path,
    ]
    result = _run_ffmpeg(cmd)
    os.unlink(tmp_list.name)
    return result


def add_text_overlay(
    input_path: str,
    output_path: str,
    text: str,
    position: str = "bottom",
    style: str = "minimal",
    start_time: float = 0,
    end_time: Optional[float] = None,
    font_size: int = 36,
    color: str = "white",
) -> dict:
    """Add text overlay using FFmpeg drawtext filter."""
    pos_map = {
        "bottom": "(w-text_w)/2:h-80",
        "top": "(w-text_w)/2:80",
        "center": "(w-text_w)/2:(h-text_h)/2",
        "bottom_left": "40:h-80",
        "bottom_right": "w-text_w-40:h-80",
    }
    pos_str = pos_map.get(position, pos_map["bottom"])

    info = probe_video(input_path)
    if end_time is None:
        end_time = info.get("duration", 30)

    box_str = ""
    if style in ("minimal_lower_third", "cta_banner", "lower_third"):
        box_str = f":box=1:boxcolor=black@0.6:boxborderw=10"

    sanitized = text.replace("'", "\\'").replace(":", "\\:").replace(",", "\\,")
    drawtext = (
        f"drawtext=text='{sanitized}'"
        f":fontsize={font_size}"
        f":fontcolor={color}"
        f":x={pos_str.split(':')[0]}:y={pos_str.split(':')[1]}"
        f"{box_str}"
        f":enable='between(t,{start_time},{end_time})'"
    )

    cmd = [
        "ffmpeg", "-y",
        "-i", input_path,
        "-vf", drawtext,
        "-c:v", "libx264", "-c:a", "aac",
        "-preset", "fast",
        output_path,
    ]
    return _run_ffmpeg(cmd)


def apply_color_grade(input_path: str, output_path: str, preset: str) -> dict:
    """Apply color grading via FFmpeg filters."""
    preset_filters = {
        "warm_bright": "eq=brightness=0.05:saturation=1.2:contrast=1.1,curves=r='0/0 0.5/0.6 1/1':g='0/0 0.5/0.52 1/1'",
        "vivid_pop": "eq=brightness=0.02:saturation=1.5:contrast=1.3",
        "clean_corporate": "eq=brightness=0.03:saturation=0.95:contrast=1.05",
        "warm_food": "eq=saturation=1.3:contrast=1.1,curves=r='0/0 0.5/0.58 1/1'",
        "natural_skin": "eq=brightness=0.02:saturation=1.05:contrast=1.0",
        "clean_white": "eq=brightness=0.08:saturation=0.9:contrast=1.15",
        "cinematic_punch": "eq=brightness=-0.02:saturation=1.1:contrast=1.4,vignette=PI/4",
        "cinematic_teal_orange": "eq=saturation=1.2:contrast=1.2,curves=r='0/0 0.5/0.6 1/1':b='0/0 0.5/0.4 1/0.85'",
    }
    vf = preset_filters.get(preset, preset_filters["clean_corporate"])
    cmd = [
        "ffmpeg", "-y",
        "-i", input_path,
        "-vf", vf,
        "-c:v", "libx264", "-c:a", "aac",
        "-preset", "fast",
        output_path,
    ]
    return _run_ffmpeg(cmd)


def change_speed(input_path: str, output_path: str, speed: float) -> dict:
    """Change video playback speed (0.5 = half speed, 2.0 = double)."""
    audio_tempo = max(0.5, min(2.0, speed))
    cmd = [
        "ffmpeg", "-y",
        "-i", input_path,
        "-vf", f"setpts={1/speed}*PTS",
        "-af", f"atempo={audio_tempo}",
        "-c:v", "libx264", "-c:a", "aac",
        "-preset", "fast",
        output_path,
    ]
    return _run_ffmpeg(cmd)


def change_aspect_ratio(input_path: str, output_path: str, ratio: str) -> dict:
    """Crop/pad to target aspect ratio. Supports '9:16', '16:9', '1:1', '4:5'."""
    ratio_map = {
        "9:16": ("1080", "1920"),
        "16:9": ("1920", "1080"),
        "1:1": ("1080", "1080"),
        "4:5": ("1080", "1350"),
    }
    w, h = ratio_map.get(ratio, ("1920", "1080"))
    vf = f"scale={w}:{h}:force_original_aspect_ratio=decrease,pad={w}:{h}:(ow-iw)/2:(oh-ih)/2:black"
    cmd = [
        "ffmpeg", "-y",
        "-i", input_path,
        "-vf", vf,
        "-c:v", "libx264", "-c:a", "aac",
        "-preset", "fast",
        output_path,
    ]
    return _run_ffmpeg(cmd)


def add_fade(input_path: str, output_path: str, fade_in: float = 0.5, fade_out: float = 0.5) -> dict:
    """Add fade in/out transitions."""
    info = probe_video(input_path)
    duration = info.get("duration", 10)
    fade_out_start = max(0, duration - fade_out)

    vf = (
        f"fade=t=in:st=0:d={fade_in},"
        f"fade=t=out:st={fade_out_start}:d={fade_out}"
    )
    af = (
        f"afade=t=in:st=0:d={fade_in},"
        f"afade=t=out:st={fade_out_start}:d={fade_out}"
    )
    cmd = [
        "ffmpeg", "-y",
        "-i", input_path,
        "-vf", vf,
        "-af", af,
        "-c:v", "libx264", "-c:a", "aac",
        "-preset", "fast",
        output_path,
    ]
    return _run_ffmpeg(cmd)


def adjust_audio(input_path: str, output_path: str, volume: float = 1.0, normalize: bool = False) -> dict:
    """Adjust audio volume or normalize."""
    if normalize:
        af = "loudnorm=I=-16:TP=-1.5:LRA=11"
    else:
        af = f"volume={volume}"
    cmd = [
        "ffmpeg", "-y",
        "-i", input_path,
        "-af", af,
        "-c:v", "copy",
        "-c:a", "aac",
        output_path,
    ]
    return _run_ffmpeg(cmd)


def mute_video(input_path: str, output_path: str) -> dict:
    """Remove audio from video."""
    cmd = [
        "ffmpeg", "-y",
        "-i", input_path,
        "-an",
        "-c:v", "copy",
        output_path,
    ]
    return _run_ffmpeg(cmd)


def generate_thumbnail(input_path: str, output_path: str, timestamp: float = 1.0) -> dict:
    """Extract a thumbnail frame from video."""
    cmd = [
        "ffmpeg", "-y",
        "-ss", str(timestamp),
        "-i", input_path,
        "-frames:v", "1",
        "-q:v", "2",
        output_path,
    ]
    return _run_ffmpeg(cmd)


def apply_template_operations(input_path: str, output_path: str, operations: list[dict], custom_text: str = "") -> dict:
    """Apply a sequence of template operations to a video."""
    tmp_dir = tempfile.mkdtemp()
    current = input_path
    step = 0

    try:
        for op in operations:
            op_type = op.get("type")
            params = op.get("params", {})
            next_path = os.path.join(tmp_dir, f"step_{step}.mp4")
            step += 1

            if op_type == "trim":
                strategy = params.get("strategy", "auto_highlights")
                info = probe_video(current)
                dur = info.get("duration", 30)
                target = params.get("target_duration", min(dur, 90))
                start = max(0, (dur - target) / 2)
                result = trim_video(current, next_path, start, start + target)

            elif op_type == "color_grade":
                result = apply_color_grade(current, next_path, params.get("preset", "clean_corporate"))

            elif op_type == "text_overlay":
                text = custom_text or "Your Brand Name Here"
                result = add_text_overlay(
                    current, next_path,
                    text=text,
                    position=params.get("position", "bottom"),
                    style=params.get("style", "minimal"),
                    font_size=params.get("font_size", 38),
                )

            elif op_type == "lower_third":
                text = custom_text or "Name | Title"
                result = add_text_overlay(
                    current, next_path,
                    text=text,
                    position="bottom_left",
                    style="lower_third",
                    font_size=32,
                )

            elif op_type == "fade":
                result = add_fade(current, next_path,
                                  fade_in=params.get("fade_in", 0.5),
                                  fade_out=params.get("fade_out", 0.5))

            elif op_type == "transition":
                result = add_fade(current, next_path, fade_in=0.3, fade_out=0.3)

            elif op_type == "aspect_ratio":
                result = change_aspect_ratio(current, next_path, params.get("ratio", "16:9"))

            elif op_type == "slow_motion":
                result = change_speed(current, next_path, params.get("speed", 0.5))

            elif op_type == "music":
                result = adjust_audio(current, next_path, volume=params.get("volume", 1.0), normalize=True)

            elif op_type in ("kinetic_text", "star_rating", "cta_badge", "price_tag",
                             "logo", "logo_animation", "beat_sync"):
                # Advanced ops: placeholder text overlay for now
                result = add_text_overlay(
                    current, next_path,
                    text=custom_text or op_type.replace("_", " ").title(),
                    position="center" if op_type == "logo_animation" else "bottom",
                    font_size=40,
                )

            else:
                shutil.copy2(current, next_path)
                result = {"success": True, "skipped": op_type}

            if result.get("error"):
                # Non-fatal: skip bad step
                shutil.copy2(current, next_path)

            current = next_path

        shutil.copy2(current, output_path)
        return {"success": True, "output": output_path}

    except Exception as e:
        return {"error": str(e)}
    finally:
        shutil.rmtree(tmp_dir, ignore_errors=True)


def _run_ffmpeg(cmd: list[str]) -> dict:
    """Run an FFmpeg command and return result dict."""
    try:
        result = subprocess.run(
            cmd, capture_output=True, text=True, timeout=300
        )
        if result.returncode == 0:
            return {"success": True}
        return {"error": result.stderr[-500:] if result.stderr else "FFmpeg error"}
    except subprocess.TimeoutExpired:
        return {"error": "Processing timeout"}
    except FileNotFoundError:
        return {"error": "FFmpeg not found. Install ffmpeg to enable video processing."}
    except Exception as e:
        return {"error": str(e)}
