import React from 'react';
import { X } from 'lucide-react';
import { soundEngine } from '../game/audio.js';

export function Modal({ title, icon: Icon, onClose, tabs, activeTab, onTabChange, children, narrow = false }) {
  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          soundEngine.click();
          onClose();
        }
      }}
    >
      <div className={`modal-card ${narrow ? 'narrow' : ''}`} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2 className="modal-title">
            {Icon && <Icon size={22} />}
            <span>{title}</span>
          </h2>
          <button
            className="modal-close"
            onClick={() => {
              soundEngine.click();
              onClose();
            }}
            aria-label="Close"
          >
            <X size={20} strokeWidth={3} />
          </button>
        </div>
        {tabs && tabs.length > 0 && (
          <div className="modal-tabs">
            {tabs.map((t) => (
              <button
                key={t.id}
                className={`tab-btn ${activeTab === t.id ? 'active' : ''}`}
                onClick={() => {
                  soundEngine.click();
                  onTabChange(t.id);
                }}
              >
                {t.label}
                {t.badge > 0 && <span style={{ marginLeft: 5, background: '#e74c3c', color: '#fff', borderRadius: 99, padding: '1px 6px', fontSize: 10 }}>{t.badge}</span>}
              </button>
            ))}
          </div>
        )}
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}
