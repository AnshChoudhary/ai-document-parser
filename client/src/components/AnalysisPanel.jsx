import React, { useState } from 'react'
import ReactMarkdown from 'react-markdown'
import './AnalysisPanel.css'

const AnalysisPanel = ({ analysis, document, onReset }) => {
  const [activeTab, setActiveTab] = useState('analysis')

  const formatAnalysis = () => {
    if (!analysis) return 'No analysis available'

    // If analysis is an object with structured data
    if (typeof analysis === 'object') {
      if (analysis.raw) {
        return analysis.raw
      }
      
      // Format structured analysis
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
      if (analysis.structure) {
        formatted += `## Document Structure\n\n${JSON.stringify(analysis.structure, null, 2)}\n\n`
      }
      
      return formatted || JSON.stringify(analysis, null, 2)
    }

    // If analysis is a string
    return analysis
  }

  return (
    <div className="analysis-panel">
      <div className="panel-header">
        <div className="tabs">
          <button
            className={`tab-btn ${activeTab === 'analysis' ? 'active' : ''}`}
            onClick={() => setActiveTab('analysis')}
          >
            Results
          </button>
          <button
            className={`tab-btn ${activeTab === 'settings' ? 'active' : ''}`}
            onClick={() => setActiveTab('settings')}
          >
            Settings
          </button>
        </div>
        <button className="reset-btn" onClick={onReset}>
          New Document
        </button>
      </div>

      <div className="panel-content">
        {activeTab === 'analysis' ? (
          <div className="analysis-content">
            <div className="analysis-markdown">
              <ReactMarkdown>{formatAnalysis()}</ReactMarkdown>
            </div>
          </div>
        ) : (
          <div className="settings-content">
            <h4>Document Settings</h4>
            <div className="setting-item">
              <label>File Name:</label>
              <span>{document?.fileName || 'N/A'}</span>
            </div>
            <div className="setting-item">
              <label>File Type:</label>
              <span>{document?.fileType || 'N/A'}</span>
            </div>
            <div className="setting-item">
              <label>Upload Date:</label>
              <span>{document?.uploadDate ? new Date(document.uploadDate).toLocaleString() : 'N/A'}</span>
            </div>
            <div className="setting-item">
              <label>Text Length:</label>
              <span>{document?.extractedText?.length || 0} characters</span>
            </div>
          </div>
        )}
      </div>

      <div className="panel-footer">
        <button className="download-btn" disabled>
          Download
        </button>
      </div>
    </div>
  )
}

export default AnalysisPanel
