const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const pdfParse = require('pdf-parse');
const { PDFDocument } = require('pdf-lib');
const mammoth = require('mammoth');
const XLSX = require('xlsx');
const { fillPDFForm, getPDFFormFields } = require('./utils/pdfFormFiller');
const { extractStructuredData, convertToExcelFormat } = require('./utils/extractData');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('uploads'));

// Check if GWS CLI is available and conditionally load routes
(async () => {
  try {
    await execPromise('gws --version');
    const gwsRoutes = require('./routes/gws');
    app.use('/api/gws', gwsRoutes);
    console.log('✅ GWS CLI detected - Google Workspace features enabled');
  } catch (error) {
    // Placeholder route for when GWS is not available
    app.use('/api/gws', (req, res) => {
      res.status(503).json({
        error: 'GWS CLI not available',
        message: 'Google Workspace features require GWS CLI to be installed. Install it with: npm install -g @googleworkspace/cli',
        available: false
      });
    });
    console.log('ℹ️  GWS CLI not found - Google Workspace features disabled');
    console.log('   Core document parsing features are still available');
    console.log('   Install GWS CLI for Google Workspace integration: npm install -g @googleworkspace/cli');
  }
})();

// Initialize Gemini AI
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /pdf|docx|xlsx|xls|txt|png|jpg|jpeg/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, DOCX, XLSX, images, and TXT files are allowed.'));
    }
  }
});

// Helper function to extract text from PDF
async function extractTextFromPDF(filePath) {
  try {
    const dataBuffer = fs.readFileSync(filePath);
    const data = await pdfParse(dataBuffer);
    return data.text;
  } catch (error) {
    throw new Error(`Error extracting text from PDF: ${error.message}`);
  }
}

// Helper function to extract text from DOCX
async function extractTextFromDOCX(filePath) {
  try {
    const result = await mammoth.extractRawText({ path: filePath });
    return result.value;
  } catch (error) {
    throw new Error(`Error extracting text from DOCX: ${error.message}`);
  }
}

// Helper function to extract text from Excel
async function extractTextFromExcel(filePath) {
  try {
    const workbook = XLSX.readFile(filePath);
    let text = '';
    workbook.SheetNames.forEach(sheetName => {
      const sheet = workbook.Sheets[sheetName];
      text += XLSX.utils.sheet_to_txt(sheet) + '\n';
    });
    return text;
  } catch (error) {
    throw new Error(`Error extracting text from Excel: ${error.message}`);
  }
}

// Helper function to process document with Gemini
async function processDocumentWithGemini(filePath, fileType, extractedText) {
  try {
    let prompt = '';
    
    if (fileType === 'application/pdf') {
      // For PDFs, we can send the file directly to Gemini
      const fileData = fs.readFileSync(filePath);
      const base64Data = fileData.toString('base64');
      
      prompt = `Analyze this PDF document and extract:
1. All text content with proper formatting
2. Tables and their data
3. Form fields (if any)
4. Key information and structure
5. Any images or diagrams descriptions

Provide a structured JSON response with:
- text: extracted text content
- tables: array of tables with headers and rows
- formFields: array of form fields if present
- structure: document structure (headings, sections)
- summary: brief summary of the document`;
      
      const result = await model.generateContent([
        {
          inlineData: {
            data: base64Data,
            mimeType: 'application/pdf'
          }
        },
        prompt
      ]);
      
      return result.response.text();
    } else {
      // For other formats, use extracted text
      prompt = `Analyze this document and extract:
1. All text content with proper formatting
2. Tables and their data (if present)
3. Key information and structure
4. Summary

Document content:
${extractedText}

Provide a structured JSON response with:
- text: extracted text content
- tables: array of tables with headers and rows
- structure: document structure (headings, sections)
- summary: brief summary of the document`;
      
      const result = await model.generateContent(prompt);
      return result.response.text();
    }
  } catch (error) {
    throw new Error(`Error processing document with Gemini: ${error.message}`);
  }
}

// Routes

// Health check
app.get('/api/health', async (req, res) => {
  let gwsAvailable = false;
  try {
    await execPromise('gws --version');
    gwsAvailable = true;
  } catch (error) {
    gwsAvailable = false;
  }
  
  res.json({ 
    status: 'ok', 
    message: 'AI Document Parser API is running',
    features: {
      documentParsing: true,
      geminiAI: !!process.env.GEMINI_API_KEY,
      googleWorkspace: gwsAvailable
    },
    googleWorkspace: {
      available: gwsAvailable,
      message: gwsAvailable 
        ? 'GWS CLI detected - Google Workspace features enabled'
        : 'GWS CLI not found - Install with: npm install -g @googleworkspace/cli'
    }
  });
});

// Upload and process document
app.post('/api/upload', upload.single('document'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const filePath = req.file.path;
    const fileType = req.file.mimetype;
    const fileName = req.file.originalname;
    const fileExtension = path.extname(fileName).toLowerCase();

    let extractedText = '';

    // Extract text based on file type
    if (fileType === 'application/pdf') {
      extractedText = await extractTextFromPDF(filePath);
    } else if (fileType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
      extractedText = await extractTextFromDOCX(filePath);
    } else if (fileType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || 
               fileType === 'application/vnd.ms-excel') {
      extractedText = await extractTextFromExcel(filePath);
    } else if (fileType.startsWith('text/')) {
      extractedText = fs.readFileSync(filePath, 'utf-8');
    } else if (fileType.startsWith('image/')) {
      // For images, we'll send directly to Gemini
      extractedText = '';
    }

    // Process with Gemini AI
    const aiAnalysis = await processDocumentWithGemini(filePath, fileType, extractedText);

    // Parse AI response (try to extract JSON if present)
    let parsedAnalysis;
    try {
      // Try to extract JSON from the response
      const jsonMatch = aiAnalysis.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsedAnalysis = JSON.parse(jsonMatch[0]);
      } else {
        parsedAnalysis = { raw: aiAnalysis, text: extractedText };
      }
    } catch (e) {
      parsedAnalysis = { raw: aiAnalysis, text: extractedText };
    }

    res.json({
      success: true,
      fileName: fileName,
      fileType: fileType,
      filePath: `/uploads/${req.file.filename}`,
      extractedText: extractedText,
      aiAnalysis: parsedAnalysis,
      uploadDate: new Date().toISOString()
    });

  } catch (error) {
    console.error('Error processing document:', error);
    res.status(500).json({ 
      error: 'Error processing document', 
      message: error.message 
    });
  }
});

// Get processed document
app.get('/api/document/:filename', (req, res) => {
  const filename = req.params.filename;
  const filePath = path.join(__dirname, 'uploads', filename);
  
  if (fs.existsSync(filePath)) {
    res.sendFile(filePath);
  } else {
    res.status(404).json({ error: 'File not found' });
  }
});

// Process text with Gemini (for custom queries)
app.post('/api/analyze', async (req, res) => {
  try {
    const { text, query } = req.body;
    
    if (!text) {
      return res.status(400).json({ error: 'Text is required' });
    }

    const prompt = query 
      ? `${query}\n\nDocument content:\n${text}`
      : `Analyze this document and provide:\n1. Summary\n2. Key points\n3. Important information\n\nDocument:\n${text}`;

    const result = await model.generateContent(prompt);
    const response = result.response.text();

    res.json({
      success: true,
      analysis: response,
      query: query || 'General analysis'
    });

  } catch (error) {
    console.error('Error analyzing text:', error);
    res.status(500).json({ 
      error: 'Error analyzing text', 
      message: error.message 
    });
  }
});

// Get PDF form fields
app.get('/api/pdf/form-fields/:filename', async (req, res) => {
  try {
    const filename = req.params.filename;
    const filePath = path.join(__dirname, 'uploads', filename);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    const formFields = await getPDFFormFields(filePath, {
      detectStatic: true,
      model,
    });
    const fieldStrategy = formFields.some((field) => field.source === 'overlay') ? 'overlay' : 'acro';
    res.json({
      success: true,
      formFields: formFields,
      fieldStrategy,
    });

  } catch (error) {
    console.error('Error reading PDF form fields:', error);
    res.status(500).json({ 
      error: 'Error reading PDF form fields', 
      message: error.message 
    });
  }
});

// Map extracted data to form fields using AI
app.post('/api/pdf/map-data/:filename', async (req, res) => {
  try {
    const filename = req.params.filename;
    const { sourceData, formFields } = req.body;
    
    const filePath = path.join(__dirname, 'uploads', filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    // Use Gemini to intelligently map source data to form fields
    const fieldDescriptions = formFields.map((field) => {
      const descriptor = field.label && field.label !== field.name
        ? `${field.name} / ${field.label}`
        : field.name;
      const extraDetails = [
        field.type || 'text',
        field.page ? `page ${field.page}` : null,
        field.instructions || null,
      ].filter(Boolean).join(', ');

      return `- ${descriptor} (${extraDetails})`;
    }).join('\n');
    
    const prompt = `You are mapping extracted data from a source document to PDF form fields.

PDF Form Fields:
${fieldDescriptions}

Extracted Data from Source Document:
${JSON.stringify(sourceData, null, 2)}

Map the extracted data to the form fields intelligently. Consider:
- Field names and their likely meanings
- Data types (dates, amounts, names, addresses, etc.)
- Key-value pairs that match field names
- Entities that match field purposes

Return a JSON object mapping field names to values. Only include fields that have matching data.
Format: {"fieldName": "value", "anotherField": "value"}

Example: If form has "firstName" and source has {"entities": [{"type": "person", "value": "John Doe"}]}, map to {"firstName": "John Doe"}`;

    try {
      const result = await model.generateContent(prompt);
      const responseText = result.response.text();
      const jsonMatch = responseText.match(/\{[\s\S]*\}/);
      
      if (jsonMatch) {
        let mappedData;
        try {
          mappedData = JSON.parse(jsonMatch[0]);
        } catch (e) {
          // Try cleaning the JSON
          const cleaned = jsonMatch[0].replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
          mappedData = JSON.parse(cleaned);
        }
        
        res.json({
          success: true,
          mappedData: mappedData,
          mappedFields: Object.keys(mappedData).length
        });
      } else {
        res.status(500).json({ error: 'Failed to parse AI mapping response' });
      }
    } catch (e) {
      console.error('AI mapping error:', e);
      res.status(500).json({ 
        error: 'Failed to map data', 
        message: e.message 
      });
    }

  } catch (error) {
    console.error('Error mapping data:', error);
    res.status(500).json({ 
      error: 'Error mapping data', 
      message: error.message 
    });
  }
});

// Fill PDF form with smart mapping (qomplement-style)
app.post('/api/pdf/fill-form/:filename', upload.none(), async (req, res) => {
  try {
    const filename = req.params.filename;
    const { formData, mode = 'smart', sourceData } = req.body;
    const filePath = path.join(__dirname, 'uploads', filename);
    
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    let dataToFill = formData || {};

    // Smart mode: Map extracted data to form fields intelligently
    if (mode === 'smart' && sourceData) {
      // Use Gemini to intelligently map source data to form fields
      const formFields = await getPDFFormFields(filePath, {
        detectStatic: true,
        model,
      });
      const fieldNames = formFields.map((field) => {
        return field.label && field.label !== field.name
          ? `${field.name} (${field.label}, ${field.type || 'text'})`
          : `${field.name} (${field.type || 'text'})`;
      }).join(', ');
      
      const prompt = `Map the following extracted data to these PDF form fields: ${fieldNames}

Extracted data:
${JSON.stringify(sourceData, null, 2)}

Return a JSON object mapping field names to values. Only include fields that have matching data.
Format: {"fieldName": "value", ...}`;

      try {
        const result = await model.generateContent(prompt);
        const responseText = result.response.text();
        const jsonMatch = responseText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const mappedData = JSON.parse(jsonMatch[0]);
          dataToFill = { ...dataToFill, ...mappedData };
        }
      } catch (e) {
        console.warn('Smart mapping failed, using direct mapping:', e.message);
      }
    }

    const outputFilename = `filled-${Date.now()}-${filename}`;
    const outputPath = path.join(__dirname, 'uploads', outputFilename);
    
    const detectedFields = await getPDFFormFields(filePath, {
      detectStatic: true,
      model,
    });
    
    await fillPDFForm(filePath, dataToFill, outputPath, {
      fields: detectedFields,
    });

    const fieldStrategy = detectedFields.some((field) => field.source === 'overlay') ? 'overlay' : 'acro';

    res.json({
      success: true,
      message: 'PDF form filled successfully',
      filePath: `/uploads/${outputFilename}`,
      filename: outputFilename,
      mode: mode,
      fieldStrategy,
    });

  } catch (error) {
    console.error('Error filling PDF form:', error);
    res.status(500).json({ 
      error: 'Error filling PDF form', 
      message: error.message 
    });
  }
});

// Split PDF into pages
app.post('/api/split', upload.single('document'), async (req, res) => {
  try {
    let filePath;
    let fileName;

    if (req.file) {
      // New upload
      filePath = req.file.path;
      fileName = req.file.filename;
    } else if (req.body.filename) {
      // Use existing file
      filePath = path.join(__dirname, 'uploads', req.body.filename);
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({ error: 'File not found' });
      }
      fileName = req.body.filename;
    } else {
      return res.status(400).json({ error: 'No file provided' });
    }

    const pdfDoc = await PDFDocument.load(fs.readFileSync(filePath));
    const totalPages = pdfDoc.getPageCount();
    const pages = [];

    // Parse page range or split every N pages
    let pageRanges = [];
    if (req.body.pageRange) {
      // Parse ranges like "1-5,10-15"
      const ranges = req.body.pageRange.split(',');
      ranges.forEach(range => {
        const [start, end] = range.split('-').map(n => parseInt(n.trim()));
        if (start && end) {
          for (let i = start; i <= end && i <= totalPages; i++) {
            pageRanges.push(i - 1); // 0-indexed
          }
        } else if (start) {
          pageRanges.push(start - 1);
        }
      });
    } else if (req.body.everyNPages) {
      const n = parseInt(req.body.everyNPages);
      for (let i = 0; i < totalPages; i += n) {
        pageRanges.push(i);
      }
    } else {
      // Split all pages
      for (let i = 0; i < totalPages; i++) {
        pageRanges.push(i);
      }
    }

    // Create individual PDFs for each page
    for (let i = 0; i < pageRanges.length; i++) {
      const pageIndex = pageRanges[i];
      const newPdf = await PDFDocument.create();
      const [copiedPage] = await newPdf.copyPages(pdfDoc, [pageIndex]);
      newPdf.addPage(copiedPage);

      const pageBytes = await newPdf.save();
      const pageFileName = `split-${Date.now()}-page-${pageIndex + 1}.pdf`;
      const pagePath = path.join(__dirname, 'uploads', pageFileName);
      fs.writeFileSync(pagePath, pageBytes);

      pages.push({
        pageNumber: pageIndex + 1,
        url: `/uploads/${pageFileName}`,
        filename: pageFileName
      });
    }

    res.json({
      success: true,
      totalPages: totalPages,
      splitPages: pages.length,
      pages: pages
    });

  } catch (error) {
    console.error('Error splitting PDF:', error);
    res.status(500).json({ 
      error: 'Error splitting PDF', 
      message: error.message 
    });
  }
});

// Extract structured data from document (qomplement-style)
app.post('/api/extract', async (req, res) => {
  try {
    const { filename, exportFormat, fileType } = req.body;

    if (!filename) {
      return res.status(400).json({ error: 'Filename is required' });
    }

    const filePath = path.join(__dirname, 'uploads', filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    // Extract structured data using Gemini
    const extractedData = await extractStructuredData(filePath, fileType || 'application/pdf', genAI, model);

    let responseData = {
      success: true,
      data: extractedData
    };

    // Export to Excel if requested
    if (exportFormat === 'excel') {
      const excelRows = convertToExcelFormat(extractedData);
      const workbook = XLSX.utils.book_new();
      const worksheet = XLSX.utils.aoa_to_sheet(excelRows);
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Extracted Data');
      
      const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
      const excelFilename = `extracted-${Date.now()}.xlsx`;
      const excelPath = path.join(__dirname, 'uploads', excelFilename);
      fs.writeFileSync(excelPath, excelBuffer);
      
      responseData.excelFile = `/uploads/${excelFilename}`;
      responseData.excelFilename = excelFilename;
    }

    res.json(responseData);

  } catch (error) {
    console.error('Error extracting data:', error);
    res.status(500).json({ 
      error: 'Error extracting data', 
      message: error.message 
    });
  }
});

// Start server
const server = app.listen(PORT, async () => {
  console.log(`\n🚀 AI Document Parser Server running on http://localhost:${PORT}`);
  console.log(`\n📋 Features:`);
  console.log(`   ✅ Document Parsing: Enabled`);
  console.log(`   ${process.env.GEMINI_API_KEY ? '✅' : '⚠️ '} Gemini AI: ${process.env.GEMINI_API_KEY ? 'Configured' : 'Not configured - Set GEMINI_API_KEY in .env'}`);
  
  // Check GWS availability
  try {
    await execPromise('gws --version');
    console.log(`   ✅ Google Workspace: Available`);
  } catch (error) {
    console.log(`   ℹ️  Google Workspace: Not available (optional)`);
    console.log(`      Install with: npm install -g @googleworkspace/cli`);
  }
  console.log(``);
});

// Handle server errors
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`\n❌ Error: Port ${PORT} is already in use.`);
    console.error(`   Please free the port or change PORT in .env file`);
    console.error(`   To find and kill the process: lsof -ti:${PORT} | xargs kill -9\n`);
    process.exit(1);
  } else {
    console.error('Server error:', error);
    process.exit(1);
  }
});
