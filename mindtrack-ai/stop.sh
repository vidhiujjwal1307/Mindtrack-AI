#!/bin/bash
# Stop MindTrack AI services
echo "🔴 Stopping MindTrack AI..."

# Kill backend and frontend processes
pkill -f "uvicorn main:app" 2>/dev/null && echo "  ✅ Backend stopped" || echo "  Backend not running"
pkill -f "vite" 2>/dev/null && echo "  ✅ Frontend stopped" || echo "  Frontend not running"

# Optionally stop database services
read -p "Stop PostgreSQL & Redis? (y/N): " REPLY
if [[ "$REPLY" =~ ^[Yy]$ ]]; then
    brew services stop postgresql@15
    brew services stop redis
    echo "  ✅ Database services stopped"
fi

echo "Done."
