import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PLANTS, getGrowthStage, getPlantHealth } from '../data/plants';
import { getUnlockedDecorations } from '../data/decorations';
import {
  addGardenNote,
  answerDailyPrompt,
  clearLocalSession,
  fetchGardenState,
  getBackendMode,
  getSavedRecoveryCode,
  sendPing,
  subscribeGarden,
  waterPlant,
} from '../lib/backend';
import { downloadGardenShareCard } from '../lib/shareCard';
import { sound } from '../lib/sound';
import { formatRelativeTime, getLocalDateString, getTimeOfDay } from '../lib/time';
import {
  WEATHER_LABELS,
  WEATHER_OPTIONS,
  fetchLocalWeather,
  isGeolocationGranted,
} from '../lib/weather';
import GardenCanvas from './GardenCanvas';
import GardenLog from './GardenLog';
import NoteModal from './NoteModal';
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  CloseIcon,
  KeyIcon,
  LeafIcon,
  NoteIcon,
  ShareIcon,
  SoundOffIcon,
  SoundOnIcon,
  WaterCanIcon,
  WeatherIcon,
} from './PixelIcons';
import SaveModal from './SaveModal';

function initialLetter(name) {
  const clean = String(name || '').trim();
  return clean ? clean[0].toUpperCase() : '?';
}

export default function GardenView({ gardenId, initialNotice, onLeaveGarden }) {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [wateringBusy, setWateringBusy] = useState(false);
  const [pingBusy, setPingBusy] = useState(false);

  const [muted, setMuted] = useState(() => sound.isMuted());
  const [ambientOn, setAmbientOn] = useState(() => sound.isAmbientEnabled());
  const [nowTick, setNowTick] = useState(() => Date.now());
  // Ephemeral in-memory weather only (never persisted to storage or database).
  const [weather, setWeather] = useState(null);
  const [weatherBusy, setWeatherBusy] = useState(false);
  const [weatherMenuOpen, setWeatherMenuOpen] = useState(false);
  const weatherMenuRef = useRef(null);

  const [activeEffect, setActiveEffect] = useState(null);
  const [puffs, setPuffs] = useState([]);
  const [toast, setToast] = useState(initialNotice || '');
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showLogSheet, setShowLogSheet] = useState(false);
  const [dockHidden, setDockHidden] = useState(false);

  const canvasRef = useRef(null);
  const subRef = useRef(null);
  const toastTimerRef = useRef(null);
  const stateRef = useRef(null);
  stateRef.current = state;

  const showToast = useCallback((msg) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(''), 4200);
  }, []);

  const spawnPuffs = useCallback(() => {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const batch = Array.from({ length: 16 }).map((_, i) => ({
      id: `${Date.now()}-${i}`,
      x: 50 + (Math.random() * 24 - 12),
      y: 44 + (Math.random() * 14 - 7),
      dx: Math.random() * 70 - 35,
      dy: -(70 + Math.random() * 110),
    }));
    setPuffs(batch);
    setTimeout(() => setPuffs([]), 1350);
  }, []);

  const loadState = useCallback(async () => {
    try {
      const next = await fetchGardenState(gardenId);
      setState(next);
      setError('');
    } catch (err) {
      const detail = String(err?.message || err || '');
      if (detail.includes('NOT_A_MEMBER') || detail.includes('GARDEN_NOT_FOUND')) {
        clearLocalSession();
        onLeaveGarden();
        return;
      }
      const mode = getBackendMode();
      setError(
        detail
          ? `Could not load your garden right now (${mode}: ${detail}).`
          : `Could not load your garden right now (${mode}).`
      );
    } finally {
      setLoading(false);
    }
  }, [gardenId, onLeaveGarden]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  useEffect(() => {
    sound.setTimeOfDay(getTimeOfDay());
    const id = setInterval(() => {
      setNowTick(Date.now());
      sound.setTimeOfDay(getTimeOfDay());
    }, 30000);
    return () => clearInterval(id);
  }, []);

  // Automatically sync live weather in memory only if browser location permission is already granted.
  useEffect(() => {
    let cancelled = false;
    isGeolocationGranted().then((granted) => {
      if (!granted || cancelled) return;
      fetchLocalWeather()
        .then((w) => {
          if (!cancelled) setWeather({ ...w, source: 'live' });
        })
        .catch(() => {
          // Silently fall back to time-of-day sky
        });
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!gardenId) return;
    const sub = subscribeGarden(gardenId, {
      onSync: (ev) => {
        const cur = stateRef.current;
        if (ev?.type === 'watering' && cur?.me && ev.payload?.member_id !== cur.me.id) {
          const isDouble = Boolean(ev.payload?.is_double_bloom);
          setActiveEffect({ type: isDouble ? 'double' : 'water', startedAt: Date.now() });
          spawnPuffs();
          if (isDouble) {
            sound.playDoubleBloom();
            showToast(`${cur.partner?.name || 'Your partner'} watered too! Double water bloom (+2)!`);
          } else {
            sound.playPartnerBell();
            showToast(`${cur.partner?.name || 'Your partner'} just watered the plant.`);
          }
        } else if (ev?.type === 'note' && cur?.me && ev.payload?.member_id !== cur.me.id) {
          if (ev.payload?.kind === 'ping') {
            setActiveEffect({ type: 'ping', startedAt: Date.now() });
            sound.playPartnerBell();
            showToast(`${cur.partner?.name || 'Your partner'} is thinking of you.`);
          } else {
            sound.playRustle();
          }
        }
        loadState();
      },
      onBroadcast: (payload) => {
        const cur = stateRef.current;
        if (!payload || payload.senderId === cur?.me?.id) return;
        if (payload.type === 'ping') {
          setActiveEffect({ type: 'ping', startedAt: Date.now() });
          sound.playPartnerBell();
          showToast(`${cur?.partner?.name || 'Your partner'} sent you a warm sparkle.`);
        }
      },
    });
    subRef.current = sub;
    return () => {
      sub.unsubscribe();
      subRef.current = null;
    };
  }, [gardenId, loadState, showToast, spawnPuffs]);

  useEffect(() => {
    if (!state?.me || typeof Notification === 'undefined') return;
    const enabled = localStorage.getItem('pollen_daily_reminder') === 'true';
    if (!enabled || Notification.permission !== 'granted') return;

    const today = getLocalDateString();
    const alreadyWatered = state.me.last_watered_date === today;
    const sentKey = `pollen_reminded_${today}`;
    if (!alreadyWatered && new Date().getHours() >= 18 && !localStorage.getItem(sentKey)) {
      localStorage.setItem(sentKey, '1');
      new Notification('Pollen', {
        body: 'Your shared garden is ready for today’s drop of water.',
      });
    }
  }, [state, nowTick]);

  const today = getLocalDateString(new Date(nowTick));

  const derived = useMemo(() => {
    if (!state) return null;
    const { garden, me, partner, notes } = state;
    const plant = PLANTS[garden.plant_type] || PLANTS.cherry_blossom;
    const stage = getGrowthStage(garden.total_points);
    const health = getPlantHealth(garden.last_watered_at);
    const unlocked = getUnlockedDecorations(garden.best_streak, garden.shared_streak);

    const iWateredToday =
      me.last_watered_date === today ||
      state.waterings.some((w) => w.member_id === me.id && w.local_date === today);

    const partnerWateredToday = Boolean(
      partner &&
        (partner.last_watered_date === today ||
          state.waterings.some((w) => w.member_id === partner.id && w.local_date === today))
    );

    const gardenNotes = notes.filter((n) => n.kind === 'note');
    const latestNote = gardenNotes[0] || null;
    const latestNoteAuthor = latestNote
      ? latestNote.member_id === me.id
        ? 'You'
        : state.members.find((m) => m.id === latestNote.member_id)?.name || 'Partner'
      : '';

    const myPingsToday = notes.filter(
      (n) => n.member_id === me.id && n.kind === 'ping' && n.local_date === today
    ).length;
    const pingsLeft = Math.max(0, 5 - myPingsToday);
    const inviteUrl = `${window.location.origin}/join/${garden.invite_code}`;

    return {
      plant,
      stage,
      health,
      unlocked,
      iWateredToday,
      partnerWateredToday,
      latestNote,
      latestNoteAuthor,
      pingsLeft,
      inviteUrl,
    };
  }, [state, today]);

  const handleWater = async () => {
    if (!state || !derived || derived.iWateredToday || wateringBusy) return;
    sound.unlock();
    setWateringBusy(true);
    const prevStageIdx = derived.stage.stageIndex;

    try {
      const res = await waterPlant(state.garden.id);
      const isDouble = Boolean(res.is_double_bloom);

      setActiveEffect({
        type: isDouble ? 'double' : 'water',
        startedAt: Date.now(),
      });
      spawnPuffs();
      sound.playWater();

      const nextStage = getGrowthStage(res.garden.total_points);
      if (isDouble) {
        setTimeout(() => sound.playDoubleBloom(), 420);
        showToast('Double bloom! +2 points today');
      } else if (nextStage.stageIndex > prevStageIdx) {
        setTimeout(() => sound.playGrow(), 520);
        showToast(`Grew into ${nextStage.label}!`);
      } else {
        showToast('Watered! +1 growth point');
      }

      await loadState();
    } catch (err) {
      if (String(err?.message || '').includes('ALREADY_WATERED_TODAY')) {
        showToast('You already watered today. Come back tomorrow!');
        await loadState();
      } else {
        showToast('Could not water right now. Please try again.');
      }
    } finally {
      setWateringBusy(false);
    }
  };

  const handleThinkingOfYou = async () => {
    if (!state || !derived || derived.pingsLeft <= 0 || pingBusy) return;
    sound.unlock();
    sound.playBlip();
    setPingBusy(true);
    try {
      const res = await sendPing(state.garden.id);
      setActiveEffect({ type: 'ping', startedAt: Date.now() });
      subRef.current?.broadcast({ type: 'ping', senderId: state.me.id });
      showToast(
        state.partner
          ? `Sent a warm sparkle to ${state.partner.name} (${res.remaining} left today).`
          : `Warm sparkle saved in your garden (${res.remaining} left today).`
      );
      await loadState();
    } catch (err) {
      if (String(err?.message || '').includes('PING_LIMIT_REACHED')) {
        showToast('You used all 5 sparkles for today.');
      }
    } finally {
      setPingBusy(false);
    }
  };

  const handleShareInvite = async () => {
    if (!derived) return;
    sound.unlock();
    sound.playBlip();
    const shareData = {
      title: 'Grow a Pollen garden with me',
      text: `I planted a ${derived.plant.name} for us on Pollen. Join me here:`,
      url: derived.inviteUrl,
    };

    if (navigator.share) {
      try {
        await navigator.share(shareData);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(derived.inviteUrl);
      showToast('Invite link copied! Send it to someone special.');
    } catch {
      showToast(`Share this link: ${derived.inviteUrl}`);
    }
  };

  const handleSelectWeather = async (optionId) => {
    sound.unlock();
    sound.playBlip();
    setWeatherMenuOpen(false);

    if (optionId !== 'live') {
      const cond = WEATHER_LABELS[optionId] ? optionId : 'clear';
      setWeather({ condition: cond, label: WEATHER_LABELS[cond], source: 'manual' });
      const chosen = WEATHER_OPTIONS.find((o) => o.id === cond);
      showToast(`Weather sky: ${(chosen?.label || cond).toLowerCase()}.`);
      return;
    }

    if (weatherBusy) return;
    setWeatherBusy(true);
    try {
      const next = await fetchLocalWeather();
      setWeather({ ...next, source: 'live' });
      showToast(`Live weather: ${next.label.toLowerCase()} (nothing saved).`);
    } catch (err) {
      const msg = String(err?.message || '');
      if (msg.includes('GEOLOCATION_DENIED')) {
        showToast('Location permission off. Pick any sky from the list.');
      } else {
        showToast('Could not read live weather right now.');
      }
    } finally {
      setWeatherBusy(false);
    }
  };

  useEffect(() => {
    if (!weatherMenuOpen) return undefined;
    const onPointerDown = (e) => {
      if (weatherMenuRef.current && !weatherMenuRef.current.contains(e.target)) {
        setWeatherMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setWeatherMenuOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [weatherMenuOpen]);

  const handleDownloadCard = async () => {
    if (!state || !derived) return;
    const ok = await downloadGardenShareCard({
      gardenCanvas: canvasRef.current,
      plantName: derived.plant.name,
      stageLabel: derived.stage.label,
      memberNames: state.members.map((m) => m.name),
      streak: state.garden.shared_streak,
      points: state.garden.total_points,
    });
    if (ok) showToast('Saved your garden postcard.');
  };

  if (loading) {
    return (
      <div className="onboarding-page">
        <main className="onboarding-main">
          <div className="pixel-card" style={{ textAlign: 'center' }}>
            <p className="card-subtitle">Opening your garden gate...</p>
          </div>
        </main>
      </div>
    );
  }

  if (error || !state || !derived) {
    return (
      <div className="onboarding-page">
        <main className="onboarding-main">
          <div className="pixel-card">
            <h2 className="card-title">Garden unavailable</h2>
            <p className="card-subtitle">{error || 'Could not find this garden.'}</p>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" className="btn-primary" style={{ flex: 1 }} onClick={loadState}>
                Retry
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  clearLocalSession();
                  onLeaveGarden();
                }}
              >
                Start fresh
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const { garden, me, partner, members, notes } = state;
  const {
    plant,
    stage,
    health,
    iWateredToday,
    partnerWateredToday,
    latestNote,
    latestNoteAuthor,
    pingsLeft,
    inviteUrl,
  } = derived;

  const progressPct = Math.round(stage.progress * 100);
  const stageShort = stage.label.split(' · ')[0].toUpperCase();

  // Reusable partner rows matching the sample HTML's avatar + status + checkmark
  const renderPartnerRows = () => (
    <div className="partner-rows-stack">
      <div className="partner-row-item">
        <div className="avatar-badge avatar-pink" aria-hidden="true">
          {partner ? initialLetter(partner.name) : '?'}
        </div>
        <div className="partner-row-text">
          <div className="partner-row-name">{partner ? partner.name : 'Partner'}</div>
          <div className="partner-row-sub">
            {partner
              ? partner.last_watered_at
                ? `watered ${formatRelativeTime(partner.last_watered_at, nowTick)}`
                : 'not yet today'
              : `code: ${garden.invite_code}`}
          </div>
        </div>
        <div className="partner-row-check" aria-label={partner ? (partnerWateredToday ? 'Watered today' : 'Not yet today') : 'Send invite'}>
          {!partner ? (
            <button
              type="button"
              className="btn-pink partner-invite-btn"
              onClick={handleShareInvite}
            >
              <ShareIcon size={14} />
              <span>INVITE</span>
            </button>
          ) : partnerWateredToday ? (
            <span className="check-done">
              <CheckIcon size={18} />
            </span>
          ) : (
            <span className="check-pending" />
          )}
        </div>
      </div>

      <div className="partner-row-item">
        <div className="avatar-badge avatar-sky" aria-hidden="true">
          {initialLetter(me.name)}
        </div>
        <div className="partner-row-text">
          <div className="partner-row-name">{me.name} (you)</div>
          <div className="partner-row-sub">
            {iWateredToday
              ? `watered ${formatRelativeTime(me.last_watered_at, nowTick)}`
              : me.last_watered_at
              ? `last ${formatRelativeTime(me.last_watered_at, nowTick)}`
              : 'not yet today'}
          </div>
        </div>
        <div className="partner-row-check" aria-label={iWateredToday ? 'Watered today' : 'Not yet today'}>
          {iWateredToday ? (
            <span className="check-done">
              <CheckIcon size={18} />
            </span>
          ) : (
            <span className="check-pending" />
          )}
        </div>
      </div>
    </div>
  );

  const renderWaterButton = (tall = false) => (
    <button
      type="button"
      className={`btn-primary sample-water-btn ${tall ? 'tall' : ''}`}
      onClick={handleWater}
      disabled={iWateredToday || wateringBusy}
    >
      <WaterCanIcon size={20} />
      <span>{wateringBusy ? 'WATERING...' : iWateredToday ? 'WATERED' : 'WATER'}</span>
    </button>
  );

  return (
    <div className="sample-shell">
      {toast && (
        <div className="toast-live" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      {/* Golden pollen puff celebration particles */}
      {puffs.map((p) => (
        <div
          key={p.id}
          className="pollen-puff"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            '--dx': `${p.dx}px`,
            '--dy': `${p.dy}px`,
          }}
        />
      ))}

      {/* Full-bleed Garden Scene */}
      <div className="scene-viewport">
        <GardenCanvas
          plantType={garden.plant_type}
          totalPoints={garden.total_points}
          lastWateredAt={garden.last_watered_at}
          sharedStreak={garden.shared_streak}
          bestStreak={garden.best_streak}
          weather={weather?.condition || 'clear'}
          activeEffect={activeEffect}
          canvasRefExternal={canvasRef}
        />

        {/* Top-left HUD (POLLEN + Streak + Bloom progress + Local Weather) */}
        <header className="hud-top-left">
          <div className="hud-brand-group">
            <h1 className="hud-title-pixel">POLLEN</h1>
          </div>

          <div className="hud-badges-row">
            <div className="hud-pill">{garden.shared_streak} DAY STREAK</div>
            <div className="hud-pill hud-progress-pill">
              <div className="hud-progress-head">
                <span>{stageShort}</span>
                <span>
                  {garden.total_points}/{stage.nextMilestone}
                </span>
              </div>
              <div className="progress-track">
                <div className="progress-fill" style={{ width: `${progressPct}%` }} />
              </div>
            </div>
            <div className="hud-weather-wrap desktop-only-pill" ref={weatherMenuRef}>
              <button
                type="button"
                className={`hud-pill hud-weather-btn ${weather?.source === 'live' ? 'active' : ''}`}
                onClick={() => {
                  sound.unlock();
                  sound.playBlip();
                  setWeatherMenuOpen((prev) => !prev);
                }}
                disabled={weatherBusy}
                title="Choose garden weather or live local weather"
                aria-haspopup="menu"
                aria-expanded={weatherMenuOpen}
              >
                <WeatherIcon condition={weather?.condition || 'clear'} size={14} />
                <span>
                  {weatherBusy
                    ? 'SKY: ...'
                    : weather?.source === 'live'
                    ? `LIVE: ${weather.label}`
                    : weather
                    ? `SKY: ${weather.label}`
                    : 'WEATHER'}
                </span>
                <ChevronDownIcon size={12} />
              </button>

              {weatherMenuOpen && (
                <div className="hud-weather-menu" role="menu" aria-label="Garden weather options">
                  {WEATHER_OPTIONS.map((opt, idx) => {
                    const selected =
                      opt.id === 'live'
                        ? weather?.source === 'live'
                        : weather?.source !== 'live' && (weather?.condition || 'clear') === opt.id;
                    return (
                      <React.Fragment key={opt.id}>
                        <button
                          type="button"
                          role="menuitemradio"
                          aria-checked={selected}
                          className={`hud-weather-option ${selected ? 'selected' : ''}`}
                          onClick={() => handleSelectWeather(opt.id)}
                        >
                          <WeatherIcon condition={opt.condition} size={14} />
                          <span style={{ flex: 1, textAlign: 'left' }}>{opt.label}</span>
                          {selected && <CheckIcon size={13} />}
                        </button>
                        {idx === 0 && <div className="hud-weather-divider" role="separator" />}
                      </React.Fragment>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {health.message && (
            <div className="hud-health-pill" role="status">
              {plant.name}: {health.message}
            </div>
          )}
        </header>

        {/* Mobile top-right compact controls */}
        <div className="hud-mobile-actions">
          <button
            type="button"
            className="btn-icon hud-icon-btn"
            onClick={() => {
              sound.unlock();
              sound.playBlip();
              setShowLogSheet(true);
            }}
            aria-label="Open garden log and today's question"
            title="Garden log & question"
          >
            <NoteIcon size={17} />
          </button>
          <button
            type="button"
            className="btn-icon hud-icon-btn"
            onClick={() => {
              const nextMuted = sound.toggleMute();
              setMuted(nextMuted);
              if (!nextMuted) sound.playBlip();
            }}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            aria-pressed={muted}
          >
            {muted ? <SoundOffIcon size={20} /> : <SoundOnIcon size={20} />}
          </button>
          <button
            type="button"
            className="btn-icon hud-icon-btn"
            onClick={() => {
              sound.unlock();
              sound.playBlip();
              setShowSaveModal(true);
            }}
            aria-label="Save my garden code and settings"
          >
            <KeyIcon size={17} />
          </button>
        </div>

        {/* Floating wooden sign note over the meadow (shown only when a note exists) */}
        {latestNote && (
          <button
            type="button"
            className="wooden-sign-card"
            onClick={() => {
              sound.unlock();
              sound.playBlip();
              setShowNoteModal(true);
            }}
          >
            <div className="wooden-sign-meta">
              {`${latestNoteAuthor.toUpperCase()} · ${formatRelativeTime(latestNote.created_at, nowTick).toUpperCase()}`}
            </div>
            <div className="wooden-sign-body">{latestNote.body}</div>
          </button>
        )}

        {/* Desktop top-right floating GARDEN LOG + TODAY'S QUESTION card */}
        <aside className="desktop-floating-log" aria-label="Garden log and today's question">
          <div className="floating-log-header">
            <span className="pixel-label" style={{ fontSize: 12 }}>
              GARDEN LOG
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="btn-icon hud-icon-btn"
                onClick={() => {
                  sound.unlock();
                  const next = sound.setAmbientEnabled(!ambientOn);
                  setAmbientOn(next);
                  sound.playBlip();
                }}
                aria-label={ambientOn ? 'Nature breeze on' : 'Nature breeze off'}
                aria-pressed={ambientOn}
                title="Toggle ambient breeze"
              >
                <LeafIcon size={16} color={ambientOn ? '#5c5530' : '#9c9286'} />
              </button>
              <button
                type="button"
                className="btn-icon hud-icon-btn"
                onClick={() => {
                  const nextMuted = sound.toggleMute();
                  setMuted(nextMuted);
                  if (!nextMuted) sound.playBlip();
                }}
                aria-label={muted ? 'Unmute sound' : 'Mute sound'}
                aria-pressed={muted}
                title={muted ? 'Unmute' : 'Mute'}
              >
                {muted ? <SoundOffIcon size={20} /> : <SoundOnIcon size={20} />}
              </button>
              <button
                type="button"
                className="btn-icon hud-icon-btn"
                onClick={() => {
                  sound.unlock();
                  sound.playBlip();
                  setShowSaveModal(true);
                }}
                aria-label="Save my garden code and settings"
                title="Save code & settings"
              >
                <KeyIcon size={16} />
              </button>
            </div>
          </div>

          <GardenLog
            garden={garden}
            members={members}
            me={me}
            notes={notes}
            compact
            onAddNote={async (body) => {
              await addGardenNote({ gardenId: garden.id, memberId: me.id, body });
              await loadState();
            }}
            onAnswerPrompt={async (body, promptQuestion) => {
              await answerDailyPrompt({
                gardenId: garden.id,
                memberId: me.id,
                body,
                promptQuestion,
              });
              await loadState();
            }}
            onOpenFullLog={() => {
              sound.unlock();
              sound.playBlip();
              setShowLogSheet(true);
            }}
          />
        </aside>
      </div>

      {/* Bottom Dock (Docked sheet on mobile, floating wide bar on desktop) */}
      <div className={`dock-tray ${dockHidden ? 'collapsed' : ''}`}>
        <div className="dock-tray-inner">
          <section className="bottom-control-dock" aria-label="Watering controls and partner status">
            <button
              type="button"
              className="dock-slide-tab"
              onClick={() => {
                sound.unlock();
                sound.playBlip();
                setDockHidden(true);
              }}
              aria-label="Slide card down for a clear view of the tree"
              title="Slide card down"
            >
              <ChevronDownIcon size={14} />
              <span>HIDE</span>
            </button>
            <div className="dock-partners-col">{renderPartnerRows()}</div>
            <div className="dock-water-col">{renderWaterButton(true)}</div>
            <div className="dock-secondary-col">
              <button
                type="button"
                className="btn-ghost sample-sec-btn"
                onClick={() => {
                  sound.unlock();
                  sound.playBlip();
                  setShowNoteModal(true);
                }}
              >
                LEAVE A NOTE
              </button>
              <button
                type="button"
                className="btn-pink sample-sec-btn"
                onClick={handleThinkingOfYou}
                disabled={pingsLeft <= 0 || pingBusy}
                title={`Send a warm sparkle (${pingsLeft} left today)`}
              >
                THINKING OF YOU ({pingsLeft})
              </button>
            </div>
          </section>
        </div>
      </div>

      {dockHidden && (
        <button
          type="button"
          className="dock-show-pill"
          onClick={() => {
            sound.unlock();
            sound.playBlip();
            setDockHidden(false);
          }}
          aria-label="Slide garden card back up"
        >
          <ChevronUpIcon size={14} />
          <span>SHOW</span>
        </button>
      )}

      {/* Slide-up / Full Log & Keepsakes Sheet */}
      {showLogSheet && (
        <div
          className="sheet-backdrop"
          role="presentation"
          onClick={() => setShowLogSheet(false)}
        >
          <div
            className="sheet-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Garden log, daily prompt, and keepsakes"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-header">
              <span className="pixel-label">Garden Log &amp; Keepsakes</span>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setShowLogSheet(false)}
                aria-label="Close garden log"
              >
                <CloseIcon size={16} />
              </button>
            </div>
            <GardenLog
              garden={garden}
              members={members}
              me={me}
              notes={notes}
              onAddNote={async (body) => {
                await addGardenNote({ gardenId: garden.id, memberId: me.id, body });
                await loadState();
              }}
              onAnswerPrompt={async (body, promptQuestion) => {
                await answerDailyPrompt({
                  gardenId: garden.id,
                  memberId: me.id,
                  body,
                  promptQuestion,
                });
                await loadState();
              }}
            />
          </div>
        </div>
      )}

      {showNoteModal && (
        <NoteModal
          latestNote={latestNote}
          latestAuthorName={latestNoteAuthor || 'Gardener'}
          onSave={async (body) => {
            await addGardenNote({ gardenId: garden.id, memberId: me.id, body });
            await loadState();
            showToast('Pinned your note to the garden.');
          }}
          onClose={() => setShowNoteModal(false)}
        />
      )}

      {showSaveModal && (
        <SaveModal
          inviteUrl={inviteUrl}
          hasPartner={Boolean(partner)}
          recoveryCode={getSavedRecoveryCode()}
          weather={weather}
          weatherBusy={weatherBusy}
          ambientOn={ambientOn}
          onToggleAmbient={() => {
            sound.unlock();
            const next = sound.setAmbientEnabled(!ambientOn);
            setAmbientOn(next);
            sound.playBlip();
          }}
          onSelectWeather={handleSelectWeather}
          onShareInvite={handleShareInvite}
          onDownloadCard={handleDownloadCard}
          onLeaveBrowser={() => {
            clearLocalSession();
            setShowSaveModal(false);
            onLeaveGarden();
          }}
          onClose={() => setShowSaveModal(false)}
        />
      )}
    </div>
  );
}
