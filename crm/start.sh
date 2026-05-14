#!/bin/bash
# OEM Glass & Mirror CRM — Start Script

echo "🪟 Starting OEM Glass & Mirror CRM..."

cd "$(dirname "$0")"

if ! command -v python3 &> /dev/null; then
  echo "❌ Python 3 is required. Install it from python.org"
  exit 1
fi

if [ ! -d "venv" ]; then
  echo "📦 Setting up Python environment (one-time)..."
  python3 -m venv venv
fi

source venv/bin/activate
pip install -r requirements.txt -q

echo ""
echo "✅ CRM is running at: http://localhost:8080"
echo "   Share this address on your local network, or deploy to Railway/Render for remote access."
echo "   Data is stored in leads.db in this folder — back it up regularly."
echo ""
echo "   Press Ctrl+C to stop."
echo ""

uvicorn main:app --host 0.0.0.0 --port 8080
