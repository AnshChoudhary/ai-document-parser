# Features Overview

## ✅ Core Features (No GWS CLI Required)

These features work **without** GWS CLI installation:

### Document Processing
- ✅ Upload and parse PDF documents
- ✅ Upload and parse DOCX (Word) documents  
- ✅ Upload and parse XLSX/XLS (Excel) documents
- ✅ Upload and parse TXT files
- ✅ Upload and analyze images (PNG, JPG, JPEG)
- ✅ Extract text from all supported formats
- ✅ AI-powered document analysis using Gemini API
- ✅ OCR capabilities for scanned documents
- ✅ Table extraction from documents
- ✅ Form field detection in PDFs
- ✅ PDF form filling

### API Endpoints (Always Available)
- `POST /api/upload` - Upload and process documents
- `GET /api/document/:filename` - Get processed document
- `POST /api/analyze` - Custom text analysis with Gemini
- `GET /api/pdf/form-fields/:filename` - Get PDF form fields
- `POST /api/pdf/fill-form/:filename` - Fill PDF forms
- `GET /api/health` - Check server status and feature availability

## 🔗 Optional Features (Requires GWS CLI)

These features require GWS CLI to be installed and authenticated:

### Google Workspace Integration
- 🔗 Access Google Docs
- 🔗 Access Google Drive files
- 🔗 Create and update Google Docs
- 🔗 Export Google Docs as PDF
- 🔗 List and manage Google Drive files

### API Endpoints (Requires GWS CLI)
- `GET /api/gws/docs/:documentId` - Get a Google Doc
- `POST /api/gws/docs/create` - Create a new Google Doc
- `POST /api/gws/docs/:documentId/update` - Update a Google Doc
- `GET /api/gws/drive/files` - List Google Drive files
- `GET /api/gws/drive/files/:fileId` - Get a Google Drive file
- `GET /api/gws/docs/:documentId/export` - Export Google Doc as PDF

If GWS CLI is not installed, these endpoints return a helpful error message with installation instructions.

## Quick Start (Without GWS CLI)

1. **Set up environment:**
   ```bash
   cd server
   cp .env.example .env
   # Edit .env and add your GEMINI_API_KEY
   ```

2. **Install dependencies:**
   ```bash
   npm install
   cd ../client
   npm install
   ```

3. **Run the app:**
   ```bash
   cd ..
   npm run dev
   ```

4. **Use the app:**
   - Open http://localhost:3000
   - Upload any document (PDF, DOCX, XLSX, TXT, images)
   - Get AI-powered analysis instantly!

That's it! No GWS CLI needed for core functionality.
