import React, { useState } from 'react';
import { sound } from '../lib/sound';
import { CloseIcon, LeafIcon } from './PixelIcons';

export default function NoteModal({ latestNote, latestAuthorName, onSave, onClose }) {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    sound.unlock();
    setSaving(true);
    try {
      await onSave(clean);
      sound.playRustle();
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="note-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <LeafIcon size={18} />
            <h2 id="note-modal-title" className="card-title" style={{ margin: 0 }}>
              Garden Sign
            </h2>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close note dialog">
            <CloseIcon size={16} />
          </button>
        </div>

        {latestNote && (
          <div className="note-item">
            <div className="note-meta">
              <span>Currently on the sign ({latestAuthorName})</span>
            </div>
            <p className="note-body">{latestNote.body}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="field-group" style={{ gap: 10 }}>
          <label className="pixel-label" htmlFor="plant-note-input">
            Leave a new tiny note (max 80 chars)
          </label>
          <textarea
            id="plant-note-input"
            className="pixel-textarea"
            maxLength={80}
            placeholder="Write something kind..."
            value={text}
            onChange={(e) => setText(e.target.value)}
            autoFocus
          />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 19, color: 'var(--burgundy-muted)' }}>{text.length}/80</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving || !text.trim()}>
                {saving ? 'Pinning...' : 'Pin to garden'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
