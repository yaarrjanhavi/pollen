import React, { useEffect, useState } from 'react';
import { PLANT_LIST, PLANTS } from '../data/plants';
import { createGarden, joinGarden, peekInvite, recoverGarden } from '../lib/backend';
import { sound } from '../lib/sound';
import { FlowerIcon, KeyIcon, SeedPreviewSprite } from './PixelIcons';

function mapErrorMessage(err) {
  const msg = String(err?.message || err || '');
  if (msg.includes('GARDEN_FULL')) {
    return 'This garden already has its two gardeners.';
  }
  if (msg.includes('GARDEN_NOT_FOUND')) {
    return 'We could not find a garden with that invite link.';
  }
  if (msg.includes('INVALID_RECOVERY_CODE')) {
    return 'That save code did not match a garden. Check the letters and dashes.';
  }
  if (msg.includes('INVALID_NAME')) {
    return 'Please enter a name between 1 and 24 characters.';
  }
  return msg ? `Something went gently wrong (${msg}).` : 'Something went gently wrong. Please try again.';
}

export default function Onboarding({ inviteCode, onEnteredGarden, onClearInvite }) {
  const [mode, setMode] = useState(inviteCode ? 'join' : 'create'); // 'create' | 'join' | 'recover'
  const [createStep, setCreateStep] = useState('welcome'); // 'welcome' | 'seed'
  const [name, setName] = useState('');
  const [plantType, setPlantType] = useState('cherry_blossom');
  const [recoveryInput, setRecoveryInput] = useState('');
  const [inviteInfo, setInviteInfo] = useState(null);
  const [loadingInvite, setLoadingInvite] = useState(Boolean(inviteCode));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!inviteCode) {
      setInviteInfo(null);
      setLoadingInvite(false);
      if (mode === 'join') setMode('create');
      return;
    }

    let cancelled = false;
    setMode('join');
    setLoadingInvite(true);
    setError('');

    peekInvite(inviteCode)
      .then((info) => {
        if (cancelled) return;
        setInviteInfo(info);
        if (info?.already_member && info?.garden_id) {
          onEnteredGarden(info.garden_id);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(mapErrorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoadingInvite(false);
      });

    return () => {
      cancelled = true;
    };
  }, [inviteCode]);

  const handleCreate = async (e) => {
    e.preventDefault();
    sound.unlock();
    sound.playBlip();
    setError('');
    setSubmitting(true);
    try {
      const res = await createGarden({ name: name.trim(), plantType });
      sound.playGrow();
      onEnteredGarden(res.garden.id, { justCreated: true, recoveryCode: res.recovery_code });
    } catch (err) {
      setError(mapErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    sound.unlock();
    sound.playBlip();
    setError('');
    setSubmitting(true);
    try {
      const res = await joinGarden({ inviteCode, name: name.trim() });
      sound.playPartnerBell();
      onEnteredGarden(res.garden.id, { justJoined: true, recoveryCode: res.recovery_code });
    } catch (err) {
      setError(mapErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecover = async (e) => {
    e.preventDefault();
    sound.unlock();
    sound.playBlip();
    setError('');
    setSubmitting(true);
    try {
      const res = await recoverGarden(recoveryInput);
      sound.playGrow();
      onEnteredGarden(res.garden.id);
    } catch (err) {
      setError(mapErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="onboarding-page">
      <header className="app-header">
        <div className="brand-lockup">
          <FlowerIcon size={24} />
          <div>
            <h1 className="brand-wordmark">Pollen</h1>
            <p className="brand-tagline">grow something together</p>
          </div>
        </div>
        <div className="header-actions">
          {mode !== 'recover' ? (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                sound.unlock();
                sound.playBlip();
                setError('');
                setMode('recover');
              }}
            >
              <KeyIcon size={16} />
              <span>Save code</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                sound.unlock();
                sound.playBlip();
                setError('');
                setMode(inviteCode ? 'join' : 'create');
              }}
            >
              Back
            </button>
          )}
        </div>
      </header>

      <main className="onboarding-main">
        {mode === 'recover' && (
          <form className="pixel-card" onSubmit={handleRecover}>
            <h2 className="card-title">Return to your garden</h2>
            <p className="card-subtitle">
              Cleared your browser or switched devices? Enter your personal save code to step back in.
            </p>
            {error && <div className="error-banner" role="alert">{error}</div>}
            <div className="field-group">
              <label className="pixel-label" htmlFor="recovery-code-input">
                Save my garden code
              </label>
              <input
                id="recovery-code-input"
                className="pixel-input"
                type="text"
                placeholder="PLN-XXXX-XXXX"
                value={recoveryInput}
                onChange={(e) => setRecoveryInput(e.target.value)}
                required
                autoComplete="off"
              />
            </div>
            <button type="submit" className="btn-primary" disabled={submitting || !recoveryInput.trim()}>
              {submitting ? 'Opening gate...' : 'Open my garden'}
            </button>
          </form>
        )}

        {mode === 'join' && (
          <div className="pixel-card">
            {loadingInvite ? (
              <p className="card-subtitle">Checking your garden invite...</p>
            ) : !inviteInfo?.found ? (
              <>
                <h2 className="card-title">Invite not found</h2>
                <p className="card-subtitle">
                  This invite link does not match an active garden. You can ask your friend for a fresh link or plant a new one.
                </p>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    sound.unlock();
                    sound.playBlip();
                    onClearInvite();
                    setCreateStep('welcome');
                    setMode('create');
                  }}
                >
                  Plant a new garden
                </button>
              </>
            ) : inviteInfo.is_full ? (
              <>
                <h2 className="card-title">This garden is full</h2>
                <p className="card-subtitle">
                  Pollen gardens hold exactly two people, and both spots here are already taken.
                </p>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    sound.unlock();
                    sound.playBlip();
                    onClearInvite();
                    setCreateStep('welcome');
                    setMode('create');
                  }}
                >
                  Start your own garden
                </button>
              </>
            ) : (
              <form onSubmit={handleJoin} className="field-group" style={{ gap: 16 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <SeedPreviewSprite plantType={inviteInfo.plant_type} size={48} />
                  <div>
                    <h2 className="card-title">You were invited</h2>
                    <p className="card-subtitle">
                      {inviteInfo.creator_name || 'Someone special'} planted a{' '}
                      {PLANTS[inviteInfo.plant_type]?.name || 'seed'} and saved a spot for you.
                    </p>
                  </div>
                </div>

                {error && <div className="error-banner" role="alert">{error}</div>}

                <div className="field-group">
                  <label className="pixel-label" htmlFor="join-name-input">
                    Your name
                  </label>
                  <input
                    id="join-name-input"
                    className="pixel-input"
                    type="text"
                    maxLength={24}
                    placeholder="e.g. Sam"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>

                <button type="submit" className="btn-primary" disabled={submitting || !name.trim()}>
                  {submitting ? 'Joining...' : 'Join our garden'}
                </button>
              </form>
            )}
          </div>
        )}

        {mode === 'create' && createStep === 'welcome' && (
          <form
            className="pixel-card"
            onSubmit={(e) => {
              e.preventDefault();
              sound.unlock();
              sound.playBlip();
              if (!name.trim()) {
                setError('Please enter your name to begin.');
                return;
              }
              setError('');
              setCreateStep('seed');
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <FlowerIcon size={36} />
              <div>
                <h2 className="card-title">Hi there, welcome to Pollen</h2>
                <p className="card-subtitle">
                  A tiny shared pixel garden for two. Water the same plant once a day and grow something together, no accounts needed.
                </p>
              </div>
            </div>

            {error && <div className="error-banner" role="alert">{error}</div>}

            <div className="field-group">
              <label className="pixel-label" htmlFor="creator-name-input">
                First, what should we call you?
              </label>
              <input
                id="creator-name-input"
                className="pixel-input"
                type="text"
                maxLength={24}
                placeholder="e.g. Maya"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            </div>

            <button type="submit" className="btn-primary" disabled={!name.trim()}>
              Next, choose a seed
            </button>
          </form>
        )}

        {mode === 'create' && createStep === 'seed' && (
          <form className="pixel-card" onSubmit={handleCreate}>
            <div>
              <h2 className="card-title">Nice to meet you, {name.trim()}</h2>
              <p className="card-subtitle">
                Pick a tiny seed to plant. Right after, you can send the invite link to someone special.
              </p>
            </div>

            {error && <div className="error-banner" role="alert">{error}</div>}

            <fieldset style={{ border: 'none', padding: 0, margin: 0 }}>
              <legend className="pixel-label" style={{ marginBottom: 8 }}>
                Choose a seed to grow together
              </legend>
              <div className="seed-grid" role="radiogroup" aria-label="Seed selection">
                {PLANT_LIST.map((plant) => {
                  const selected = plant.id === plantType;
                  return (
                    <button
                      key={plant.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`seed-option ${selected ? 'selected' : ''}`}
                      onClick={() => {
                        sound.unlock();
                        sound.playBlip();
                        setPlantType(plant.id);
                      }}
                    >
                      <SeedPreviewSprite plantType={plant.id} size={44} />
                      <span className="seed-name">{plant.name}</span>
                      <span className="seed-desc">{plant.subtitle}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div style={{ display: 'flex', gap: 10 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  sound.unlock();
                  sound.playBlip();
                  setError('');
                  setCreateStep('welcome');
                }}
              >
                Back
              </button>
              <button
                type="submit"
                className="btn-primary"
                style={{ flex: 1 }}
                disabled={submitting || !name.trim()}
              >
                {submitting ? 'Planting...' : 'Plant our garden'}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
