import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PLANTS, getGrowthStage, getPlantHealth } from '../data/plants';
import { getUnlockedDecorations } from '../data/decorations';
import {
  addGardenNote,
  answerDailyPrompt,
  clearLocalSession,
  fetchGardenState,
  getSavedRecoveryCode,
  isSupabaseConfigured,
  sendPing,
  subscribeGarden,
  waterPlant,
} from '../lib/backend';
import { downloadGardenShareCard } from '../lib/shareCard';
import { sound } from '../lib/sound';
import { formatRelativeTime, getLocalDateString, getTimeOfDay, getTimeOfDayLabel } from '../lib/time';
import GardenCanvas from './GardenCanvas';
import GardenLog from './GardenLog';
import NoteModal from './NoteModal';
import {
  CloseIcon,
  FlowerIcon,
  HeartIcon,
  KeyIcon,
  LeafIcon,
  NoteIcon,
  ShareIcon,
  SoundOffIcon,
  SoundOnIcon,
  WaterCanIcon,
} from './PixelIcons';
import SaveModal from './SaveModal';

export default function GardenView({ gardenId, initialNotice, onLeaveGarden }) {
  const [state, setState] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [wateringBusy, setWateringBusy] = useState(false);
  const [pingBusy, setPingBusy] = useState(false);

  const [muted, setMuted] = useState(() => sound.isMuted());
  const [ambientOn, setAmbientOn] = useState(() => sound.isAmbientEnabled());
  const [nowTick, setNowTick] = useState(() => Date.now());

  const [activeEffect, setActiveEffect] = useState(null);
  const [toast, setToast] = useState(initialNotice || '');
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showMobileSheet, setShowMobileSheet] = useState(false);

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

  const loadState = useCallback(async () => {
    try {
      const next = await fetchGardenState(gardenId);
      setState(next);
      setError('');
    } catch (err) {
      if (String(err?.message || '').includes('NOT_A_MEMBER')) {
        onLeaveGarden();
        return;
      }
      setError('Could not load your garden right now.');
    } finally {
      setLoading(false);
    }
  }, [gardenId, onLeaveGarden]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  // Periodic minute ticker for relative times & time-of-day ambient
  useEffect(() => {
    sound.setTimeOfDay(getTimeOfDay());
    const id = setInterval(() => {
      setNowTick(Date.now());
      sound.setTimeOfDay(getTimeOfDay());
    }, 30000);
    return () => clearInterval(id);
  }, []);

  // Realtime subscription
  useEffect(() => {
    if (!gardenId) return;
    const sub = subscribeGarden(gardenId, {
      onSync: (ev) => {
        const cur = stateRef.current;
        if (ev?.type === 'watering' && cur?.me && ev.payload?.member_id !== cur.me.id) {
          const isDouble = Boolean(ev.payload?.is_double_bloom);
          setActiveEffect({ type: isDouble ? 'double' : 'water', startedAt: Date.now() });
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
  }, [gardenId, loadState, showToast]);

  // Optional browser notification reminder (only if user opted in)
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
  const tod = getTimeOfDay(new Date(nowTick));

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
    const latestNoteAuthor =
      latestNote && state.members.find((m) => m.id === latestNote.member_id)?.name;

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
      gardenNotes,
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
      sound.playWater();

      const nextStage = getGrowthStage(res.garden.total_points);
      if (isDouble) {
        setTimeout(() => sound.playDoubleBloom(), 420);
        showToast('Double water bloom! +2 points and golden pollen today.');
      } else if (nextStage.stageIndex > prevStageIdx) {
        setTimeout(() => sound.playGrow(), 520);
        showToast(`Your ${derived.plant.name} grew into a ${nextStage.label}!`);
      } else {
        showToast('Watered for today. +1 growth point.');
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
    if (ok) showToast('Saved your pixel garden card.');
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
            <button type="button" className="btn-primary" onClick={loadState}>
              Retry
            </button>
          </div>
        </main>
      </div>
    );
  }

  const { garden, me, partner, members, notes } = state;
  const { plant, stage, health, unlocked, iWateredToday, partnerWateredToday, latestNote, latestNoteAuthor, pingsLeft, inviteUrl } = derived;

  const streakChainCount = Math.min(7, Math.max(1, garden.shared_streak || 0));

  return (
    <div className="garden-shell">
      <header className="app-header">
        <div className="brand-lockup">
          <FlowerIcon size={24} />
          <div>
            <h1 className="brand-wordmark">Pollen</h1>
            <p className="brand-tagline">grow something together</p>
          </div>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              sound.unlock();
              const next = sound.setAmbientEnabled(!ambientOn);
              setAmbientOn(next);
              sound.playBlip();
            }}
            aria-label={ambientOn ? 'Nature breeze on, click to turn off' : 'Nature breeze off, click to turn on'}
            aria-pressed={ambientOn}
            title="Toggle quiet nature ambient sound"
          >
            <LeafIcon size={16} color={ambientOn ? '#5c5530' : '#9c9286'} />
            <span className="breeze-btn-label">{ambientOn ? 'Breeze On' : 'Breeze Off'}</span>
          </button>

          <button
            type="button"
            className="btn-icon"
            onClick={() => {
              const nextMuted = sound.toggleMute();
              setMuted(nextMuted);
              if (!nextMuted) sound.playBlip();
            }}
            aria-label={muted ? 'Unmute sounds' : 'Mute sounds'}
            aria-pressed={muted}
            title={muted ? 'Unmute' : 'Mute'}
          >
            {muted ? <SoundOffIcon size={18} /> : <SoundOnIcon size={18} />}
          </button>

          <button
            type="button"
            className="btn-ghost"
            onClick={() => {
              sound.unlock();
              sound.playBlip();
              setShowSaveModal(true);
            }}
            aria-label="Save my garden code and settings"
          >
            <KeyIcon size={16} />
            <span>Save</span>
          </button>
        </div>
      </header>

      {toast && (
        <div className="toast-live" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      <div className="garden-layout">
        <main className="garden-stage-col">
          {/* Waiting for Person B banner */}
          {!partner && (
            <div className="info-banner" style={{ width: '100%', maxWidth: 640 }}>
              <span>
                Invite code <strong>{garden.invite_code}</strong> is ready for someone special.
              </span>
              <button type="button" className="btn-pink" onClick={handleShareInvite}>
                <ShareIcon size={16} />
                <span>Send to someone special</span>
              </button>
            </div>
          )}

          {/* Top garden meta badges */}
          <div className="stage-meta-row">
            <span className="badge badge-pink">
              {plant.name} · {stage.label}
            </span>
            <span className="badge badge-sky">
              {getTimeOfDayLabel(tod)} · {garden.total_points} pts
            </span>
          </div>

          {/* Pixel-Art Garden Canvas */}
          <div className="canvas-frame-wrap">
            <GardenCanvas
              plantType={garden.plant_type}
              totalPoints={garden.total_points}
              lastWateredAt={garden.last_watered_at}
              sharedStreak={garden.shared_streak}
              bestStreak={garden.best_streak}
              hasNote={Boolean(latestNote)}
              activeEffect={activeEffect}
              canvasRefExternal={canvasRef}
              onTapPlant={() => {
                sound.unlock();
                sound.playBlip();
                setShowNoteModal(true);
              }}
            />

            {/* Growth Progress Bar */}
            <div className="progress-bar-wrap" aria-label="Growth progress">
              <div className="progress-track">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.round(stage.progress * 100)}%` }}
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: 13,
                  color: 'var(--text-muted)',
                }}
              >
                <span>{stage.hint}</span>
                <span>
                  {garden.total_points}/{stage.nextMilestone} pts
                </span>
              </div>
            </div>

            {/* Kind health notice when thirsty or wilted */}
            {health.message && (
              <div className="health-gentle-note" role="status">
                {health.message}
              </div>
            )}

            {/* Latest note pinned to the sign */}
            <div className="canvas-note-ribbon">
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {latestNote
                  ? `${latestNoteAuthor || 'Note'}: "${latestNote.body}"`
                  : 'Tap the plant to leave a tiny note on the garden sign'}
              </span>
              <button
                type="button"
                className="btn-ghost"
                style={{ minHeight: 36, padding: '4px 10px', flexShrink: 0 }}
                onClick={() => {
                  sound.unlock();
                  sound.playBlip();
                  setShowNoteModal(true);
                }}
              >
                Write
              </button>
            </div>
          </div>

          {/* Thumb-reach bottom dock */}
          <section className="thumb-dock" aria-label="Garden controls and partner status">
            <div className="partners-row">
              <div className={`partner-pill ${iWateredToday ? 'watered' : ''}`}>
                <span className="partner-name">{me.name} (you)</span>
                <span className="partner-status">
                  {iWateredToday
                    ? `Watered ${formatRelativeTime(me.last_watered_at, nowTick)}`
                    : me.last_watered_at
                    ? `Last: ${formatRelativeTime(me.last_watered_at, nowTick)}`
                    : 'Ready to water today'}
                </span>
              </div>

              <div className={`partner-pill ${partnerWateredToday ? 'watered' : ''}`}>
                <span className="partner-name">
                  {partner ? partner.name : 'Waiting for partner'}
                </span>
                <span className="partner-status">
                  {partner
                    ? partner.last_watered_at
                      ? `Watered ${formatRelativeTime(partner.last_watered_at, nowTick)}`
                      : 'Has not watered yet'
                    : 'Share your invite link'}
                </span>
              </div>
            </div>

            {/* Shared Streak Flower-Chain */}
            <div className="streak-chain-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div className="flower-chain" aria-hidden="true">
                  {Array.from({ length: streakChainCount }).map((_, idx) => (
                    <FlowerIcon
                      key={idx}
                      size={16}
                      className={garden.shared_streak === 0 ? 'dim' : ''}
                    />
                  ))}
                </div>
                <span className="pixel-label" style={{ fontSize: 13 }}>
                  {garden.shared_streak} day streak
                </span>
              </div>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {unlocked.length}/6 keepsakes unlocked
              </span>
            </div>

            {/* Action Buttons */}
            <div className="dock-actions">
              <button
                type="button"
                className="btn-primary water-btn-main"
                onClick={handleWater}
                disabled={iWateredToday || wateringBusy}
              >
                <WaterCanIcon size={20} />
                <span>
                  {wateringBusy
                    ? 'Watering...'
                    : iWateredToday
                    ? 'Watered today'
                    : 'Water'}
                </span>
              </button>

              <button
                type="button"
                className="btn-pink"
                onClick={handleThinkingOfYou}
                disabled={pingsLeft <= 0 || pingBusy}
                title={`Send a warm sparkle (${pingsLeft} left today)`}
              >
                <HeartIcon size={16} color="#deb3b3" />
                <span>Sparkle ({pingsLeft})</span>
              </button>

              <button
                type="button"
                className="btn-ghost mobile-log-btn"
                onClick={() => {
                  sound.unlock();
                  sound.playBlip();
                  setShowMobileSheet(true);
                }}
              >
                <NoteIcon size={16} />
                <span>Log</span>
              </button>
            </div>
          </section>
        </main>

        {/* Desktop Side Panel (>= 1024px) */}
        <aside className="log-panel-desktop" aria-label="Garden log, daily prompt, and keepsakes">
          <div className="sheet-header">
            <span className="pixel-label">Garden Log &amp; Notes</span>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Best streak: {garden.best_streak}d
            </span>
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
        </aside>
      </div>

      {!isSupabaseConfigured && (
        <footer className="mode-footer">
          Local preview mode (multi-tab storage). Add VITE_SUPABASE_URL &amp; VITE_SUPABASE_ANON_KEY for cloud sync.
        </footer>
      )}

      {/* Mobile Slide-Up Sheet */}
      {showMobileSheet && (
        <div
          className="sheet-backdrop"
          role="presentation"
          onClick={() => setShowMobileSheet(false)}
        >
          <div
            className="sheet-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Garden log and daily prompt"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sheet-header">
              <span className="pixel-label">Garden Log &amp; Notes</span>
              <button
                type="button"
                className="btn-icon"
                onClick={() => setShowMobileSheet(false)}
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

      {/* Tap-the-plant Tiny Note Modal */}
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

      {/* Save Code / Settings Modal */}
      {showSaveModal && (
        <SaveModal
          inviteUrl={inviteUrl}
          hasPartner={Boolean(partner)}
          recoveryCode={getSavedRecoveryCode()}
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
