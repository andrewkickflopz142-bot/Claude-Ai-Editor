#!/bin/bash
# Claude AI Video Editor — Start Script

set -e

echo "🎬 Starting Claude AI Video Editor..."

# Check for ffmpeg
if ! command -v ffmpeg &> /dev/null; then
    echo "⚠️  FFmpeg not found. Install it with:"
    echo "    Ubuntu/Debian: sudo apt install ffmpeg"
    echo "    macOS: brew install ffmpeg"
    echo ""
fi

# Start backend
echo "🚀 Starting backend (FastAPI on port 8000)..."
cd backend

if [ ! -f ".env" ]; then
    echo "⚠️  No .env file found. Copying from .env.example..."
    cp .env.example .env
    echo "   Add your ANTHROPIC_API_KEY to backend/.env"
fi

if [ ! -d "venv" ]; then
    echo "📦 Creating Python virtual environment..."
    python3 -m venv venv
fi

source venv/bin/activate
pip install -r requirements.txt -q

uvicorn main:app --host 0.0.0.0 --port 8000 --reload &
BACKEND_PID=$!
echo "   Backend PID: $BACKEND_PID"

cd ..

# Start frontend
echo "⚛️  Starting frontend (React on port 3000)..."
cd frontend

if [ ! -d "node_modules" ]; then
    echo "📦 Installing npm packages..."
    npm install
fi

npm start &
FRONTEND_PID=$!
echo "   Frontend PID: $FRONTEND_PID"

echo ""
echo "✅ Claude AI Video Editor is starting!"
echo "   Frontend: http://localhost:3000"
echo "   Backend:  http://localhost:8000"
echo "   API Docs: http://localhost:8000/docs"
echo ""
echo "Press Ctrl+C to stop both servers."

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" SIGINT SIGTERM

wait
