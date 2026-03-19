import React, { useState } from 'react'
import TopBar from './components/TopBar'
import MainContent from './components/MainContent'
import ResultsPanel from './components/ResultsPanel'
import './App.css'

function App() {
  const [activeTab, setActiveTab] = useState('parse')
  const [document, setDocument] = useState(null)
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const handleDocumentProcessed = (docData) => {
    setDocument(docData)
    setAnalysis(docData.aiAnalysis)
    setError(null)
  }

  const handleLoadingChange = (isLoading) => {
    setLoading(isLoading)
  }

  const handleError = (err) => {
    setError(err)
    setLoading(false)
  }

  const handleReset = () => {
    setDocument(null)
    setAnalysis(null)
    setError(null)
  }

  return (
    <div className="app dark-theme">
      <TopBar />
      <div className="app-layout">
        <div className="main-content-wrapper">
          <MainContent
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            document={document}
            analysis={analysis}
            loading={loading}
            onDocumentProcessed={handleDocumentProcessed}
            onLoadingChange={handleLoadingChange}
            onError={handleError}
            onReset={handleReset}
          />
        </div>
        <ResultsPanel
          document={document}
          analysis={analysis}
          onReset={handleReset}
        />
      </div>
      {error && (
        <div className="error-toast">
          <span>⚠️ {error}</span>
          <button onClick={() => setError(null)}>×</button>
        </div>
      )}
    </div>
  )
}

export default App
