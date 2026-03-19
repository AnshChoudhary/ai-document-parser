import React from 'react'
import ReactMarkdown from 'react-markdown'
import './AnalysisDisplay.css'

const AnalysisDisplay = ({ analysis, document, onReset }) => {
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
      
      return formatted || JSON.stringify(analysis, null, 2)
    }

    return analysis
  }

  return (
    <div className="analysis-display">
      <div className="analysis-header">
        <h3>Analysis</h3>
        <button className="reset-btn-small" onClick={onReset}>
          New Document
        </button>
      </div>
      <div className="analysis-markdown">
        <ReactMarkdown>{formatAnalysis()}</ReactMarkdown>
      </div>
    </div>
  )
}

export default AnalysisDisplay
