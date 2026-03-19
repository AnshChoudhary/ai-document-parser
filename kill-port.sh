#!/bin/bash

# Script to kill process on port 3001 (or specified port)

PORT=${1:-3001}

echo "Checking for processes on port $PORT..."

PID=$(lsof -ti:$PORT)

if [ -z "$PID" ]; then
    echo "✅ Port $PORT is free"
    exit 0
fi

echo "Found process(es) on port $PORT: $PID"
echo "Killing process(es)..."
kill -9 $PID

sleep 1

if lsof -ti:$PORT > /dev/null 2>&1; then
    echo "❌ Failed to free port $PORT"
    exit 1
else
    echo "✅ Port $PORT is now free"
    exit 0
fi
