# AI Document Parser

An AI-powered document processing tool that uses Google's Gemini API for intelligent document analysis and Google Workspace CLI (GWS) for Google Workspace integration. Similar to [Qomplement](https://app.qomplement.com/), this tool can parse, extract, and analyze documents with OCR capabilities.

## Features

- 📄 **Multi-format Support**: PDF, DOCX, XLSX, TXT, and images
- 🤖 **AI-Powered Analysis**: Uses Gemini API for intelligent document understanding
- 🔍 **OCR Capabilities**: Extract text from scanned documents and images
- 📊 **Table Extraction**: Automatically detects and extracts tables from documents
- 📝 **Form Field Detection**: Identifies and extracts form fields from PDFs
- ✏️ **PDF Form Filling**: Fill PDF forms programmatically
- 🧠 **Static PDF Overlay Filling**: Detects input regions in non-fillable PDFs with Gemini and overlays text, dates, multiline content, and checkmarks by page coordinates
- 🔗 **Google Workspace Integration** (Optional): Connect with Google Docs and Drive via GWS CLI
- 🎨 **Modern UI**: Beautiful, responsive interface inspired by Qomplement

**All core features work without GWS CLI!** Google Workspace integration is optional.

## Prerequisites

- Node.js (v16 or higher)
- npm or yarn
- Google Gemini API key ([Get one here](https://makersuite.google.com/app/apikey))
- **Optional**: Google Workspace CLI (gws) for Google Workspace integration ([Installation guide](https://github.com/googleworkspace/cli))

## Installation

1. **Clone or navigate to the project directory:**
   ```bash
   cd ai-document-parser
   ```

2. **Install root dependencies:**
   ```bash
   npm install
   ```

3. **Install server dependencies:**
   ```bash
   cd server
   npm install
   ```

4. **Install client dependencies:**
   ```bash
   cd ../client
   npm install
   ```

5. **Set up environment variables:**
   ```bash
   cd ../server
   cp .env.example .env
   ```
   
   Edit `.env` and add your Gemini API key:
   ```
   GEMINI_API_KEY=your_gemini_api_key_here
   PORT=3001
   ```

6. **Install and configure GWS CLI (Optional - for Google Workspace features):**
   ```bash
   # Install GWS CLI (if not already installed)
   npm install -g @googleworkspace/cli
   
   # Follow setup guide: GWS_SETUP.md
   # Authenticate with Google Workspace
   gws auth login
   ```
   
   **Note**: GWS CLI is optional. The core document parsing features work without it!

## Usage

### Development Mode

Run both server and client concurrently:

```bash
npm run dev
```

This will start:
- Backend API server on `http://localhost:3001`
- Frontend development server on `http://localhost:3000`

### Production Mode

1. **Build the frontend:**
   ```bash
   cd client
   npm run build
   ```

2. **Start the server:**
   ```bash
   cd ../server
   npm start
   ```

## API Endpoints

### Document Processing

- `POST /api/upload` - Upload and process a document
- `GET /api/document/:filename` - Get a processed document
- `POST /api/analyze` - Analyze text with custom queries

### PDF Form Operations

- `GET /api/pdf/form-fields/:filename` - Get detected PDF fields from a PDF. For native AcroForms this returns actual form fields; for static forms it uses Gemini to detect fillable regions and returns `fieldStrategy: "overlay"`.
- `POST /api/pdf/fill-form/:filename` - Fill a PDF with data. Native forms are filled directly; static forms are filled by drawing text/checkmarks back onto the PDF at AI-detected coordinates.

### Static PDF Form Filling

The form filler supports two PDF strategies:

- `acro`: Standard interactive PDF forms with native AcroForm fields
- `overlay`: Static PDFs with no native fields, where Gemini detects fillable regions from page images and the server draws values back onto the PDF with `pdf-lib`

Overlay filling currently supports:

- Single-line text fields
- Date fields
- Multiline text areas
- Checkboxes / tick boxes

This allows forms like visa, passport, and consulate application PDFs to be filled even when they are visually structured forms instead of true interactive PDFs.

### Google Workspace (GWS) - Optional

*These endpoints require GWS CLI to be installed and authenticated.*

- `GET /api/gws/docs/:documentId` - Get a Google Doc
- `POST /api/gws/docs/create` - Create a new Google Doc
- `POST /api/gws/docs/:documentId/update` - Update a Google Doc
- `GET /api/gws/drive/files` - List Google Drive files
- `GET /api/gws/drive/files/:fileId` - Get a Google Drive file
- `GET /api/gws/docs/:documentId/export` - Export Google Doc as PDF

If GWS CLI is not installed, these endpoints will return a 503 error with instructions.

## Project Structure

```
ai-document-parser/
├── server/                 # Backend API server
│   ├── index.js           # Main server file
│   ├── routes/            # API routes
│   │   └── gws.js        # Google Workspace routes
│   ├── services/          # Business logic
│   │   └── gwsService.js  # GWS CLI integration
│   ├── utils/             # Utility functions
│   │   └── pdfFormFiller.js # PDF form operations
│   └── uploads/           # Uploaded files storage
├── client/                # Frontend React app
│   ├── src/
│   │   ├── components/    # React components
│   │   │   ├── DocumentUploader.jsx
│   │   │   ├── DocumentViewer.jsx
│   │   │   └── AnalysisPanel.jsx
│   │   ├── App.jsx        # Main app component
│   │   └── main.jsx       # Entry point
│   └── index.html
└── package.json           # Root package.json
```

## How It Works

1. **Document Upload**: Users upload documents via drag-and-drop or file browser
2. **Text Extraction**: The server extracts text based on file type (PDF, DOCX, Excel, etc.)
3. **AI Analysis**: Gemini API analyzes the document content, extracting:
   - Text content with formatting
   - Tables and structured data
   - Form fields (for native PDFs)
   - Fillable regions for static PDFs via coordinate-based overlay detection
   - Document structure
   - Summary and key information
4. **Form Filling**: The app maps extracted source data to either native form fields or AI-detected overlay fields
5. **Display Results**: The frontend displays both the original document and AI analysis side-by-side

## Technologies Used

### Backend
- Express.js - Web framework
- Google Generative AI (Gemini) - AI document processing
- Multer - File upload handling
- pdf-parse - PDF text extraction
- pdf-lib - PDF manipulation
- mammoth - DOCX parsing
- xlsx - Excel parsing

### Frontend
- React - UI framework
- Vite - Build tool
- React Dropzone - File upload component
- React Markdown - Markdown rendering
- Axios - HTTP client

## Configuration

### Gemini API Model

By default, the app uses `gemini-2.5-flash`. You can change this in `server/index.js`:

```javascript
const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
```

Available models:
- `gemini-2.5-flash` - Fast and efficient (default)
- `gemini-1.5-pro` - Best for complex documents
- `gemini-1.5-flash` - Faster alternative for simpler documents

### File Size Limits

Default file size limit is 50MB. Change in `server/index.js`:

```javascript
limits: { fileSize: 50 * 1024 * 1024 } // Adjust as needed
```

## Troubleshooting

### Gemini API Errors
- Ensure your API key is correctly set in `.env`
- Check your API quota and billing status
- Verify the API key has access to Gemini models

### GWS CLI Issues (Optional Feature)
- GWS CLI is optional - core features work without it
- If you want Google Workspace features, make sure GWS CLI is installed: `gws --version`
- Authenticate: `gws auth login`
- Check permissions for Google Workspace APIs

### File Upload Issues
- Ensure the `uploads/` directory exists and is writable
- Check file size limits
- Verify file type is supported

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT License - feel free to use this project for your own purposes.

## Acknowledgments

- Inspired by [Qomplement](https://app.qomplement.com/)
- Powered by [Google Gemini API](https://ai.google.dev/)
- Uses [Google Workspace CLI](https://github.com/googleworkspace/cli)
