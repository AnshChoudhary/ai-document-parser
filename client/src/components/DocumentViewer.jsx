import React from 'react'
import './DocumentViewer.css'

const DocumentViewer = ({ document }) => {
  if (!document) return null

  const { fileType, fileName } = document

  if (fileType.startsWith('image/')) {
    return (
      <div className="document-viewer">
        <div className="viewer-header">
          <h3>{fileName}</h3>
          <span className="file-type">{fileType}</span>
        </div>
        <div className="viewer-content">
          <img 
            src={`http://localhost:3001${document.filePath}`}
            alt={fileName}
            className="document-image"
            onError={(e) => {
              e.target.style.display = 'none'
              e.target.parentElement.innerHTML = '<div style="padding: 40px; text-align: center; color: #b3b3b3;">Image preview unavailable</div>'
            }}
          />
        </div>
      </div>
    )
  }

  if (fileType === 'application/pdf') {
    const pdfUrl = `http://localhost:3001${document.filePath}`
    return (
      <div className="document-viewer">
        <div className="viewer-header">
          <h3>{fileName}</h3>
          <span className="file-type">{fileType}</span>
        </div>
        <div className="viewer-content">
          <iframe
            src={`${pdfUrl}#toolbar=1`}
            title={fileName}
            className="pdf-iframe"
            onError={() => {
              console.error('Failed to load PDF')
            }}
          />
        </div>
      </div>
    )
  }

  return (
    <div className="document-viewer">
      <div className="viewer-header">
        <h3>{fileName}</h3>
        <span className="file-type">{fileType}</span>
      </div>
      <div className="viewer-content">
        <pre className="text-content">{document.extractedText || 'No text content available'}</pre>
      </div>
    </div>
  )
}

export default DocumentViewer
