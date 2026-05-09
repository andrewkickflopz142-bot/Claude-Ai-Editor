# Claude AI Video Editor

An AI-powered video editing platform that replaces what agencies charge $2-3k/month for. Built on Claude Sonnet + FFmpeg.

## What It Does

- **Drag & drop** any MP4/MOV/AVI/MKV/WEBM
- **8 professional templates** (Real Estate, Social Ads, Lead Gen, Testimonials, Product Launch, etc.)
- **AI chat editor** — describe what you want in plain English, Claude builds the edit plan
- **Manual editing tools** — trim, cut, color grade, text overlays, speed control, aspect ratio, audio
- **Sound effects library** — 15 professional SFX categories
- **One-click export** — download polished MP4

## Quick Start

### Option 1: Script

```bash
# Add your API key
echo "ANTHROPIC_API_KEY=your_key" > backend/.env

# Start everything
chmod +x start.sh
./start.sh
```

Open http://localhost:3000

### Option 2: Docker

```bash
ANTHROPIC_API_KEY=your_key docker-compose up
```

### Option 3: Manual

```bash
# Backend
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
cp .env.example .env  # add your ANTHROPIC_API_KEY
uvicorn main:app --reload --port 8000

# Frontend (new terminal)
cd frontend
npm install
npm start
```

## Requirements

- **FFmpeg** installed on your system (`sudo apt install ffmpeg` / `brew install ffmpeg`)
- **Python 3.10+**
- **Node.js 18+**
- **Anthropic API key** — get one at console.anthropic.com

## Templates

| Template | Best For |
|----------|----------|
| Real Estate Promo | Property listings, agent reels |
| 15s Social Ad | Instagram/TikTok paid ads |
| Lead Gen Explainer | Service business funnels |
| Restaurant Showcase | Food & beverage marketing |
| Testimonial Pro | Client reviews & social proof |
| Product Launch | Ecommerce product reveals |
| Event Recap | Conferences, parties, meetups |
| Agency Brand Reel | Portfolio & showreel |

## AI Chat Examples

- *"Make this look like a professional $3,000/month agency edit"*
- *"Trim to the best 30 seconds and add my brand as a caption"*
- *"Make it ready for Instagram Reels in 9:16 vertical format"*
- *"Add cinematic teal and orange color grading with smooth fade transitions"*
- *"Remove all the dead air and awkward pauses"*

## Architecture

```
frontend/          React + TypeScript + Tailwind CSS
backend/
  main.py          FastAPI REST API
  video_processor.py  FFmpeg video operations
  ai_agent.py      Claude Sonnet AI editing agent
  templates.py     Pre-built template definitions
```
