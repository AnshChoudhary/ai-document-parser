import React, { useState, useCallback } from 'react'
import { useDropzone } from 'react-dropzone'
import axios from 'axios'
import './SplitPanel.css'

const SplitContent = ({ document, onDocumentProcessed, onLoadingChange, onError, loading }) => {
  const [splitPages, setSplitPages] = useState([])
  const [splitMode, setSplitMode] = useState('all') // 'all', 'range', 'every'
  const [pageRange, setPageRange] = useState('')
  const [everyNPages, setEveryNPages] = useState(1)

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
    accept: { 'application/pdf': ['.pdf'] },
    maxSize: 50 * 1024 * 1024,
    multiple: false,
  })

  const handleSplitDocument = async () => {
    if (!document) {
      onError('Please upload a PDF first')
      return
    }

    onLoadingChange(true)
    onError(null)

    try {
      const params = {}
      if (splitMode === 'range') {
        params.pageRange = pageRange
      } else if (splitMode === 'every') {
        params.everyNPages = parseInt(everyNPages)
      }

      const response = await axios.post('/api/split', {
        filename: document.filePath.split('/').pop(),
        ...params
      })

      setSplitPages(response.data.pages || [])
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to split document'
      onError(errorMessage)
    } finally {
      onLoadingChange(false)
    }
  }

  const downloadPage = (pageUrl, pageNum) => {
    const link = document.createElement('a')
    link.href = `http://localhost:3001${pageUrl}`
    link.download = `page-${pageNum}.pdf`
    link.click()
  }

  return (
    <div className="split-panel">
      <div className="panel-header-section">
        <h2>Split PDF</h2>
        <p>Split PDFs into individual pages or custom ranges</p>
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
                <h3>{isDragActive ? 'Drop your PDF here' : 'Upload PDF to Split'}</h3>
                <p>Drag and drop or click to browse</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className="split-controls">
            <div className="control-group">
              <label>Split Mode:</label>
              <div className="radio-group">
                <label>
                  <input
                    type="radio"
                    value="all"
                    checked={splitMode === 'all'}
                    onChange={(e) => setSplitMode(e.target.value)}
                  />
                  <span>All Pages</span>
                </label>
                <label>
                  <input
                    type="radio"
                    value="range"
                    checked={splitMode === 'range'}
                    onChange={(e) => setSplitMode(e.target.value)}
                  />
                  <span>Page Range</span>
                </label>
                <label>
                  <input
                    type="radio"
                    value="every"
                    checked={splitMode === 'every'}
                    onChange={(e) => setSplitMode(e.target.value)}
                  />
                  <span>Every N Pages</span>
                </label>
              </div>
            </div>

            {splitMode === 'range' && (
              <div className="control-group">
                <label>Page Range (e.g., 1-5, 10-15):</label>
                <input
                  type="text"
                  value={pageRange}
                  onChange={(e) => setPageRange(e.target.value)}
                  placeholder="1-5"
                  className="input-field"
                />
              </div>
            )}

            {splitMode === 'every' && (
              <div className="control-group">
                <label>Split Every N Pages:</label>
                <input
                  type="number"
                  value={everyNPages}
                  onChange={(e) => setEveryNPages(e.target.value)}
                  min="1"
                  className="input-field"
                />
              </div>
            )}

            <button className="primary-btn" onClick={handleSplitDocument} disabled={loading}>
              {loading ? 'Splitting...' : 'Split Document'}
            </button>
          </div>

          {splitPages.length > 0 && (
            <div className="split-results">
              <h3>Split Results ({splitPages.length} pages)</h3>
              <div className="pages-grid">
                {splitPages.map((page, idx) => (
                  <div key={idx} className="page-card">
                    <div className="page-number">Page {page.pageNumber || idx + 1}</div>
                    <button
                      className="download-btn-small"
                      onClick={() => downloadPage(page.url, page.pageNumber || idx + 1)}
                    >
                      Download
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default SplitContent
