import React from 'react'

const SampleDocuments = () => {
  const samples = [
    {
      title: 'Invoice',
      type: 'PDF document',
      preview: '📄',
      description: 'Sample invoice document'
    },
    {
      title: 'Employee Data',
      type: 'Excel spreadsheet',
      preview: '📊',
      description: 'Sample employee data'
    },
    {
      title: 'Y Combinator',
      type: 'Web page',
      preview: '🌐',
      description: 'YC turns builders into formidable founders'
    }
  ]

  return (
    <div className="sample-documents">
      <div className="sample-documents-title">Or try with a sample</div>
      <div className="sample-cards">
        {samples.map((sample, idx) => (
          <div key={idx} className="sample-card">
            <div className="sample-preview">{sample.preview}</div>
            <div className="sample-info">
              <div className="sample-name">{sample.title}</div>
              <div className="sample-type">{sample.type}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default SampleDocuments
