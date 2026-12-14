import crypto from 'node:crypto';

function findEnv(exactNames, suffixes) {
  for (const name of exactNames) {
    if (process.env[name]) return String(process.env[name]).trim();
  }
  for (const [key, val] of Object.entries(process.env)) {
    if (!val) continue;
    if (suffixes.some((s) => key.endsWith(`_${s}`) || key === s)) {
      return String(val).trim();
    }
  }
  return '';
}

function getRedisConfig() {
  const url = findEnv(
    ['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL'],
    ['KV_REST_API_URL', 'UPSTASH_REDIS_REST_URL', 'REST_API_URL', 'REDIS_REST_URL']
  ).replace(/\/+$/, '');

  const token = findEnv(
    ['KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN'],
    ['KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_TOKEN', 'REST_API_TOKEN', 'REDIS_REST_TOKEN']
  );

  return { url, token };
}

const ALLOWED_PLANTS = new Set(['cherry_blossom', 'sunflower', 'tulip', 'cactus', 'bonsai']);
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function isConfigured() {
  const { url, token } = getRedisConfig();
  return Boolean(url && token);
}

async function redisCmd(...args) {
  const { url, token } = getRedisConfig();
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(args),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`REDIS_HTTP_${res.status}: ${txt}`);
  }
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

async function getJson(key) {
  const raw = await redisCmd('GET', key);
  if (!raw) return null;
  return typeof raw === 'string' ? JSON.parse(raw) : raw;
}

async function setJson(key, val) {
  await redisCmd('SET', key, JSON.stringify(val));
}

function randomCode(len) {
  let out = '';
  for (let i = 0; i < len; i++) {
    out += CODE_CHARS[crypto.randomInt(0, CODE_CHARS.length)];
  }
  return out;
}

function hashCode(code) {
  return crypto
    .createHash('sha256')
    .update(String(code || '').trim().toUpperCase())
    .digest('hex');
}

function sanitizeMember(m) {
  const { secret_token: _tok, recovery_code_hash: _hash, ...pub } = m;
  return pub;
}

function prevDateString(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

function sendError(res, status, code) {
  res.status(status).json({ error: code });
}

function getSearchParams(req) {
  try {
    return new URL(req.url || '/', 'http://localhost').searchParams;
  } catch {
    return new URLSearchParams();
  }
}

async function readJsonBody(req) {
  if (req.body !== undefined && req.body !== null) {
    return typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body;
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const params = getSearchParams(req);
  const action = String(req.query?.action ?? params.get('action') ?? '');

  // Status probe so the frontend knows whether Upstash Redis is connected.
  if (req.method === 'GET' && action === 'status') {
    const { url, token } = getRedisConfig();
    res.status(200).json({
      configured: Boolean(url && token),
      hasUrl: Boolean(url),
      hasToken: Boolean(token),
    });
    return;
  }

  if (!isConfigured()) {
    sendError(res, 503, 'REDIS_NOT_CONFIGURED');
    return;
  }

  const userToken = String(req.headers['x-pollen-token'] || '').trim();

  try {
    if (req.method === 'GET' && action === 'membership') {
      if (!userToken) {
        res.status(200).json({ member: null });
        return;
      }
      const ref = await getJson(`pollen:user:${hashCode(userToken)}`);
      if (!ref?.gardenId) {
        res.status(200).json({ member: null });
        return;
      }
      const doc = await getJson(`pollen:garden:${ref.gardenId}`);
      const member = doc?.members?.find((m) => m.secret_token === userToken);
      res.status(200).json({ member: member ? sanitizeMember(member) : null });
      return;
    }

    if (req.method === 'GET' && action === 'peek') {
      const inviteCode = String(req.query?.code ?? params.get('code') ?? '').trim().toUpperCase();
      if (!inviteCode) {
        res.status(200).json({ found: false });
        return;
      }
      const gardenId = await redisCmd('GET', `pollen:invite:${inviteCode}`);
      if (!gardenId) {
        res.status(200).json({ found: false });
        return;
      }
      const doc = await getJson(`pollen:garden:${gardenId}`);
      if (!doc) {
        res.status(200).json({ found: false });
        return;
      }
      const alreadyMember = Boolean(
        userToken && doc.members.some((m) => m.secret_token === userToken)
      );
      const isFull = doc.members.length >= 2;
      if (isFull && !alreadyMember) {
        res.status(200).json({ found: true, is_full: true, already_member: false });
        return;
      }
      const creator = doc.members.find((m) => m.role === 1);
      res.status(200).json({
        found: true,
        is_full: isFull,
        already_member: alreadyMember,
        garden_id: doc.garden.id,
        plant_type: doc.garden.plant_type,
        creator_name: creator ? creator.name : 'Someone special',
      });
      return;
    }

    if (req.method === 'GET' && action === 'state') {
      const gardenId = String(req.query?.gardenId ?? params.get('gardenId') ?? '').trim();
      if (!userToken || !gardenId) {
        sendError(res, 403, 'NOT_A_MEMBER');
        return;
      }
      const doc = await getJson(`pollen:garden:${gardenId}`);
      if (!doc) {
        sendError(res, 404, 'GARDEN_NOT_FOUND');
        return;
      }
      const meRaw = doc.members.find((m) => m.secret_token === userToken);
      if (!meRaw) {
        sendError(res, 403, 'NOT_A_MEMBER');
        return;
      }
      const members = [...doc.members].sort((a, b) => a.role - b.role).map(sanitizeMember);
      const me = sanitizeMember(meRaw);
      const partner = members.find((m) => m.id !== me.id) || null;
      const waterings = [...(doc.waterings || [])]
        .sort((a, b) => new Date(b.watered_at) - new Date(a.watered_at))
        .slice(0, 60);
      const notes = [...(doc.notes || [])]
        .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        .slice(0, 80);

      res.status(200).json({
        garden: doc.garden,
        members,
        me,
        partner,
        waterings,
        notes,
      });
      return;
    }

    if (req.method !== 'POST') {
      sendError(res, 405, 'METHOD_NOT_ALLOWED');
      return;
    }

    const body = await readJsonBody(req);

    if (!userToken) {
      sendError(res, 401, 'AUTH_REQUIRED');
      return;
    }

    if (action === 'create') {
      const name = String(body.name || '').trim();
      const plantType = String(body.plantType || 'cherry_blossom');
      const timezone = String(body.timezone || 'UTC').trim() || 'UTC';

      if (name.length < 1 || name.length > 24) {
        sendError(res, 400, 'INVALID_NAME');
        return;
      }
      if (!ALLOWED_PLANTS.has(plantType)) {
        sendError(res, 400, 'INVALID_PLANT');
        return;
      }

      let inviteCode = randomCode(6);
      for (let i = 0; i < 6; i++) {
        const exists = await redisCmd('GET', `pollen:invite:${inviteCode}`);
        if (!exists) break;
        inviteCode = randomCode(6);
      }

      const recoveryCode = `PLN-${randomCode(4)}-${randomCode(4)}`;
      const now = new Date().toISOString();
      const garden = {
        id: crypto.randomUUID(),
        invite_code: inviteCode,
        plant_type: plantType,
        total_points: 0,
        shared_streak: 0,
        best_streak: 0,
        last_double_date: null,
        last_watered_at: null,
        created_at: now,
      };
      const member = {
        id: crypto.randomUUID(),
        garden_id: garden.id,
        user_id: crypto.randomUUID(),
        secret_token: userToken,
        name,
        role: 1,
        timezone,
        last_watered_at: null,
        last_watered_date: null,
        recovery_code_hash: hashCode(recoveryCode),
        joined_at: now,
      };

      const doc = { garden, members: [member], waterings: [], notes: [] };
      await setJson(`pollen:garden:${garden.id}`, doc);
      await redisCmd('SET', `pollen:invite:${inviteCode}`, garden.id);
      await setJson(`pollen:recovery:${member.recovery_code_hash}`, {
        gardenId: garden.id,
        memberId: member.id,
      });
      await setJson(`pollen:user:${hashCode(userToken)}`, {
        gardenId: garden.id,
        memberId: member.id,
      });

      res.status(200).json({
        garden,
        member: sanitizeMember(member),
        recovery_code: recoveryCode,
      });
      return;
    }

    if (action === 'join') {
      const inviteCode = String(body.inviteCode || '').trim().toUpperCase();
      const name = String(body.name || '').trim();
      const timezone = String(body.timezone || 'UTC').trim() || 'UTC';

      const gardenId = await redisCmd('GET', `pollen:invite:${inviteCode}`);
      if (!gardenId) {
        sendError(res, 404, 'GARDEN_NOT_FOUND');
        return;
      }
      const doc = await getJson(`pollen:garden:${gardenId}`);
      if (!doc) {
        sendError(res, 404, 'GARDEN_NOT_FOUND');
        return;
      }

      const existing = doc.members.find((m) => m.secret_token === userToken);
      if (existing) {
        res.status(200).json({ garden: doc.garden, member: sanitizeMember(existing) });
        return;
      }

      if (doc.members.length >= 2) {
        sendError(res, 403, 'GARDEN_FULL');
        return;
      }
      if (name.length < 1 || name.length > 24) {
        sendError(res, 400, 'INVALID_NAME');
        return;
      }

      const recoveryCode = `PLN-${randomCode(4)}-${randomCode(4)}`;
      const member = {
        id: crypto.randomUUID(),
        garden_id: doc.garden.id,
        user_id: crypto.randomUUID(),
        secret_token: userToken,
        name,
        role: 2,
        timezone,
        last_watered_at: null,
        last_watered_date: null,
        recovery_code_hash: hashCode(recoveryCode),
        joined_at: new Date().toISOString(),
      };

      doc.members.push(member);
      await setJson(`pollen:garden:${doc.garden.id}`, doc);
      await setJson(`pollen:recovery:${member.recovery_code_hash}`, {
        gardenId: doc.garden.id,
        memberId: member.id,
      });
      await setJson(`pollen:user:${hashCode(userToken)}`, {
        gardenId: doc.garden.id,
        memberId: member.id,
      });

      res.status(200).json({
        garden: doc.garden,
        member: sanitizeMember(member),
        recovery_code: recoveryCode,
      });
      return;
    }

    if (action === 'recover') {
      const recoveryCode = String(body.recoveryCode || '').trim().toUpperCase();
      const ref = await getJson(`pollen:recovery:${hashCode(recoveryCode)}`);
      if (!ref?.gardenId) {
        sendError(res, 404, 'INVALID_RECOVERY_CODE');
        return;
      }
      const doc = await getJson(`pollen:garden:${ref.gardenId}`);
      const member = doc?.members?.find((m) => m.id === ref.memberId);
      if (!member) {
        sendError(res, 404, 'INVALID_RECOVERY_CODE');
        return;
      }

      member.secret_token = userToken;
      await setJson(`pollen:garden:${doc.garden.id}`, doc);
      await setJson(`pollen:user:${hashCode(userToken)}`, {
        gardenId: doc.garden.id,
        memberId: member.id,
      });

      res.status(200).json({ garden: doc.garden, member: sanitizeMember(member) });
      return;
    }

    if (action === 'water') {
      const gardenId = String(body.gardenId || '');
      const localDate = String(body.localDate || '');
      const timezone = String(body.timezone || 'UTC').trim() || 'UTC';

      const doc = await getJson(`pollen:garden:${gardenId}`);
      const member = doc?.members?.find((m) => m.secret_token === userToken);
      if (!doc || !member) {
        sendError(res, 403, 'NOT_A_MEMBER');
        return;
      }

      const already = doc.waterings.some(
        (w) => w.member_id === member.id && w.local_date === localDate
      );
      if (already) {
        sendError(res, 409, 'ALREADY_WATERED_TODAY');
        return;
      }

      const cutoffMs = Date.now() - 18 * 60 * 60 * 1000;
      const partnerWatering = [...doc.waterings]
        .filter(
          (w) =>
            w.member_id !== member.id &&
            !w.paired_with &&
            (w.local_date === localDate || new Date(w.watered_at).getTime() >= cutoffMs)
        )
        .sort((a, b) => new Date(b.watered_at) - new Date(a.watered_at))[0];

      const isDouble = Boolean(partnerWatering);
      const now = new Date().toISOString();
      const newWatering = {
        id: crypto.randomUUID(),
        garden_id: gardenId,
        member_id: member.id,
        local_date: localDate,
        points_awarded: 1,
        is_double_bloom: isDouble,
        paired_with: isDouble ? partnerWatering.id : null,
        watered_at: now,
      };

      if (isDouble) {
        partnerWatering.paired_with = newWatering.id;
        partnerWatering.is_double_bloom = true;

        if (doc.garden.last_double_date === localDate) {
          doc.garden.shared_streak = Math.max(doc.garden.shared_streak, 1);
        } else if (doc.garden.last_double_date === prevDateString(localDate)) {
          doc.garden.shared_streak += 1;
        } else {
          doc.garden.shared_streak = 1;
        }
        doc.garden.best_streak = Math.max(doc.garden.best_streak, doc.garden.shared_streak);
        doc.garden.last_double_date = localDate;
      }

      doc.garden.total_points += 1;
      doc.garden.last_watered_at = now;
      member.last_watered_at = now;
      member.last_watered_date = localDate;
      member.timezone = timezone;

      doc.waterings.unshift(newWatering);
      if (doc.waterings.length > 120) doc.waterings.length = 120;

      await setJson(`pollen:garden:${gardenId}`, doc);
      res.status(200).json({
        garden: doc.garden,
        watering: newWatering,
        is_double_bloom: isDouble,
      });
      return;
    }

    if (action === 'note') {
      const gardenId = String(body.gardenId || '');
      const cleanBody = String(body.body || '').trim().slice(0, 80);
      const localDate = String(body.localDate || '');

      const doc = await getJson(`pollen:garden:${gardenId}`);
      const member = doc?.members?.find((m) => m.secret_token === userToken);
      if (!doc || !member) {
        sendError(res, 403, 'NOT_A_MEMBER');
        return;
      }
      if (!cleanBody) {
        sendError(res, 400, 'INVALID_NOTE');
        return;
      }

      const note = {
        id: crypto.randomUUID(),
        garden_id: gardenId,
        member_id: member.id,
        kind: 'note',
        body: cleanBody,
        prompt_date: null,
        prompt_question: null,
        local_date: localDate,
        created_at: new Date().toISOString(),
      };

      doc.notes.unshift(note);
      if (doc.notes.length > 160) doc.notes.length = 160;
      await setJson(`pollen:garden:${gardenId}`, doc);
      res.status(200).json({ note });
      return;
    }

    if (action === 'prompt') {
      const gardenId = String(body.gardenId || '');
      const cleanBody = String(body.body || '').trim().slice(0, 100);
      const promptQuestion = String(body.promptQuestion || '').trim();
      const localDate = String(body.localDate || '');

      const doc = await getJson(`pollen:garden:${gardenId}`);
      const member = doc?.members?.find((m) => m.secret_token === userToken);
      if (!doc || !member) {
        sendError(res, 403, 'NOT_A_MEMBER');
        return;
      }
      if (!cleanBody) {
        sendError(res, 400, 'INVALID_PROMPT');
        return;
      }

      const exists = doc.notes.some(
        (n) => n.member_id === member.id && n.kind === 'prompt' && n.prompt_date === localDate
      );
      if (exists) {
        sendError(res, 409, 'PROMPT_ALREADY_ANSWERED');
        return;
      }

      const note = {
        id: crypto.randomUUID(),
        garden_id: gardenId,
        member_id: member.id,
        kind: 'prompt',
        body: cleanBody,
        prompt_date: localDate,
        prompt_question: promptQuestion,
        local_date: localDate,
        created_at: new Date().toISOString(),
      };

      doc.notes.unshift(note);
      if (doc.notes.length > 160) doc.notes.length = 160;
      await setJson(`pollen:garden:${gardenId}`, doc);
      res.status(200).json({ note });
      return;
    }

    if (action === 'ping') {
      const gardenId = String(body.gardenId || '');
      const localDate = String(body.localDate || '');

      const doc = await getJson(`pollen:garden:${gardenId}`);
      const member = doc?.members?.find((m) => m.secret_token === userToken);
      if (!doc || !member) {
        sendError(res, 403, 'NOT_A_MEMBER');
        return;
      }

      const todayCount = doc.notes.filter(
        (n) => n.member_id === member.id && n.kind === 'ping' && n.local_date === localDate
      ).length;
      if (todayCount >= 5) {
        sendError(res, 429, 'PING_LIMIT_REACHED');
        return;
      }

      const note = {
        id: crypto.randomUUID(),
        garden_id: gardenId,
        member_id: member.id,
        kind: 'ping',
        body: 'Thinking of you',
        prompt_date: null,
        prompt_question: null,
        local_date: localDate,
        created_at: new Date().toISOString(),
      };

      doc.notes.unshift(note);
      if (doc.notes.length > 160) doc.notes.length = 160;
      await setJson(`pollen:garden:${gardenId}`, doc);
      res.status(200).json({ note, remaining: 5 - (todayCount + 1) });
      return;
    }

    sendError(res, 400, 'UNKNOWN_ACTION');
  } catch (err) {
    sendError(res, 500, err?.message || 'INTERNAL_ERROR');
  }
}
