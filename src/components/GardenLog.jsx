import React, { useState } from 'react';
import { getDailyPrompt } from '../data/prompts';
import { DECORATIONS } from '../data/decorations';
import { formatRelativeTime, getLocalDateString } from '../lib/time';
import { sound } from '../lib/sound';
import { CheckIcon, LeafIcon, SparkleIcon } from './PixelIcons';

export default function GardenLog({
  garden,
  members,
  me,
  notes,
  onAddNote,
  onAnswerPrompt,
}) {
  const [noteText, setNoteText] = useState('');
  const [promptText, setPromptText] = useState('');
  const [busyNote, setBusyNote] = useState(false);
  const [busyPrompt, setBusyPrompt] = useState(false);

  const today = getLocalDateString();
  const promptQuestion = getDailyPrompt(today);

  const memberNameById = Object.fromEntries(members.map((m) => [m.id, m.name]));

  const gardenNotes = notes.filter((n) => n.kind === 'note').slice(0, 20);
  const todaysPrompts = notes.filter((n) => n.kind === 'prompt' && n.prompt_date === today);
  const myPromptAnswer = todaysPrompts.find((p) => p.member_id === me.id);
  const bestStreak = Math.max(garden.best_streak || 0, garden.shared_streak || 0);

  const handleNoteSubmit = async (e) => {
    e.preventDefault();
    const clean = noteText.trim();
    if (!clean) return;
    sound.unlock();
    setBusyNote(true);
    try {
      await onAddNote(clean);
      sound.playRustle();
      setNoteText('');
    } finally {
      setBusyNote(false);
    }
  };

  const handlePromptSubmit = async (e) => {
    e.preventDefault();
    const clean = promptText.trim();
    if (!clean) return;
    sound.unlock();
    setBusyPrompt(true);
    try {
      await onAnswerPrompt(clean, promptQuestion);
      sound.playRustle();
      setPromptText('');
    } finally {
      setBusyPrompt(false);
    }
  };

  return (
    <div className="log-scroll">
      {/* Daily Gentle Prompt */}
      <section className="log-section" aria-labelledby="daily-prompt-heading">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <SparkleIcon size={16} />
          <h3 id="daily-prompt-heading" className="pixel-label" style={{ margin: 0 }}>
            Today&apos;s question
          </h3>
        </div>
        <p style={{ margin: 0, fontSize: 16, color: 'var(--text-primary)' }}>{promptQuestion}</p>

        {todaysPrompts.length > 0 && (
          <ul className="notes-list">
            {todaysPrompts.map((ans) => (
              <li key={ans.id} className="note-item">
                <div className="note-meta">
                  <span>{memberNameById[ans.member_id] || 'Gardener'}</span>
                  <span>{formatRelativeTime(ans.created_at)}</span>
                </div>
                <p className="note-body">{ans.body}</p>
              </li>
            ))}
          </ul>
        )}

        {!myPromptAnswer ? (
          <form onSubmit={handlePromptSubmit} style={{ display: 'flex', gap: 8 }}>
            <label htmlFor="daily-prompt-input" className="sr-only">
              Your one-line answer
            </label>
            <input
              id="daily-prompt-input"
              className="pixel-input"
              type="text"
              maxLength={100}
              placeholder="One gentle line..."
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
            />
            <button type="submit" className="btn-pink" disabled={busyPrompt || !promptText.trim()}>
              Share
            </button>
          </form>
        ) : (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
            You answered today&apos;s question.
          </p>
        )}
      </section>

      {/* Tiny Garden Notes (last 20) */}
      <section className="log-section" aria-labelledby="garden-notes-heading">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <LeafIcon size={16} />
            <h3 id="garden-notes-heading" className="pixel-label" style={{ margin: 0 }}>
              Garden log
            </h3>
          </div>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Last {Math.min(20, gardenNotes.length)}/20</span>
        </div>

        <form onSubmit={handleNoteSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="quick-note-input" className="sr-only">
            Leave a tiny note (max 80 characters)
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              id="quick-note-input"
              className="pixel-input"
              type="text"
              maxLength={80}
              placeholder="Write a tiny note..."
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
            />
            <button type="submit" className="btn-primary" disabled={busyNote || !noteText.trim()}>
              Post
            </button>
          </div>
          <span style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'right' }}>
            {noteText.length}/80
          </span>
        </form>

        {gardenNotes.length === 0 ? (
          <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
            No notes yet. Tap the plant or post here to pin a tiny sign.
          </p>
        ) : (
          <ul className="notes-list">
            {gardenNotes.map((note) => (
              <li key={note.id} className="note-item">
                <div className="note-meta">
                  <span>{memberNameById[note.member_id] || 'Gardener'}</span>
                  <span>{formatRelativeTime(note.created_at)}</span>
                </div>
                <p className="note-body">{note.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Streak Milestones */}
      <section className="log-section" aria-labelledby="milestones-heading">
        <h3 id="milestones-heading" className="pixel-label" style={{ margin: 0 }}>
          Garden keepsakes
        </h3>
        <p style={{ margin: 0, fontSize: 14, color: 'var(--text-muted)' }}>
          Unlocked permanently when your shared streak hits 7, 14, and 30 days.
        </p>
        <ul className="notes-list">
          {DECORATIONS.map((dec) => {
            const unlocked = bestStreak >= dec.milestoneDays;
            return (
              <li
                key={dec.id}
                className="note-item"
                style={{
                  background: unlocked ? 'rgba(242, 201, 76, 0.14)' : 'var(--surface)',
                  borderColor: unlocked ? 'rgba(242, 201, 76, 0.45)' : undefined,
                  opacity: unlocked ? 1 : 0.78,
                }}
              >
                <div className="note-meta">
                  <span style={{ fontWeight: 'bold', color: unlocked ? 'var(--pollen)' : 'var(--sand)' }}>
                    {dec.name}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    {unlocked && <CheckIcon size={14} />}
                    {unlocked ? 'Unlocked' : `${dec.milestoneDays}d streak`}
                  </span>
                </div>
                <p className="note-body" style={{ fontSize: 14, color: 'var(--text-muted)' }}>
                  {dec.description}
                </p>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
