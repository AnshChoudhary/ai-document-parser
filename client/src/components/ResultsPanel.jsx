import React, { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import './ResultsPanel.css'

const settingItemStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  padding: '12px 0',
  borderBottom: '1px solid #2a2a2a',
  fontSize: '14px'
}

const settingItemStyleLabel = {
  color: '#b3b3b3',
  fontWeight: 500
}

const settingItemStyleValue = {
  color: '#ffffff'
}

const ResultsPanel = ({ document, analysis, onReset }) => {
  const [activeTab, setActiveTab] = useState('results')

  const formatAnalysis = () => {
    if (!analysis) return 'No analysis available'

    if (typeof analysis === 'object') {
      if (analysis.raw) {
        return analysis.raw
      }
      
      let formatted = ''
      if (analysis.summary) {
        formatted += `## Summary\n\n${analysis.summary}\n\n`
      }
      if (analysis.text) {
        formatted += `## Extracted Text\n\n${analysis.text}\n\n`
      }
      if (analysis.tables && analysis.tables.length > 0) {
        formatted += `## Tables\n\n`
        analysis.tables.forEach((table, idx) => {
          formatted += `### Table ${idx + 1}\n\n`
          if (table.headers) {
            formatted += `| ${table.headers.join(' | ')} |\n`
            formatted += `| ${table.headers.map(() => '---').join(' | ')} |\n`
          }
          if (table.rows) {
            table.rows.forEach(row => {
              formatted += `| ${row.join(' | ')} |\n`
            })
          }
          formatted += '\n'
        })
      }
      if (analysis.formFields && analysis.formFields.length > 0) {
        formatted += `## Form Fields\n\n`
        analysis.formFields.forEach((field, idx) => {
          formatted += `- **${field.name || `Field ${idx + 1}`}**: ${field.value || 'N/A'}\n`
        })
        formatted += '\n'
      }
      
      return formatted || JSON.stringify(analysis, null, 2)
    }

    return analysis
  }

  return (
    <div className="results-panel">
      <div className="results-tabs">
        <button
          className={`results-tab ${activeTab === 'results' ? 'active' : ''}`}
          onClick={() => setActiveTab('results')}
        >
          Results
        </button>
        <button
          className={`results-tab ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          Settings
        </button>
      </div>

      <div className="results-content">
        {activeTab === 'results' ? (
          <>
            <div className="results-header">
              <h3 className="results-title">Results</h3>
              <button className="download-btn">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="7 10 12 15 17 10"></polyline>
                  <line x1="12" y1="15" x2="12" y2="3"></line>
                </svg>
                Download
              </button>
            </div>
            {analysis ? (
              <div className="results-markdown">
                <ReactMarkdown>{formatAnalysis()}</ReactMarkdown>
              </div>
            ) : (
              <div className="results-empty">
                <div className="results-empty-icon">📄</div>
                <div className="results-empty-text">No results yet</div>
              </div>
            )}
          </>
        ) : (
          <div className="settings-content">
            <h4 className="results-title">Settings</h4>
            {document && (
              <div className="settings-list">
                <div style={settingItemStyle}>
                  <span style={settingItemStyleLabel}>File Name:</span>
                  <span style={settingItemStyleValue}>{document.fileName || 'N/A'}</span>
                </div>
                <div style={settingItemStyle}>
                  <span style={settingItemStyleLabel}>File Type:</span>
                  <span style={settingItemStyleValue}>{document.fileType || 'N/A'}</span>
                </div>
                <div style={settingItemStyle}>
                  <span style={settingItemStyleLabel}>Upload Date:</span>
                  <span style={settingItemStyleValue}>{document.uploadDate ? new Date(document.uploadDate).toLocaleString() : 'N/A'}</span>
                </div>
                <div style={settingItemStyle}>
                  <span style={settingItemStyleLabel}>Text Length:</span>
                  <span style={settingItemStyleValue}>{document.extractedText?.length || 0} characters</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default ResultsPanel
