#!/bin/bash

echo "🚀 Setting up AI Document Parser..."

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js first."
    exit 1
fi

echo "✅ Node.js found: $(node --version)"

# Install root dependencies
echo "📦 Installing root dependencies..."
npm install

# Install server dependencies
echo "📦 Installing server dependencies..."
cd server
npm install
cd ..

# Install client dependencies
echo "📦 Installing client dependencies..."
cd client
npm install
cd ..

# Create .env file if it doesn't exist
if [ ! -f server/.env ]; then
    echo "📝 Creating .env file..."
    cp server/.env.example server/.env
    echo "⚠️  Please edit server/.env and add your GEMINI_API_KEY"
else
    echo "✅ .env file already exists"
fi

# Create uploads directory
echo "📁 Creating uploads directory..."
mkdir -p server/uploads

echo ""
echo "✨ Setup complete!"
echo ""
echo "Next steps:"
echo "1. Edit server/.env and add your GEMINI_API_KEY"
echo "2. Install GWS CLI: https://github.com/googleworkspace/cli"
echo "3. Run 'npm run dev' to start the application"
echo ""
