import React, { useState, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import axios from 'axios'
import './FillingPanel.css'

const FillingContent = ({ document, onDocumentProcessed, onLoadingChange, onError, loading }) => {
  const [formPdf, setFormPdf] = useState(null) // The fillable PDF form
  const [sourcePdf, setSourcePdf] = useState(null) // The source PDF to extract data from
  const [formFields, setFormFields] = useState([])
  const [fieldValues, setFieldValues] = useState({})
  const [filledDocument, setFilledDocument] = useState(null)
  const [fillMode, setFillMode] = useState('smart')
  const [sourceData, setSourceData] = useState(null)
  const [extractingSource, setExtractingSource] = useState(false)
  const [mappingData, setMappingData] = useState(null)
  const [fieldStrategy, setFieldStrategy] = useState('acro')

  // Upload form PDF
  const onDropForm = useCallback(async (acceptedFiles) => {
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
      setFormPdf(response.data)
      onDocumentProcessed(response.data)
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to process PDF form'
      onError(errorMessage)
    } finally {
      onLoadingChange(false)
    }
  }, [onDocumentProcessed, onLoadingChange, onError])

  // Upload source PDF
  const onDropSource = useCallback(async (acceptedFiles) => {
    if (acceptedFiles.length === 0) return

    const file = acceptedFiles[0]
    const formData = new FormData()
    formData.append('document', file)

    setExtractingSource(true)
    onError(null)

    try {
      // Upload and parse the source document
      const uploadResponse = await axios.post('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setSourcePdf(uploadResponse.data)

      // Extract structured data from source
      const extractResponse = await axios.post('/api/extract', {
        filename: uploadResponse.data.filePath.split('/').pop(),
        fileType: uploadResponse.data.fileType
      })
      
      setSourceData(extractResponse.data.data)
      
      // Auto-map will happen via useEffect when formFields are loaded
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to extract data from source PDF'
      onError(errorMessage)
    } finally {
      setExtractingSource(false)
    }
  }, [formPdf, formFields, onError])

  const { getRootProps: getFormRootProps, getInputProps: getFormInputProps, isDragActive: isFormDragActive } = useDropzone({
    onDrop: onDropForm,
    accept: { 'application/pdf': ['.pdf'] },
    maxSize: 50 * 1024 * 1024,
    multiple: false,
  })

  const { getRootProps: getSourceRootProps, getInputProps: getSourceInputProps, isDragActive: isSourceDragActive } = useDropzone({
    onDrop: onDropSource,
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

  const mapSourceDataToForm = useCallback(async (data) => {
    if (!formPdf || formFields.length === 0) return

    try {
      const filename = formPdf.filePath.split('/').pop()
      const response = await axios.post(`/api/pdf/map-data/${filename}`, {
        sourceData: data,
        formFields: formFields
      }, {
        headers: { 'Content-Type': 'application/json' },
      })

      if (response.data.mappedData) {
        setFieldValues(response.data.mappedData)
        setMappingData(response.data.mappedData)
      }
    } catch (error) {
      console.error('Error mapping data:', error)
      // Fallback to manual mapping
    }
  }, [formPdf, formFields])

  useEffect(() => {
    if (formPdf && formPdf.fileType === 'application/pdf') {
      loadFormFields()
    }
  }, [formPdf])

  // Auto-map when both form fields and source data are available
  useEffect(() => {
    if (formFields.length > 0 && sourceData && !mappingData) {
      mapSourceDataToForm(sourceData)
    }
  }, [formFields, sourceData, mappingData, mapSourceDataToForm])

  const loadFormFields = async () => {
    try {
      const filename = formPdf.filePath.split('/').pop()
      const response = await axios.get(`/api/pdf/form-fields/${filename}`)
      
      if (response.data.formFields) {
        setFormFields(response.data.formFields)
        setFieldStrategy(response.data.fieldStrategy || 'acro')
        const initialValues = {}
        response.data.formFields.forEach(field => {
          initialValues[field.name] = field.value || ''
        })
        setFieldValues(initialValues)
        
        // If source data exists, map it
        if (sourceData) {
          await mapSourceDataToForm(sourceData)
        }
      }
    } catch (error) {
      console.error('Error loading form fields:', error)
      onError('Failed to load form fields. This PDF may not have fillable forms.')
    }
  }

  const handleFieldChange = (fieldName, value) => {
    setFieldValues(prev => ({
      ...prev,
      [fieldName]: value
    }))
  }

  const handleFillForm = async () => {
    if (!formPdf) {
      onError('Please upload a PDF form first')
      return
    }

    if (formFields.length === 0) {
      onError('No form fields found in this PDF')
      return
    }

    onLoadingChange(true)
    onError(null)

    try {
      const filename = formPdf.filePath.split('/').pop()
      const response = await axios.post(`/api/pdf/fill-form/${filename}`, {
        formData: fieldValues,
        mode: fillMode,
        sourceData: sourceData
      }, {
        headers: { 'Content-Type': 'application/json' },
      })

      setFilledDocument(response.data)
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to fill form'
      onError(errorMessage)
    } finally {
      onLoadingChange(false)
    }
  }

  const downloadFilled = () => {
    if (!filledDocument) return
    
    const link = document.createElement('a')
    link.href = `http://localhost:3001${filledDocument.filePath}`
    link.download = `filled-${formPdf.fileName}`
    link.click()
  }

  const resetAll = () => {
    setFormPdf(null)
    setSourcePdf(null)
    setFormFields([])
    setFieldValues({})
    setFilledDocument(null)
    setSourceData(null)
    setMappingData(null)
    setFieldStrategy('acro')
  }

  return (
    <div className="filling-panel">
      <div className="panel-header-section">
        <h2>Fill PDF Forms</h2>
        <p>Upload a fillable PDF form and a source document. AI will extract data and fill the form automatically.</p>
      </div>

      <div className="filling-workflow">
        {/* Step 1: Upload Form PDF */}
        <div className="workflow-step">
          <div className="step-header">
            <div className="step-number">1</div>
            <h3>Upload PDF Form</h3>
          </div>
          {!formPdf ? (
            <div {...getFormRootProps()} className={`upload-zone ${isFormDragActive ? 'active' : ''} ${loading ? 'loading' : ''}`}>
              <input {...getFormInputProps()} />
              {loading ? (
                <div className="loading-content">
                  <div className="spinner"></div>
                  <p>Processing form...</p>
                </div>
              ) : (
                <div className="upload-content">
                  <div className="upload-icon">📋</div>
                  <h4>{isFormDragActive ? 'Drop PDF form here' : 'Upload PDF Form'}</h4>
                  <p>Drag and drop or click to browse</p>
                  <p className="file-types">Fillable or static PDF forms</p>
                </div>
              )}
            </div>
          ) : (
            <div className="uploaded-file-info">
              <div className="file-info">
                <span className="file-icon">📄</span>
                <div>
                  <div className="file-name">{formPdf.fileName}</div>
                  <div className="file-meta">
                    {formFields.length} {fieldStrategy === 'overlay' ? 'AI overlay' : 'form'} fields detected
                  </div>
                </div>
              </div>
              <button className="remove-btn" onClick={() => setFormPdf(null)}>Remove</button>
            </div>
          )}
        </div>

        {/* Step 2: Upload Source PDF */}
        <div className="workflow-step">
          <div className="step-header">
            <div className="step-number">2</div>
            <h3>Upload Source Document (Optional)</h3>
            <span className="step-subtitle">Extract data from this document to fill the form</span>
          </div>
          {!sourcePdf ? (
            <div {...getSourceRootProps()} className={`upload-zone ${isSourceDragActive ? 'active' : ''} ${extractingSource ? 'loading' : ''}`}>
              <input {...getSourceInputProps()} />
              {extractingSource ? (
                <div className="loading-content">
                  <div className="spinner"></div>
                  <p>Extracting data...</p>
                </div>
              ) : (
                <div className="upload-content">
                  <div className="upload-icon">📄</div>
                  <h4>{isSourceDragActive ? 'Drop source document here' : 'Upload Source Document'}</h4>
                  <p>Drag and drop or click to browse</p>
                  <p className="file-types">PDF, DOCX, XLSX, Images</p>
                </div>
              )}
            </div>
          ) : (
            <div className="uploaded-file-info">
              <div className="file-info">
                <span className="file-icon">📄</span>
                <div>
                  <div className="file-name">{sourcePdf.fileName}</div>
                  <div className="file-meta">
                    {sourceData ? (
                      <>
                        {sourceData.entities?.length || 0} entities, {sourceData.tables?.length || 0} tables, {sourceData.keyValuePairs?.length || 0} key-value pairs
                      </>
                    ) : (
                      'Processing...'
                    )}
                  </div>
                </div>
              </div>
              <button className="remove-btn" onClick={() => {
                setSourcePdf(null)
                setSourceData(null)
                setMappingData(null)
              }}>Remove</button>
            </div>
          )}
        </div>

        {/* Step 3: Review and Fill */}
        {formPdf && formFields.length > 0 && (
          <div className="workflow-step">
            <div className="step-header">
              <div className="step-number">3</div>
              <h3>{fieldStrategy === 'overlay' ? 'Review AI Overlay Fields' : 'Review Form Fields'}</h3>
              {mappingData && (
                <span className="mapping-success">✓ Data mapped from source document</span>
              )}
            </div>

            {fieldStrategy === 'overlay' && (
              <div className="file-meta" style={{ marginBottom: '16px' }}>
                This PDF has no native AcroForm fields. AI detected blank regions and the server will overlay text/checkmarks onto the PDF at those coordinates.
              </div>
            )}

            <div className="fill-mode-selector">
              <label>Fill Mode:</label>
              <select value={fillMode} onChange={(e) => setFillMode(e.target.value)} className="input-field">
                <option value="smart">Smart (AI Mapping)</option>
                <option value="replace">Replace (Overwrite All)</option>
                <option value="complete">Complete (Fill Empty Only)</option>
              </select>
            </div>

            <div className="form-fields">
              {formFields.map((field, idx) => (
                <div key={idx} className="form-field">
                  <label>
                    {field.label || field.name || `Field ${idx + 1}`}
                    {field.type && <span className="field-type">({field.type})</span>}
                    {mappingData && mappingData[field.name] && (
                      <span className="mapped-badge">Mapped</span>
                    )}
                  </label>
                  {field.type === 'checkbox' ? (
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={fieldValues[field.name] === true || fieldValues[field.name] === 'true'}
                        onChange={(e) => handleFieldChange(field.name, e.target.checked)}
                      />
                      <span>Checked</span>
                    </label>
                  ) : field.type === 'dropdown' && field.options ? (
                    <select
                      value={fieldValues[field.name] || ''}
                      onChange={(e) => handleFieldChange(field.name, e.target.value)}
                      className="input-field"
                    >
                      <option value="">Select an option</option>
                      {field.options.map((option, optIdx) => (
                        <option key={optIdx} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : field.type === 'multiline' ? (
                    <textarea
                      value={fieldValues[field.name] || ''}
                      onChange={(e) => handleFieldChange(field.name, e.target.value)}
                      placeholder={field.instructions || field.value || `Enter ${field.label || field.name}`}
                      className="input-field"
                      rows={4}
                    />
                  ) : (
                    <input
                      type="text"
                      value={fieldValues[field.name] || ''}
                      onChange={(e) => handleFieldChange(field.name, e.target.value)}
                      placeholder={field.instructions || field.value || `Enter ${field.label || field.name}`}
                      className="input-field"
                    />
                  )}
                </div>
              ))}
            </div>

            <div className="form-actions">
              <button className="primary-btn" onClick={handleFillForm} disabled={loading}>
                {loading ? 'Filling Form...' : 'Fill Form'}
              </button>
              <button className="secondary-btn" onClick={resetAll}>
                Start Over
              </button>
            </div>

            {filledDocument && (
              <div className="filled-result">
                <div className="success-message">
                  <span className="success-icon">✅</span>
                  <span>Form filled successfully!</span>
                </div>
                <button className="primary-btn" onClick={downloadFilled}>
                  Download Filled PDF
                </button>
              </div>
            )}
          </div>
        )}

        {formPdf && formFields.length === 0 && (
          <div className="no-fields-message">
            <p>⚠️ No form fields or AI-detectable input regions were found in this PDF.</p>
            <p>Try a clearer form scan or upload a different PDF.</p>
            <button className="secondary-btn" onClick={resetAll}>Upload Different PDF</button>
          </div>
        )}
      </div>
    </div>
  )
}

export default FillingContent
