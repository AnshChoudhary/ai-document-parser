const express = require('express');
const router = express.Router();
const gwsService = require('../services/gwsService');

// Get Google Doc by ID
router.get('/docs/:documentId', async (req, res) => {
  try {
    const { documentId } = req.params;
    const document = await gwsService.getDocument(documentId);
    res.json({ success: true, document });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Create new Google Doc
router.post('/docs/create', async (req, res) => {
  try {
    const { title } = req.body;
    if (!title) {
      return res.status(400).json({ error: 'Title is required' });
    }
    const document = await gwsService.createDocument(title);
    res.json({ success: true, document });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Update Google Doc
router.post('/docs/:documentId/update', async (req, res) => {
  try {
    const { documentId } = req.params;
    const { content } = req.body;
    if (!content) {
      return res.status(400).json({ error: 'Content is required' });
    }
    const result = await gwsService.updateDocument(documentId, content);
    res.json({ success: true, result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// List Google Drive files
router.get('/drive/files', async (req, res) => {
  try {
    const { q } = req.query;
    const files = await gwsService.listFiles(q);
    res.json({ success: true, files });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get Google Drive file
router.get('/drive/files/:fileId', async (req, res) => {
  try {
    const { fileId } = req.params;
    const file = await gwsService.getFile(fileId);
    res.json({ success: true, file });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Export Google Doc
router.get('/docs/:documentId/export', async (req, res) => {
  try {
    const { documentId } = req.params;
    const { mimeType = 'application/pdf' } = req.query;
    const fileBuffer = await gwsService.exportDocument(documentId, mimeType);
    
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="document.pdf"`);
    res.send(fileBuffer);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
