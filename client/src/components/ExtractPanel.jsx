import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import axios from 'axios'
import './ExtractPanel.css'

const ExtractPanel = ({ document, analysis, onDocumentProcessed, onLoadingChange, onError, loading }) => {
  const [extractMode, setExtractMode] = useState('fields') // 'fields', 'tables', 'text', 'custom'
  const [extractedData, setExtractedData] = useState(null)
  const [customQuery, setCustomQuery] = useState('')
  const [selectedFields, setSelectedFields] = useState([])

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
      let response
      
      if (extractMode === 'custom' && customQuery) {
        response = await axios.post('/api/extract', {
          filename: document.filePath.split('/').pop(),
          query: customQuery,
          mode: 'custom'
        })
      } else {
        response = await axios.post('/api/extract', {
          filename: document.filePath.split('/').pop(),
          mode: extractMode
        })
      }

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
    
    const dataStr = JSON.stringify(extractedData, null, 2)
    const dataBlob = new Blob([dataStr], { type: 'application/json' })
    const url = URL.createObjectURL(dataBlob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'extracted-data.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="extract-panel">
      <div className="panel-header-section">
        <h2>Extract Data</h2>
        <p>Extract specific information from your documents</p>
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
              <label>Extraction Mode:</label>
              <div className="radio-group">
                <label>
                  <input
                    type="radio"
                    value="fields"
                    checked={extractMode === 'fields'}
                    onChange={(e) => setExtractMode(e.target.value)}
                  />
                  <span>Form Fields</span>
                </label>
                <label>
                  <input
                    type="radio"
                    value="tables"
                    checked={extractMode === 'tables'}
                    onChange={(e) => setExtractMode(e.target.value)}
                  />
                  <span>Tables</span>
                </label>
                <label>
                  <input
                    type="radio"
                    value="text"
                    checked={extractMode === 'text'}
                    onChange={(e) => setExtractMode(e.target.value)}
                  />
                  <span>Text Content</span>
                </label>
                <label>
                  <input
                    type="radio"
                    value="custom"
                    checked={extractMode === 'custom'}
                    onChange={(e) => setExtractMode(e.target.value)}
                  />
                  <span>Custom Query</span>
                </label>
              </div>
            </div>

            {extractMode === 'custom' && (
              <div className="control-group">
                <label>Custom Extraction Query:</label>
                <textarea
                  value={customQuery}
                  onChange={(e) => setCustomQuery(e.target.value)}
                  placeholder="e.g., Extract all email addresses, phone numbers, and dates from this document"
                  className="textarea-field"
                  rows="3"
                />
              </div>
            )}

            <button className="primary-btn" onClick={handleExtract} disabled={loading}>
              {loading ? 'Extracting...' : 'Extract Data'}
            </button>
          </div>

          {extractedData && (
            <div className="extract-results">
              <div className="results-header">
                <h3>Extracted Data</h3>
                <button className="download-btn-small" onClick={downloadExtracted}>
                  Download JSON
                </button>
              </div>
              <div className="results-content">
                <pre>{JSON.stringify(extractedData, null, 2)}</pre>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default ExtractPanel
