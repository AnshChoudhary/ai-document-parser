import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import axios from 'axios'
import './ExtractPanel.css'

const ExtractContent = ({ document, analysis, onDocumentProcessed, onLoadingChange, onError, loading }) => {
  const [extractedData, setExtractedData] = useState(null)
  const [exportFormat, setExportFormat] = useState('json') // 'json' or 'excel'

  const onDrop = useCallback(async (acceptedFiles) => {
    if (acceptedFiles.length === 0) return

    const file = acceptedFiles[0]
    const formData = new FormData()
    formData.append('document', file)

    onLoadingChange(true)
    onError(null)

    try {
      const response = await axios.post('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      onDocumentProcessed(response.data)
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to process document'
      onError(errorMessage)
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
      'image/png': ['.png'],
      'image/jpeg': ['.jpg', '.jpeg'],
    },
    maxSize: 50 * 1024 * 1024,
    multiple: false,
  })

  const handleExtract = async () => {
    if (!document) {
      onError('Please upload a document first')
      return
    }

    onLoadingChange(true)
    onError(null)

    try {
      const response = await axios.post('/api/extract', {
        filename: document.filePath.split('/').pop(),
        fileType: document.fileType,
        exportFormat: exportFormat
      })

      setExtractedData(response.data)
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to extract data'
      onError(errorMessage)
    } finally {
      onLoadingChange(false)
    }
  }

  const downloadExtracted = () => {
    if (!extractedData) return
    
    if (extractedData.excelFile) {
      // Download Excel file
      const link = document.createElement('a')
      link.href = `http://localhost:3001${extractedData.excelFile}`
      link.download = extractedData.excelFilename || 'extracted-data.xlsx'
      link.click()
    } else {
      // Download JSON
      const dataStr = JSON.stringify(extractedData.data, null, 2)
      const dataBlob = new Blob([dataStr], { type: 'application/json' })
      const url = URL.createObjectURL(dataBlob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'extracted-data.json'
      link.click()
      URL.revokeObjectURL(url)
    }
  }

  return (
    <div className="extract-panel">
      <div className="panel-header-section">
        <h2>Extract Structured Data</h2>
        <p>Extract entities, tables, and key-value pairs from your documents</p>
      </div>

      {!document ? (
        <div className="upload-section">
          <div {...getRootProps()} className={`upload-zone ${isDragActive ? 'active' : ''} ${loading ? 'loading' : ''}`}>
            <input {...getInputProps()} />
            {loading ? (
              <div className="loading-content">
                <div className="spinner"></div>
                <p>Processing document...</p>
              </div>
            ) : (
              <div className="upload-content">
                <div className="upload-icon">📄</div>
                <h3>{isDragActive ? 'Drop your document here' : 'Upload Document to Extract'}</h3>
                <p>Drag and drop or click to browse</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="extract-controls">
            <div className="control-group">
              <label>Export Format:</label>
              <div className="radio-group">
                <label>
                  <input
                    type="radio"
                    value="json"
                    checked={exportFormat === 'json'}
                    onChange={(e) => setExportFormat(e.target.value)}
                  />
                  <span>JSON</span>
                </label>
                <label>
                  <input
                    type="radio"
                    value="excel"
                    checked={exportFormat === 'excel'}
                    onChange={(e) => setExportFormat(e.target.value)}
                  />
                  <span>Excel</span>
                </label>
              </div>
            </div>

            <button className="primary-btn" onClick={handleExtract} disabled={loading}>
              {loading ? 'Extracting...' : 'Extract Data'}
            </button>
          </div>

          {extractedData && (
            <div className="extract-results">
              <div className="results-header">
                <h3>Extracted Data</h3>
                <button className="download-btn-small" onClick={downloadExtracted}>
                  Download {exportFormat === 'excel' ? 'Excel' : 'JSON'}
                </button>
              </div>
              
              <div className="results-summary">
                {extractedData.data.entities && extractedData.data.entities.length > 0 && (
                  <div className="summary-item">
                    <strong>{extractedData.data.entities.length}</strong> entities found
                  </div>
                )}
                {extractedData.data.tables && extractedData.data.tables.length > 0 && (
                  <div className="summary-item">
                    <strong>{extractedData.data.tables.length}</strong> tables found
                  </div>
                )}
                {extractedData.data.keyValuePairs && extractedData.data.keyValuePairs.length > 0 && (
                  <div className="summary-item">
                    <strong>{extractedData.data.keyValuePairs.length}</strong> key-value pairs
                  </div>
                )}
              </div>

              <div className="results-content">
                <pre>{JSON.stringify(extractedData.data, null, 2)}</pre>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default ExtractContent
