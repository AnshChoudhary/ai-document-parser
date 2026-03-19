import React, { useState, useCallback, useEffect } from 'react'
import { useDropzone } from 'react-dropzone'
import axios from 'axios'
import './FillingPanel.css'

const FillingPanel = ({ document, onDocumentProcessed, onLoadingChange, onError, loading }) => {
  const [formFields, setFormFields] = useState([])
  const [fieldValues, setFieldValues] = useState({})
  const [filledDocument, setFilledDocument] = useState(null)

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

  useEffect(() => {
    if (document && document.fileType === 'application/pdf') {
      loadFormFields()
    }
  }, [document])

  const loadFormFields = async () => {
    try {
      const filename = document.filePath.split('/').pop()
      const response = await axios.get(`/api/pdf/form-fields/${filename}`)
      
      if (response.data.formFields) {
        setFormFields(response.data.formFields)
        const initialValues = {}
        response.data.formFields.forEach(field => {
          initialValues[field.name] = field.value || ''
        })
        setFieldValues(initialValues)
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
    if (!document) {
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
      const filename = document.filePath.split('/').pop()
      const response = await axios.post(`/api/pdf/fill-form/${filename}`, fieldValues, {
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
    link.download = `filled-${document.fileName}`
    link.click()
  }

  return (
    <div className="filling-panel">
      <div className="panel-header-section">
        <h2>Fill PDF Forms</h2>
        <p>Fill out PDF form fields automatically</p>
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
                <div className="upload-icon">📋</div>
                <h3>{isDragActive ? 'Drop your PDF form here' : 'Upload PDF Form'}</h3>
                <p>Drag and drop or click to browse</p>
                <p className="file-types">Only PDF forms with fillable fields</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {formFields.length > 0 ? (
            <div className="form-filling-section">
              <div className="form-header">
                <h3>Form Fields ({formFields.length})</h3>
                <p>Fill in the fields below and click "Fill Form" to generate the filled PDF</p>
              </div>

              <div className="form-fields">
                {formFields.map((field, idx) => (
                  <div key={idx} className="form-field">
                    <label>
                      {field.name || `Field ${idx + 1}`}
                      {field.type && <span className="field-type">({field.type})</span>}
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
                    ) : (
                      <input
                        type="text"
                        value={fieldValues[field.name] || ''}
                        onChange={(e) => handleFieldChange(field.name, e.target.value)}
                        placeholder={field.value || `Enter ${field.name}`}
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
          ) : (
            <div className="no-fields-message">
              <p>⚠️ No fillable form fields found in this PDF.</p>
              <p>Please upload a PDF that contains fillable form fields.</p>
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default FillingPanel
