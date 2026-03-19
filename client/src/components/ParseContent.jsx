import React, { useCallback, useState } from 'react'
import { useDropzone } from 'react-dropzone'
import axios from 'axios'
import './SampleDocuments.css'
import DocumentViewer from './DocumentViewer'
import AnalysisDisplay from './AnalysisDisplay'
import SampleDocuments from './SampleDocuments'

const ParseContent = ({ document, analysis, loading, onDocumentProcessed, onLoadingChange, onError, onReset }) => {
  const [uploadStatus, setUploadStatus] = useState(null) // 'uploading', 'uploaded', 'processing'

  const onDrop = useCallback(async (acceptedFiles) => {
    if (acceptedFiles.length === 0) return

    const file = acceptedFiles[0]
    const formData = new FormData()
    formData.append('document', file)

    setUploadStatus('uploading')
    onLoadingChange(true)
    onError(null)

    try {
      // Show upload success immediately
      setUploadStatus('uploaded')
      
      const response = await axios.post('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      
      setUploadStatus('processing')
      onDocumentProcessed(response.data)
      setUploadStatus(null)
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to process document'
      onError(errorMessage)
      setUploadStatus(null)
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
      'text/plain': ['.txt'],
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
    },
    maxSize: 50 * 1024 * 1024,
    multiple: false,
  })

  if (document) {
    return (
      <div className="parse-results">
        <div className="document-viewer-container">
          <DocumentViewer document={document} />
        </div>
        <div className="analysis-display-container">
          <AnalysisDisplay analysis={analysis} document={document} onReset={onReset} />
        </div>
      </div>
    )
  }

  return (
    <div className="parse-content">
      {uploadStatus === 'uploaded' && (
        <div className="upload-success-message">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
            <polyline points="22 4 12 14.01 9 11.01"></polyline>
          </svg>
          <span>File uploaded successfully! Processing with AI...</span>
        </div>
      )}
      
      <div
        {...getRootProps()}
        className={`upload-zone ${isDragActive ? 'active' : ''} ${loading ? 'loading' : ''}`}
      >
        <input {...getInputProps()} />
        {loading || uploadStatus === 'uploading' ? (
          <div className="upload-loading">
            <div className="scan-animation">
              <div className="scan-line"></div>
            </div>
            <p>{uploadStatus === 'uploading' ? 'Uploading file...' : 'Processing document with AI...'}</p>
          </div>
        ) : (
          <>
            <div className="upload-icon-container">
              <div className="document-icon">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="16" y1="13" x2="8" y2="13"></line>
                  <line x1="16" y1="17" x2="8" y2="17"></line>
                  <polyline points="10 9 9 9 8 9"></polyline>
                </svg>
                <div className="scan-line-animation"></div>
              </div>
            </div>
            <div className="upload-text">
              <h3>Drop any document. Watch AI read it.</h3>
              <p>OCR scans every page — text, tables, and fields light up as they're detected.</p>
            </div>
            <button className="upload-btn">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="17 8 12 3 7 8"></polyline>
                <line x1="12" y1="3" x2="12" y2="15"></line>
              </svg>
              Upload Files
            </button>
            <div className="upload-dots">
              <span></span>
              <span></span>
              <span></span>
            </div>
          </>
        )}
      </div>

      <SampleDocuments />
    </div>
  )
}

export default ParseContent
