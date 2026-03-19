import React from 'react'

const ActionButtons = ({ activeTab, setActiveTab }) => {
  const buttons = [
    { id: 'parse', label: 'Parse', icon: '📄' },
    { id: 'split', label: 'Split', icon: '✂️' },
    { id: 'extract', label: 'Extract', icon: '🔍' },
    { id: 'filling', label: 'Filling', icon: '✏️' },
  ]

  return (
    <div className="action-buttons">
      {buttons.map(btn => (
        <button
          key={btn.id}
          className={`action-btn ${activeTab === btn.id ? 'active' : ''}`}
          onClick={() => setActiveTab(btn.id)}
        >
          <span className="action-btn-icon">{btn.icon}</span>
          <span>{btn.label}</span>
        </button>
      ))}
    </div>
  )
}

export default ActionButtons
