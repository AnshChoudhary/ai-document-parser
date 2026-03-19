import React from 'react'
import './MainContent.css'
import ActionButtons from './ActionButtons'
import ParseContent from './ParseContent'
import SplitContentComponent from './SplitContent'
import ExtractContentComponent from './ExtractContent'
import FillingContentComponent from './FillingContent'

const MainContent = ({
  activeTab,
  setActiveTab,
  document,
  analysis,
  loading,
  onDocumentProcessed,
  onLoadingChange,
  onError,
  onReset
}) => {
  return (
    <div className="main-content">
      <div className="main-content-header">
        <h1 className="main-title">Document Parser</h1>
        <ActionButtons activeTab={activeTab} setActiveTab={setActiveTab} />
      </div>


      <div className="main-content-body">
        {activeTab === 'parse' && (
          <ParseContent
            document={document}
            analysis={analysis}
            loading={loading}
            onDocumentProcessed={onDocumentProcessed}
            onLoadingChange={onLoadingChange}
            onError={onError}
            onReset={onReset}
          />
        )}
        {activeTab === 'split' && (
          <SplitContentComponent
            document={document}
            loading={loading}
            onDocumentProcessed={onDocumentProcessed}
            onLoadingChange={onLoadingChange}
            onError={onError}
          />
        )}
        {activeTab === 'extract' && (
          <ExtractContentComponent
            document={document}
            analysis={analysis}
            loading={loading}
            onDocumentProcessed={onDocumentProcessed}
            onLoadingChange={onLoadingChange}
            onError={onError}
          />
        )}
        {activeTab === 'filling' && (
          <FillingContentComponent
            document={document}
            loading={loading}
            onDocumentProcessed={onDocumentProcessed}
            onLoadingChange={onLoadingChange}
            onError={onError}
          />
        )}
      </div>
    </div>
  )
}

export default MainContent
