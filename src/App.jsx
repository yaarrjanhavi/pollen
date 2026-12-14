import React, { useEffect, useState } from 'react';
import { getActiveMembership, initBackend } from './lib/backend';
import GardenView from './components/GardenView';
import Onboarding from './components/Onboarding';

function extractInviteCode(pathname) {
  const match = String(pathname || '').match(/^\/join\/([A-Za-z0-9-]+)\/?$/);
  return match ? match[1].toUpperCase() : null;
}

export default function App() {
  const [inviteCode, setInviteCode] = useState(() => extractInviteCode(window.location.pathname));
  const [gardenId, setGardenId] = useState(null);
  const [initialNotice, setInitialNotice] = useState('');
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const onPopState = () => {
      setInviteCode(extractInviteCode(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      try {
        await initBackend();
        // If visiting /join/CODE, let Onboarding check invite & auto-enter if already a member.
        if (inviteCode) {
          setBooting(false);
          return;
        }
        const member = await getActiveMembership();
        if (!cancelled && member?.garden_id) {
          setGardenId(member.garden_id);
        }
      } catch {
        // Stay on onboarding if session lookup fails
      } finally {
        if (!cancelled) setBooting(false);
      }
    }
    boot();
    return () => {
      cancelled = true;
    };
  }, [inviteCode]);

  const handleEnteredGarden = (nextGardenId, meta = {}) => {
    setGardenId(nextGardenId);
    setInviteCode(null);
    if (window.location.pathname !== '/') {
      window.history.replaceState({}, '', '/');
    }
    if (meta.justCreated && meta.recoveryCode) {
      setInitialNotice(`Garden planted! Save code: ${meta.recoveryCode}`);
    } else if (meta.justJoined) {
      setInitialNotice('Welcome to your shared garden!');
    } else {
      setInitialNotice('');
    }
  };

  const handleClearInvite = () => {
    setInviteCode(null);
    if (window.location.pathname !== '/') {
      window.history.replaceState({}, '', '/');
    }
  };

  const handleLeaveGarden = () => {
    setGardenId(null);
    setInitialNotice('');
  };

  if (booting) {
    return (
      <div className="onboarding-page">
        <main className="onboarding-main">
          <div className="pixel-card" style={{ textAlign: 'center' }}>
            <p className="card-subtitle">Waking up the garden...</p>
          </div>
        </main>
      </div>
    );
  }

  if (gardenId) {
    return (
      <GardenView
        gardenId={gardenId}
        initialNotice={initialNotice}
        onLeaveGarden={handleLeaveGarden}
      />
    );
  }

  return (
    <Onboarding
      inviteCode={inviteCode}
      onEnteredGarden={handleEnteredGarden}
      onClearInvite={handleClearInvite}
    />
  );
}
