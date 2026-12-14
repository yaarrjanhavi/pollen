import React, { useState } from 'react';
import { getBackendMode } from '../lib/backend';
import { sound } from '../lib/sound';
import { WEATHER_OPTIONS } from '../lib/weather';
import { CloseIcon, KeyIcon, ShareIcon } from './PixelIcons';

const REMINDER_KEY = 'pollen_daily_reminder';

export default function SaveModal({
  inviteUrl,
  hasPartner,
  recoveryCode,
  weather,
  weatherBusy,
  ambientOn,
  onToggleAmbient,
  onSelectWeather,
  onShareInvite,
  onDownloadCard,
  onLeaveBrowser,
  onClose,
}) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [reminderOn, setReminderOn] = useState(() => {
    try {
      return localStorage.getItem(REMINDER_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [reminderStatus, setReminderStatus] = useState('');

  const copyRecovery = async () => {
    sound.unlock();
    sound.playBlip();
    if (!recoveryCode) return;
    try {
      await navigator.clipboard.writeText(recoveryCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // ignore
    }
  };

  const toggleReminder = async () => {
    sound.unlock();
    sound.playBlip();
    if (reminderOn) {
      localStorage.setItem(REMINDER_KEY, 'false');
      setReminderOn(false);
      setReminderStatus('Daily reminder turned off.');
      return;
    }

    if (typeof Notification === 'undefined') {
      setReminderStatus('Browser notifications are not supported on this device.');
      return;
    }

    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      localStorage.setItem(REMINDER_KEY, 'true');
      setReminderOn(true);
      setReminderStatus('Reminder enabled while Pollen is open.');
    } else {
      setReminderStatus('Permission was not granted in your browser settings.');
    }
  };

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="save-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <KeyIcon size={18} />
            <h2 id="save-modal-title" className="card-title" style={{ margin: 0 }}>
              Garden Keepsake
            </h2>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close settings">
            <CloseIcon size={16} />
          </button>
        </div>

        <div className="field-group">
          <span className="pixel-label">Save my garden code</span>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--burgundy-muted)' }}>
            Keep this private code somewhere safe. It lets you get back into your garden if you clear your browser.
          </p>
          <div className="code-box">{recoveryCode || 'Saved in this browser'}</div>
          {recoveryCode && (
            <button type="button" className="btn-pollen" onClick={copyRecovery}>
              {copiedCode ? 'Copied save code' : 'Copy save code'}
            </button>
          )}
        </div>

        {/* Invite Link */}
        {!hasPartner && (
          <div className="field-group">
            <span className="pixel-label">Invite your partner</span>
            <div className="code-box" style={{ fontSize: 12 }}>
              {inviteUrl}
            </div>
            <button type="button" className="btn-pink" onClick={onShareInvite}>
              <ShareIcon size={16} />
              <span>Send to someone special</span>
            </button>
          </div>
        )}

        {/* Extras: Share postcard & Daily reminder */}
        <div className="field-group">
          <span className="pixel-label">Extras</span>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              sound.unlock();
              sound.playBlip();
              onDownloadCard();
            }}
          >
            Save pixel garden postcard
          </button>
          <button type="button" className="btn-ghost" onClick={toggleReminder}>
            {reminderOn ? 'Daily browser reminder: On' : 'Daily browser reminder: Off'}
          </button>
          <button type="button" className="btn-ghost" onClick={onToggleAmbient}>
            {ambientOn ? 'Nature breeze sound: On' : 'Nature breeze sound: Off'}
          </button>
          <div className="field-group" style={{ marginTop: 4 }}>
            <label className="pixel-label" htmlFor="save-weather-select">
              Sky weather
            </label>
            <select
              id="save-weather-select"
              className="pixel-input pixel-select"
              value={weather?.source === 'live' ? 'live' : weather?.condition || 'clear'}
              disabled={weatherBusy}
              onChange={(e) => onSelectWeather(e.target.value)}
            >
              {WEATHER_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.id === 'live' && weather?.source === 'live'
                    ? `Live weather (${weather.label})`
                    : opt.label}
                </option>
              ))}
            </select>
          </div>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--burgundy-muted)' }}>
            Weather uses coarse location (~11 km) with Open-Meteo in memory only and never saves anything about you.
          </p>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--burgundy-muted)' }}>
            Storage: {getBackendMode() === 'redis' ? 'Upstash Redis' : getBackendMode() === 'supabase' ? 'Supabase' : 'Local browser'}
          </p>
          {reminderStatus && (
            <p style={{ margin: 0, fontSize: 12, color: 'var(--burgundy-muted)' }}>{reminderStatus}</p>
          )}
        </div>

        <hr style={{ border: 0, borderTop: '2px dashed var(--moss)', width: '100%' }} />

        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            sound.unlock();
            sound.playBlip();
            onLeaveBrowser();
          }}
        >
          Switch or leave garden on this browser
        </button>
      </div>
    </div>
  );
}
