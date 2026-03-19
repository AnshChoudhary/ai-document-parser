import React, { useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import axios from 'axios'
import './DocumentUploader.css'

const DocumentUploader = ({ onDocumentProcessed, onLoadingChange, onError, loading }) => {
  const onDrop = useCallback(async (acceptedFiles) => {
    if (acceptedFiles.length === 0) return

    const file = acceptedFiles[0]
    const formData = new FormData()
    formData.append('document', file)

    onLoadingChange(true)
    onError(null)

    try {
      const response = await axios.post('/api/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      })

      onDocumentProcessed(response.data)
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to process document'
      onError(errorMessage)
      console.error('Upload error:', error)
    } finally {
      onLoadingChange(false)
    }
  }, [onDocumentProcessed, onLoadingChange, onError])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls'],
      'text/plain': ['.txt'],
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
    },
    maxSize: 50 * 1024 * 1024, // 50MB
    multiple: false,
  })

  return (
    <div className="upload-container">
      <div className="upload-header">
        <h2>Drop any document. Watch AI read it.</h2>
        <p>OCR scans every page — text, tables, and fields light up as they're detected.</p>
      </div>

      <div
        {...getRootProps()}
        className={`upload-zone ${isDragActive ? 'active' : ''} ${loading ? 'loading' : ''}`}
      >
        <input {...getInputProps()} />
        {loading ? (
          <div className="loading-content">
            <div className="spinner"></div>
            <p>Processing document with AI...</p>
          </div>
        ) : (
          <div className="upload-content">
            <div className="upload-icon">
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="17 8 12 3 7 8"></polyline>
                <line x1="12" y1="3" x2="12" y2="15"></line>
              </svg>
            </div>
            <h3>{isDragActive ? 'Drop your document here' : 'Upload Files'}</h3>
            <p>Drag and drop or click to browse</p>
            <p className="file-types">Supports: PDF, DOCX, XLSX, TXT, Images</p>
          </div>
        )}
      </div>

      <div className="sample-documents">
        <p>Or try with a sample:</p>
        <div className="sample-buttons">
          <button className="sample-btn" disabled>
            Invoice (PDF document)
          </button>
          <button className="sample-btn" disabled>
            Employee Data (Excel spreadsheet)
          </button>
          <button className="sample-btn" disabled>
            Y Combinator (Web page)
          </button>
        </div>
      </div>
    </div>
  )
}

export default DocumentUploader
