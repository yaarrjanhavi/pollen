import React, { useEffect, useRef } from 'react';
import { PLANTS, getGrowthStage, getPlantHealth } from '../data/plants';
import { getUnlockedDecorations } from '../data/decorations';
import { getTimeOfDay } from '../lib/time';

/**
 * Pixel-art scene matching the exact 10px-block aesthetic and palette of the sample HTML,
 * while dynamically drawing the garden's plant type, growth stage, health, decorations,
 * and local time-of-day sky.
 */

function px(ctx, x, y, w, h, col) {
  ctx.fillStyle = col;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawDitherBand(ctx, w, y, h, c1, c2) {
  px(ctx, 0, y, w, h, c1);
  for (let row = 0; row < h; row++) {
    for (let x = row % 2; x < w; x += 2) {
      px(ctx, x, y + row, 1, 1, c2);
    }
  }
}

function drawSky(ctx, w, h, tod, plant, weather, frame, reducedMotion) {
  // Exact sample HTML day sky bands, plus gentle dawn/dusk/night and live weather tints
  const skies = {
    day: ['#a9bcc4', '#b4c6cd', '#bac9cf', '#c5d3d8', '#d2dde1'],
    dawn: ['#9e95ad', '#b7a4b5', '#deb3b3', '#e8c4c7', '#efe0d6'],
    dusk: ['#6f5d78', '#967283', '#c48a94', '#deb3b3', '#ebd0c3'],
    night: ['#20243b', '#2b304d', '#373d5e', '#464d70', '#585f82'],
  };
  let pal = skies[tod] || skies.day;

  if (weather === 'rain') {
    pal =
      tod === 'night'
        ? ['#1a2033', '#232b40', '#2e3850', '#3a4661', '#495670']
        : ['#7e94a1', '#8da2ae', '#9cb0bb', '#aebec7', '#c2cfd6'];
  } else if (weather === 'thunder') {
    pal = ['#384252', '#475366', '#566478', '#66758a', '#78889c'];
  } else if (weather === 'cloudy' || weather === 'mist') {
    pal =
      tod === 'night'
        ? ['#24283d', '#2f344d', '#3d425c', '#4c526e', '#5d6380']
        : ['#9eb0ba', '#aabbc4', '#b7c6ce', '#c5d2d8', '#d4dee3'];
  } else if (weather === 'snow') {
    pal =
      tod === 'night'
        ? ['#232942', '#2f3654', '#3d4566', '#4c5578', '#626c8f']
        : ['#a7bac4', '#b7c8d1', '#c7d6de', '#d5e2e8', '#e6eef2'];
  }

  const skyBottom = Math.round(h * 0.54);
  const b1 = Math.round(skyBottom * 0.22);
  const b2 = Math.round(skyBottom * 0.56);
  const b3 = Math.round(skyBottom * 0.82);

  px(ctx, 0, 0, w, b1, pal[0]);
  drawDitherBand(ctx, w, b1, 2, pal[0], pal[1]);
  px(ctx, 0, b1 + 2, w, b2 - b1, pal[1]);
  drawDitherBand(ctx, w, b2, 2, pal[1], pal[2]);
  px(ctx, 0, b2 + 2, w, b3 - b2, pal[2]);
  drawDitherBand(ctx, w, b3, 2, pal[2], pal[3]);
  px(ctx, 0, b3 + 2, w, skyBottom - b3 + 4, pal[4]);

  if (plant?.sceneTint?.skyTint) {
    ctx.fillStyle = plant.sceneTint.skyTint;
    ctx.fillRect(0, 0, w, skyBottom);
  }

  const isWide = w >= 80;
  const isStormy = weather === 'rain' || weather === 'thunder';
  const showSunOrMoon = !isStormy;

  if (showSunOrMoon) {
    if (tod === 'night') {
      const mx = isWide ? Math.round(w * 0.14) : Math.round(w * 0.18);
      const my = isWide ? 8 : 10;
      // Crescent moon: a disc with a shifted disc cut out of it
      for (let yy = -4; yy <= 4; yy++) {
        for (let xx = -4; xx <= 4; xx++) {
          const inDisc = Math.hypot(xx, yy) <= 3.6;
          const inCut = Math.hypot(xx - 2, yy + 1) <= 3.2;
          if (inDisc && !inCut) px(ctx, mx + xx, my + yy, 1, 1, xx + yy < -1 ? '#f7f1ea' : '#ebe1d8');
        }
      }
      if (weather === 'clear') {
        [
          [0.28, 0.08],
          [0.45, 0.14],
          [0.64, 0.09],
          [0.82, 0.16],
          [0.36, 0.24],
          [0.72, 0.25],
        ].forEach(([rx, ry], idx) => {
          const twinkle = !reducedMotion && (frame + idx * 3) % 14 < 4;
          px(ctx, Math.round(rx * w), Math.round(ry * h), 1, 1, twinkle ? '#f2c94c' : '#ebe1d8');
        });
      }
    } else {
      // Exact sun from sample HTML (muted slightly under clouds)
      const sx = isWide ? 12 : 6;
      const sy = isWide ? 8 : 14;
      px(ctx, sx - 3, sy - 2, 7, 5, '#f2c94c');
      px(ctx, sx - 2, sy - 3, 5, 7, '#f2c94c');
      px(ctx, sx - 4, sy - 1, 1, 3, '#f7dc8a');
      px(ctx, sx + 4, sy - 1, 1, 3, '#f7dc8a');
      px(ctx, sx - 1, sy - 4, 3, 1, '#f7dc8a');
      px(ctx, sx - 1, sy + 4, 3, 1, '#f7dc8a');
    }
  }

  // Clouds (more and darker during cloudy/rain/thunder)
  const drift = reducedMotion ? 0 : Math.floor(frame / 18);
  const cloudCount = isStormy || weather === 'cloudy' ? 5 : 2;
  const cloudPal =
    weather === 'thunder'
      ? ['#7b8794', '#6b7785', '#586370']
      : weather === 'rain'
      ? ['#b6c2c7', '#9eadb5', '#8797a1']
      : ['#f7f1ea', '#ebe1d8', '#cfd5d6'];

  for (let i = 0; i < cloudCount; i++) {
    const base = isWide ? (i * 27 + 12) : (i * 11 + 4);
    const cx0 = ((base + Math.floor(drift * (i % 2 === 0 ? 1 : 0.7))) % (w + 18)) - 10;
    const cy0 = (isWide ? 10 : 9) + (i % 3) * 7;
    drawCloud(ctx, cx0, cy0, cloudPal);
  }

  // Subtle lightning flash on thunder
  if (weather === 'thunder' && !reducedMotion && frame % 54 >= 52) {
    const lx = Math.round(w * 0.56);
    px(ctx, lx, 12, 2, 5, '#f7dc8a');
    px(ctx, lx - 1, 17, 2, 5, '#f2c94c');
    px(ctx, lx, 22, 1, 4, '#f7f1ea');
  }

  // Scattered floating golden pollen sparkles on clear/cloudy days
  if (weather === 'clear' || weather === 'cloudy') {
    const sparkles = [
      [0.32, 0.24],
      [0.52, 0.19],
      [0.41, 0.34],
      [0.64, 0.29],
      [0.24, 0.41],
      [0.76, 0.36],
    ];
    sparkles.forEach(([rx, ry], i) => {
      const bob = !reducedMotion && (frame + i * 4) % 16 < 8 ? 0 : 1;
      px(ctx, Math.round(rx * w), Math.round(ry * h) - bob, 1, 1, i % 2 === 0 ? '#f2c94c' : '#f7dc8a');
    });
  }
}

function drawCloud(ctx, x, y, pal = ['#f7f1ea', '#ebe1d8', '#cfd5d6']) {
  px(ctx, x, y, 8, 2, pal[0]);
  px(ctx, x + 2, y - 1, 5, 1, pal[0]);
  px(ctx, x - 1, y + 1, 10, 2, pal[1]);
  px(ctx, x + 1, y + 3, 7, 1, pal[2]);
}

function drawWeatherParticles(ctx, w, h, weather, frame, reducedMotion, gy) {
  if (!weather || weather === 'clear' || weather === 'cloudy') return;

  if (weather === 'mist') {
    const shift = reducedMotion ? 0 : Math.floor(frame / 10) % 4;
    for (let x = shift; x < w; x += 4) {
      px(ctx, x, gy - 7, 2, 1, 'rgba(235, 225, 216, 0.55)');
      px(ctx, (x + 2) % w, gy - 5, 2, 1, 'rgba(207, 213, 214, 0.45)');
    }
    return;
  }

  if (weather === 'rain' || weather === 'thunder') {
    const dropCount = Math.max(16, Math.round(w * 0.32));
    for (let i = 0; i < dropCount; i++) {
      const rx = (i * 19 + Math.floor(frame * 0.5)) % w;
      const ry = (i * 13 + (reducedMotion ? 0 : frame * 2)) % (gy + 6);
      px(ctx, rx, ry, 1, 2, i % 2 === 0 ? '#d2dde1' : '#a9bcc4');
      if (ry >= gy + 2) {
        px(ctx, rx - 1, gy + 4, 3, 1, 'rgba(210, 221, 225, 0.55)');
      }
    }
    return;
  }

  if (weather === 'snow') {
    // Light snow dusting along grass ridge
    for (let x = 0; x < w; x += 3) {
      px(ctx, x, gy - 6, 2, 1, 'rgba(247, 241, 234, 0.7)');
    }
    const flakeCount = Math.max(18, Math.round(w * 0.34));
    for (let i = 0; i < flakeCount; i++) {
      const sway = reducedMotion ? 0 : Math.round(Math.sin(frame * 0.15 + i) * 1);
      const fx = (i * 17 + sway + w) % w;
      const fy = (i * 11 + (reducedMotion ? 0 : Math.floor(frame * 0.7))) % (gy + 8);
      px(ctx, fx, fy, 1, 1, i % 2 === 0 ? '#f7f1ea' : '#ebe1d8');
    }
  }
}

function gh(x, y, s = 0) {
  let n = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function drawGround(ctx, w, h, tod, plant, healthStatus, cx, gy) {
  const isNight = tod === 'night';
  const dim = isNight || tod === 'dusk';
  const hillTop = gy - 6;

  // Grass ridge: light top edge, mid body, darker underside
  px(ctx, 0, hillTop, w, 1, isNight ? '#5d6a4f' : '#b3bf98');
  px(ctx, 0, hillTop + 1, w, 3, isNight ? '#4f5944' : '#9aa684');
  px(ctx, 0, hillTop + 4, w, 3, isNight ? '#434d39' : '#7d8456');

  // Little grass tufts poking above the ridge
  for (let x = 1; x < w - 1; x++) {
    const r = gh(x, 1);
    if (r < 0.16) {
      const tall = r < 0.06 ? 2 : 1;
      const c = isNight ? '#5d6a4f' : '#a9b58f';
      px(ctx, x, hillTop - tall, 1, tall, c);
      if (tall === 2) px(ctx, x + 1, hillTop - 1, 1, 1, c);
    }
  }

  drawDitherBand(ctx, w, hillTop + 7, 2, isNight ? '#383d29' : '#6d6a38', isNight ? '#484d33' : '#8a8a4a');

  const mossMain = isNight ? '#34321e' : '#5c5530';
  const mossSpeckle = isNight ? '#282616' : '#4f4a28';
  const mossLight = isNight ? '#3d3a24' : '#6a6338';
  px(ctx, 0, hillTop + 9, w, h - (hillTop + 9), mossMain);

  for (let y = hillTop + 10; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const r = gh(x, y, 3);
      if (r < 0.05) px(ctx, x, y, 1, 1, mossSpeckle);
      else if (r < 0.085) px(ctx, x, y, 1, 1, mossLight);
    }
  }

  // Small flowers scattered in the grass (kept clear of the centre)
  const fl = dim ? ['#a8707a', '#b8a98a', '#b09a52'] : ['#e08aa0', '#f7f1ea', '#f2c94c'];
  for (let i = 0; i < Math.max(6, Math.round(w / 9)); i++) {
    const x = Math.round(gh(i, 7, 5) * (w - 4)) + 2;
    const y = hillTop + 11 + Math.round(gh(i, 8, 5) * Math.max(1, h - hillTop - 16));
    if (Math.abs(x - cx) < 9 && y < gy + 4) continue;
    px(ctx, x, y, 1, 1, fl[i % 3]);
    px(ctx, x, y + 1, 1, 1, isNight ? '#3d5030' : '#6f8f4a');
  }

  if (plant?.id === 'cherry_blossom') {
    [[-16, 3], [12, 4], [-8, 7], [19, 2], [-12, 9], [6, 10]].forEach(([dx, dy]) => {
      px(ctx, cx + dx, gy + dy, 1, 1, '#deb3b3');
    });
  }

  // Soil mound: rounded, lit from the top-left
  const ok = healthStatus === 'healthy';
  const soilHi = ok ? '#8a5a40' : '#947660';
  const soilTop = ok ? '#6b4430' : '#7a5d48';
  const soilDark = ok ? '#4a2c1d' : '#5c4333';
  px(ctx, cx - 4, gy - 2, 9, 1, soilTop);
  px(ctx, cx - 3, gy - 2, 4, 1, soilHi);
  px(ctx, cx - 6, gy - 1, 13, 2, soilTop);
  px(ctx, cx - 5, gy - 1, 5, 1, soilHi);
  px(ctx, cx - 7, gy + 1, 15, 1, soilDark);
  px(ctx, cx - 5, gy + 2, 11, 1, soilDark);
  px(ctx, cx - 3, gy + 3, 7, 1, isNight ? '#2e1c12' : '#3d2418');
  [[-4, -1], [2, 0], [-1, -2], [5, -1]].forEach(([dx, dy]) => px(ctx, cx + dx, gy + dy, 1, 1, soilDark));
}

// Picket fence on the right of the plant
function drawWoodenPost(ctx, cx, gy, w = 80) {
  const isWide = w >= 80;
  const n = isWide ? 4 : 3;
  const x0 = cx + 9;
  const top = gy - 5;
  const len = n * 3 + 1;
  // rails
  px(ctx, x0, top + 2, len, 1, '#8a5a34');
  px(ctx, x0, top + 4, len, 1, '#8a5a34');
  px(ctx, x0, top + 3, len, 1, '#5a3a22');
  px(ctx, x0, top + 5, len, 1, '#5a3a22');
  // pickets with pointed tops
  for (let i = 0; i <= n; i++) {
    const x = x0 + i * 3;
    px(ctx, x, top + 1, 2, 6, '#c08650');
    px(ctx, x, top + 1, 1, 6, '#d9a066');
    px(ctx, x + 1, top + 1, 1, 6, '#a06a3e');
    px(ctx, x, top, 1, 1, '#d9a066');
    px(ctx, x + 1, top + 1, 1, 1, '#a06a3e');
  }
  // shadow on grass
  px(ctx, x0, top + 7, len + 1, 1, 'rgba(40,28,10,0.35)');
}

function drawBench(ctx, bx, by, night) {
  const hi = '#c08650', mid = '#a06a3e', dk = '#7a4c2a', leg = '#5a3a22';
  // ground shadow
  px(ctx, bx, by + 7, 14, 1, 'rgba(30,20,8,0.35)');
  // back rest: two planks + side posts
  px(ctx, bx + 1, by, 12, 1, hi);
  px(ctx, bx + 1, by + 1, 12, 1, dk);
  px(ctx, bx + 1, by + 2, 12, 1, mid);
  px(ctx, bx + 1, by + 3, 12, 1, dk);
  px(ctx, bx + 1, by, 1, 5, leg);
  px(ctx, bx + 12, by, 1, 5, leg);
  // seat
  px(ctx, bx, by + 4, 14, 1, hi);
  px(ctx, bx, by + 5, 14, 1, mid);
  // arm rests
  px(ctx, bx - 1, by + 3, 2, 1, hi);
  px(ctx, bx + 13, by + 3, 2, 1, hi);
  // legs
  px(ctx, bx + 1, by + 6, 2, 2, leg);
  px(ctx, bx + 11, by + 6, 2, 2, leg);
  px(ctx, bx + 1, by + 6, 1, 1, dk);
  // plank gaps
  px(ctx, bx + 7, by, 1, 1, dk);
}

function drawLantern(ctx, lx, ly, night, flip, frame, reducedMotion) {
  const d = flip ? -1 : 1;
  const metal = '#3b2a1d', metalHi = '#6a5038';
  // base
  px(ctx, lx - 1, ly + 12, 3, 1, metal);
  px(ctx, lx, ly + 11, 1, 1, metal);
  // pole with highlight
  px(ctx, lx, ly + 2, 1, 10, metal);
  px(ctx, lx - 1 + (flip ? 2 : 0), ly + 3, 1, 8, metalHi);
  // curled arm
  px(ctx, Math.min(lx, lx + d * 3), ly + 1, 4, 1, metal);
  px(ctx, lx + d * 3, ly + 2, 1, 1, metal);
  // hanging lamp
  const hx = lx + d * 3 - 1;
  const hy = ly + 3;
  const flick = !reducedMotion && night && frame % 24 < 3;
  if (night) {
    // soft dithered glow
    for (let y = -4; y <= 5; y++) {
      for (let x = -4; x <= 4; x++) {
        const dist = Math.hypot(x, y - 0.5);
        if (dist > 2.5 && dist < 5 && (x + y + 40) % 2 === 0) px(ctx, hx + 1 + x, hy + 2 + y, 1, 1, 'rgba(242,201,76,0.22)');
      }
    }
  }
  px(ctx, hx, hy, 3, 1, metal); // cap
  px(ctx, hx + 1, hy - 1, 1, 1, metal);
  px(ctx, hx, hy + 1, 3, 3, night ? (flick ? '#f7dc8a' : '#f2c94c') : '#e8e2d4');
  if (night) px(ctx, hx + 1, hy + 2, 1, 1, '#fff4c2');
  else px(ctx, hx, hy + 1, 1, 1, '#ffffff');
  px(ctx, hx, hy + 1, 1, 3, night ? '#e0b43c' : '#cfd5d6');
  px(ctx, hx + 2, hy + 1, 1, 3, night ? '#e0b43c' : '#b9c0c0');
  px(ctx, hx, hy + 4, 3, 1, metal); // bottom
}

function drawPond(ctx, pcx, pcy, frame, reducedMotion, night) {
  const rx = 6, ry = 3;
  const water = night ? '#3b5a78' : '#8fb4c8';
  const waterDeep = night ? '#2c4660' : '#6f9ab2';
  const glint = night ? '#9bb8d0' : '#e2eef3';
  for (let y = -ry - 1; y <= ry + 1; y++) {
    for (let x = -rx - 1; x <= rx + 1; x++) {
      const e = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      if (e <= 1.0) {
        px(ctx, pcx + x, pcy + y, 1, 1, y > 0 ? waterDeep : water);
      } else if (e <= 1.45) {
        // stone rim
        const r = gh(x, y, 9);
        px(ctx, pcx + x, pcy + y, 1, 1, r < 0.4 ? '#a8a69c' : r < 0.75 ? '#8c8a82' : '#c4c1b6');
      }
    }
  }
  // moving glints
  const t = reducedMotion ? 0 : Math.floor(frame / 8) % 3;
  px(ctx, pcx - 3 + t, pcy - 1, 2, 1, glint);
  px(ctx, pcx + 2 - t, pcy, 1, 1, glint);
  // lily pad with tiny flower
  px(ctx, pcx + 2, pcy + 1, 3, 1, '#6f8f4a');
  px(ctx, pcx + 3, pcy, 1, 1, '#e08aa0');
}

function drawDecorations(ctx, unlockedIds, tod, frame, reducedMotion, cx, gy, w = 80) {
  const has = (id) => unlockedIds.includes(id);
  const isWide = w >= 80;
  const night = tod === 'night' || tod === 'dusk';

  if (has('lantern')) {
    const lx = isWide ? cx - 12 : 3;
    drawLantern(ctx, lx, gy - 15, night, false, frame, reducedMotion);
  }

  if (has('bench')) {
    const bx = isWide ? cx - 27 : 2;
    drawBench(ctx, bx, gy - 7, night);
  }

  if (has('pond')) {
    const pcx = isWide ? cx + 25 : Math.min(w - 8, cx + 11);
    drawPond(ctx, pcx, gy + 6, frame, reducedMotion, night);
  }

  if (has('butterfly')) {
    const ox = reducedMotion ? 0 : Math.round(Math.sin(frame * 0.14) * 3);
    const oy = reducedMotion ? 0 : Math.round(Math.cos(frame * 0.18) * 2);
    const fx = cx + 15 + ox;
    const fy = gy - 17 + oy;
    const open = reducedMotion || frame % 12 < 7;
    const wing = '#e08aa0', wingHi = '#f4b6c6';
    px(ctx, fx, fy - 1, 1, 3, '#4f0816');
    if (open) {
      px(ctx, fx - 2, fy - 2, 2, 2, wing);
      px(ctx, fx + 1, fy - 2, 2, 2, wing);
      px(ctx, fx - 1, fy, 1, 1, wing);
      px(ctx, fx + 1, fy, 1, 1, wing);
      px(ctx, fx - 2, fy - 2, 1, 1, wingHi);
      px(ctx, fx + 2, fy - 2, 1, 1, wingHi);
    } else {
      px(ctx, fx - 1, fy - 1, 1, 2, wing);
      px(ctx, fx + 1, fy - 1, 1, 2, wing);
    }
    px(ctx, fx - 1, fy - 2, 1, 1, '#4f0816');
    px(ctx, fx + 1, fy - 2, 1, 1, '#4f0816');
  }

  if (has('bee')) {
    const bx = cx - 13 + (reducedMotion ? 0 : Math.round(Math.cos(frame * 0.15) * 3));
    const by = gy - 19 + (reducedMotion ? 0 : Math.round(Math.sin(frame * 0.3)));
    px(ctx, bx, by, 3, 2, '#f2c94c');
    px(ctx, bx + 1, by, 1, 2, '#4f0816');
    px(ctx, bx + 3, by, 1, 1, '#4f0816');
    const up = reducedMotion || frame % 4 < 2;
    px(ctx, bx, by - 1, 2, 1, up ? '#f7f1ea' : '#cfd5d6');
    px(ctx, bx + 1, by - (up ? 2 : 0), 1, 1, '#ffffff');
  }

  if (has('fireflies') && night) {
    [[-14, -8], [14, -10], [-6, -15], [20, -6], [-20, -3], [8, -18]].forEach(([dx, dy], idx) => {
      const lit = reducedMotion || (frame + idx * 5) % 24 < 15;
      const drift = reducedMotion ? 0 : Math.round(Math.sin((frame + idx * 9) * 0.07) * 1.5);
      const x = cx + dx + drift;
      const y = gy + dy;
      if (lit) {
        px(ctx, x, y, 1, 1, '#f7dc8a');
        px(ctx, x - 1, y, 1, 1, 'rgba(242,201,76,0.35)');
        px(ctx, x + 1, y, 1, 1, 'rgba(242,201,76,0.35)');
        px(ctx, x, y - 1, 1, 1, 'rgba(242,201,76,0.35)');
        px(ctx, x, y + 1, 1, 1, 'rgba(242,201,76,0.35)');
      }
    });
  }
}

// ---------------------------------------------------------------------------
// Plant sprites
// Everything below is deterministic (no Math.random), so frames never flicker.
// Shapes are built from filled ellipses that get lit from the top-left
// (highlight on the top edge, shade on the bottom edge, speckles inside),
// which is what makes the canopies and leaves read as rounded, not blocky.
// ---------------------------------------------------------------------------

const ck = (x, y) => (x + 512) * 1024 + (y + 512);

function hash2(x, y, s = 0) {
  let h = Math.imul(x + 101, 374761393) ^ Math.imul(y + 211, 668265263) ^ Math.imul(s + 7, 1103515245);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function addEllipse(set, cx, cy, rx, ry) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
    for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x - cx) / rx;
      const dy = (y - cy) / ry;
      if (dx * dx + dy * dy <= 1) set.add(ck(x, y));
    }
  }
}

function paintCells(ctx, cells, pal, seed = 0) {
  cells.forEach((k) => {
    const x = Math.floor(k / 1024) - 512;
    const y = (k % 1024) - 512;
    let col = pal.base;
    if (!cells.has(ck(x, y - 1))) col = pal.hi;
    else if (!cells.has(ck(x, y + 1))) col = pal.sh;
    else {
      const r = hash2(x, y, seed);
      if (!cells.has(ck(x - 1, y))) col = pal.lite;
      else if (!cells.has(ck(x + 1, y))) col = pal.dark;
      else if (r < 0.1) col = pal.lite;
      else if (r < 0.18) col = pal.dark;
      else if (pal.spark && r < 0.22) col = pal.spark;
    }
    px(ctx, x, y, 1, 1, col);
  });
}

function drawMap(ctx, rows, x0, y0, cols) {
  rows.forEach((r, j) => {
    for (let i = 0; i < r.length; i++) {
      const c = cols[r[i]];
      if (c) px(ctx, x0 + i, y0 + j, 1, 1, c);
    }
  });
}

// A leaf blade that grows up and curls outward (used by tulips)
function drawBlade(ctx, x0, y0, dir, len, pal, curve = 0.04) {
  for (let t = 0; t < len; t++) {
    const x = x0 + dir * Math.round(t * 0.4 + t * t * curve);
    const y = y0 - t;
    const wdt = t < len * 0.2 ? 1 : t < len * 0.85 ? 2 : 1;
    for (let i = 0; i < wdt; i++) px(ctx, x - dir * i, y, 1, 1, i === 0 ? pal.hi : pal.base);
  }
}

// A rounded box: lit on the left/top, shaded on the right/bottom, rounded top corners
function drawBox(ctx, x, y, w, h, pal) {
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      if (j === 0 && (i === 0 || i === w - 1) && w > 2) continue;
      let c = pal.base;
      if (i === 0) c = pal.hi;
      else if (i === w - 1) c = pal.sh;
      else if (i === 1 && w > 3) c = pal.lite;
      if (j === 0) c = pal.hi;
      px(ctx, x + i, y + j, 1, 1, c);
    }
  }
}

const GREEN = { base: '#6f8f4a', hi: '#93b86a', sh: '#55783f', lite: '#82a45a', dark: '#5f8545' };
const GREEN_WILT = { base: '#8a8a4a', hi: '#a3a35e', sh: '#6d6a38', lite: '#95955a', dark: '#7d7a42' };
const CHERRY = { base: '#deb3b3', hi: '#f1cfd2', sh: '#c48a94', lite: '#e9c4c7', dark: '#cf98a3', spark: '#f4d7d7' };
const CHERRY_WILT = { base: '#c9a5a5', hi: '#dcbfbf', sh: '#a98086', lite: '#d2b0b0', dark: '#b58f94', spark: '#dcbfbf' };
const CACTUS = { base: '#6f9a52', hi: '#93b86a', sh: '#55783f', lite: '#82ab5e', dark: '#5c8545' };
const CACTUS_WILT = { base: '#8a9a5a', hi: '#a3b070', sh: '#6d7a42', lite: '#95a565', dark: '#7a8650' };
const BONSAI = { base: '#5f8545', hi: '#86ad62', sh: '#46683a', lite: '#74985a', dark: '#52783f' };

// ---------------------------- Cherry blossom -------------------------------
function drawCherry(ctx, stageIndex, variant, droop, sway, frame, reducedMotion, cx, gy) {
  const wilted = droop === 2;
  const green = wilted ? GREEN_WILT : GREEN;
  const full = stageIndex >= 5;
  const trunkH = stageIndex === 2 ? 8 : stageIndex === 3 ? 12 : full ? 17 : 15;

  // Trunk: flared roots, two-pixel body, light on the left, bark specks
  for (let t = 0; t <= trunkH; t++) {
    const y = gy - t;
    const x0 = t === 0 ? cx - 2 : cx - 1;
    const x1 = t === 0 ? cx + 1 : t < 3 ? cx + 1 : cx;
    for (let x = x0; x <= x1; x++) {
      let c = x === x0 ? '#7a3a3a' : x === x1 ? '#5a2a2a' : '#6a3030';
      if (hash2(x, y, 3) < 0.12) c = '#4a1f1f';
      px(ctx, x, y, 1, 1, c);
    }
  }

  if (stageIndex === 2) {
    const leaves = new Set();
    addEllipse(leaves, cx, gy - 10, 4, 3);
    paintCells(ctx, leaves, green, 12);
    return;
  }

  if (stageIndex === 3) {
    const leaves = new Set();
    addEllipse(leaves, cx, gy - 14, 6, 4);
    paintCells(ctx, leaves, green, 13);
    [[-3, -17, 3, 2], [3, -18, 3, 2], [0, -20, 2, 1.5]].forEach(([dx, dy, rx, ry]) => {
      const bud = new Set();
      addEllipse(bud, cx + dx, gy + dy + droop, rx, ry);
      paintCells(ctx, bud, wilted ? CHERRY_WILT : CHERRY, 14);
    });
    return;
  }

  // Branches that peek out under the canopy (Y-shaped trunk like the sample art)
  for (let i = 0; i < 5; i++) {
    px(ctx, cx - 1 - i, gy - 10 - i, 1, 1, '#6a3030');
    px(ctx, cx + 1 + i, gy - 11 - i, 1, 1, '#5a2a2a');
  }

  // Canopy: seven overlapping lobes for a soft, scalloped silhouette
  const k = full ? 1 : 0.82;
  const cy = gy - (full ? 20 : 17) + droop;
  const ccx = cx + sway;
  const blobs = [
    [0, 0, 11, 6], [-8, 2, 6, 4], [8, 2, 6, 4], [-3, -4, 8, 4], [5, -3, 7, 4], [-5, 5, 5, 2], [4, 5, 6, 2],
  ];
  if (full) blobs.push([-12, 1, 3, 3], [12, 0, 3, 3]);
  const cells = new Set();
  blobs.forEach(([dx, dy, rx, ry]) => {
    addEllipse(cells, ccx + Math.round(dx * k), cy + Math.round(dy * k), Math.max(2, rx * k), Math.max(1.5, ry * k));
  });
  const pal = wilted ? CHERRY_WILT : { ...CHERRY, spark: variant >= 1 ? '#f2c94c' : CHERRY.spark };
  paintCells(ctx, cells, pal, 11);

  // A few petals drifting down from the canopy
  for (let i = 0; i < 5; i++) {
    const t = reducedMotion ? 0.15 + i * 0.17 : (frame * 0.03 + i * 0.2) % 1;
    const sx = reducedMotion ? 0 : Math.sin(frame * 0.12 + i * 2) * 2;
    px(ctx, Math.round(cx - 12 + i * 6 + sx), Math.round(cy + 5 + t * (gy - cy - 6)), 1, 1, i % 2 ? '#deb3b3' : '#f1cfd2');
  }
}

// ------------------------------ Sunflower ----------------------------------
function drawSunflower(ctx, stageIndex, variant, droop, sway, frame, reducedMotion, cx, gy) {
  const g = droop === 2 ? GREEN_WILT : GREEN;
  const stemH = stageIndex === 2 ? 9 : stageIndex === 3 ? 13 : stageIndex === 4 ? 17 : 20;
  const lean = droop === 2 ? -3 : droop === 1 ? -1 : 0;
  const offAt = (t) => Math.round(lean * (t / stemH) * (t / stemH));

  for (let t = 1; t <= stemH; t++) {
    const x = cx + offAt(t);
    const y = gy - t;
    if (stageIndex >= 3) {
      px(ctx, x - 1, y, 1, 1, g.hi);
      px(ctx, x, y, 1, 1, hash2(x, y, 5) < 0.2 ? g.sh : g.base);
    } else {
      px(ctx, x, y, 1, 1, g.base);
    }
  }

  const leaf = (lx, ly, rx, ry, seed) => {
    const s = new Set();
    addEllipse(s, lx, ly, rx, ry);
    paintCells(ctx, s, g, seed);
  };
  if (stageIndex === 2) {
    leaf(cx - 3, gy - 5, 2.5, 1.2, 21);
    leaf(cx + 3, gy - 7, 2.5, 1.2, 22);
    px(ctx, cx - 1, gy - stemH - 1, 3, 2, g.hi);
    px(ctx, cx, gy - stemH - 2, 1, 1, '#f2c94c');
    return;
  }
  leaf(cx - 4, gy - 6, 3.2, 1.6, 21);
  leaf(cx - 7, gy - 8, 2.6, 1.4, 22);
  leaf(cx + 4, gy - 10, 3.2, 1.6, 23);
  leaf(cx + 7, gy - 12, 2.6, 1.4, 24);

  const hx = cx + offAt(stemH) + (droop ? 0 : sway);
  const hy = gy - stemH - 3 + droop * 2;

  if (stageIndex === 3) {
    const bud = new Set();
    addEllipse(bud, hx, hy + 1, 3, 3);
    paintCells(ctx, bud, g, 25);
    px(ctx, hx - 1, hy - 3, 3, 1, '#f2c94c');
    px(ctx, hx, hy - 4, 1, 1, '#f7dc8a');
    return;
  }

  const R = stageIndex >= 5 ? 8 : 7;
  const yellow = droop === 2 ? '#d9c07a' : '#f2c94c';
  const light = droop === 2 ? '#e3d19a' : '#f7dc8a';
  const gold = '#e0b43c';

  // Green sepals peeking out below the head, joining it to the stem
  const sep = new Set();
  addEllipse(sep, hx, hy + R, 3.5, 2);
  paintCells(ctx, sep, g, 26);

  // Petals: 12 rays, alternating long and short, with a darker line between rays
  for (let y = hy - R - 1; y <= hy + R + 1; y++) {
    for (let x = hx - R - 1; x <= hx + R + 1; x++) {
      const dx = x - hx;
      const dy = y - hy;
      const d = Math.hypot(dx, dy);
      const ang = ((Math.atan2(dy, dx) + Math.PI) / (2 * Math.PI)) * 12;
      const idx = Math.floor(ang) % 12;
      const frac = ang - Math.floor(ang);
      const tip = idx % 2 === 0 ? R : R - 1.4;
      if (d > tip + 0.4) continue;
      let c;
      if (d <= 3.6) c = (x + y) % 2 === 0 ? '#7a3a3a' : '#5a2a2a';
      else if (d <= 4.6) c = '#8a5a34';
      else {
        c = yellow;
        if (d > tip - 1.4) c = light;
        if ((frac < 0.1 || frac > 0.9) && d > 5.2) c = gold;
      }
      px(ctx, x, y, 1, 1, c);
    }
  }
  px(ctx, hx - 1, hy - 1, 1, 1, '#a06a3e');
  if (variant >= 1) {
    px(ctx, hx - R - 2, hy - R + 2, 1, 1, gold);
    px(ctx, hx + R + 2, hy - R + 4, 1, 1, light);
    px(ctx, hx + 1, hy - R - 2, 1, 1, gold);
  }
}

// -------------------------------- Tulip ------------------------------------
const TULIP_HEAD = ['a..h..s', 'aa.h.ss', 'aahhhss', 'aahhhss', '.ahhhs.', '.aahss.', '..asd..', '..ggg..'];
const TULIP_BUD = ['.aha.', 'ahhhs', 'ahhhs', '.ass.', '..g..'];

function drawTulip(ctx, stageIndex, variant, droop, sway, frame, reducedMotion, cx, gy) {
  const wilted = droop === 2;
  const g = wilted ? GREEN_WILT : GREEN;
  const stemH = stageIndex === 2 ? 8 : stageIndex === 3 ? 12 : stageIndex === 4 ? 15 : 17;
  const lean = droop === 2 ? -3 : droop === 1 ? -1 : 0;
  const offAt = (t) => Math.round(lean * (t / stemH) * (t / stemH));
  const cols = wilted
    ? { a: '#c28a98', h: '#d9a8b3', s: '#a56d7c', d: '#8f5866', g: g.base }
    : { a: '#e08aa0', h: '#f4a8b8', s: '#c0607a', d: '#a34a63', g: g.base };

  for (let t = 1; t <= stemH; t++) {
    const x = cx + offAt(t);
    const y = gy - t;
    if (stageIndex >= 3) {
      px(ctx, x - 1, y, 1, 1, g.hi);
      px(ctx, x, y, 1, 1, g.base);
    } else {
      px(ctx, x, y, 1, 1, g.base);
    }
  }

  if (stageIndex === 2) {
    drawBlade(ctx, cx - 1, gy - 1, -1, 5, g);
    drawBlade(ctx, cx + 1, gy - 1, 1, 5, g);
    px(ctx, cx, gy - stemH - 1, 1, 2, cols.a);
    return;
  }

  // Long curling leaves
  const l1 = stageIndex === 3 ? 8 : 11;
  const l2 = stageIndex === 3 ? 6 : 9;
  drawBlade(ctx, cx - 2, gy - 1, -1, l1, g);
  drawBlade(ctx, cx + 1, gy - 1, 1, l2, g);

  const hx = cx + offAt(stemH) + (droop ? 0 : sway);
  if (stageIndex === 3) {
    drawMap(ctx, TULIP_BUD, hx - 2, gy - stemH - 4 + droop * 2, cols);
    return;
  }
  drawMap(ctx, TULIP_HEAD, hx - 3, gy - stemH - 6 + droop * 2, cols);

  if (stageIndex >= 5) {
    // A second, smaller bloom on its own short stem
    const sx = cx + 6;
    for (let t = 1; t <= 10; t++) px(ctx, sx, gy - t, 1, 1, t % 3 === 0 ? g.sh : g.base);
    drawMap(ctx, TULIP_BUD, sx - 2, gy - 15 + droop, cols);
    drawBlade(ctx, sx + 1, gy - 1, 1, 6, g);
  }
  if (variant >= 1) {
    px(ctx, hx - 5, gy - stemH - 5, 1, 1, '#f2c94c');
    px(ctx, hx + 5, gy - stemH - 3, 1, 1, '#f7dc8a');
  }
}

// -------------------------------- Cactus -----------------------------------
function drawCactus(ctx, stageIndex, variant, droop, sway, frame, reducedMotion, cx, gy) {
  const wilted = droop === 2;
  const pal = wilted ? CACTUS_WILT : CACTUS;
  const h = stageIndex === 2 ? 7 : stageIndex === 3 ? 11 : stageIndex === 4 ? 15 : 18;
  const top = gy - h + droop;

  // Arms first, so the body overlaps their joints
  if (stageIndex >= 3) {
    const ya = top + Math.floor(h * 0.5);
    drawBox(ctx, cx - 6, ya, 4, 3, pal);
    drawBox(ctx, cx - 6, ya - 4, 3, 7, pal);
    if (stageIndex >= 5) {
      px(ctx, cx - 6, ya - 6, 3, 1, '#e08aa0');
      px(ctx, cx - 5, ya - 7, 1, 1, '#f2c94c');
    }
  }
  if (stageIndex >= 4) {
    const yb = top + Math.floor(h * 0.35);
    drawBox(ctx, cx + 3, yb + 1, 4, 3, pal);
    drawBox(ctx, cx + 4, yb - 4, 3, 8, pal);
    if (stageIndex >= 5) {
      px(ctx, cx + 4, yb - 6, 3, 1, '#e08aa0');
      px(ctx, cx + 5, yb - 7, 1, 1, '#f2c94c');
    }
  }

  // Main column with a dark centre rib and little light spines
  drawBox(ctx, cx - 2, top, 5, gy - top + 1, pal);
  for (let y = top + 1; y < gy; y++) px(ctx, cx, y, 1, 1, pal.dark);
  for (let y = top + 2; y < gy - 1; y += 2) {
    if (hash2(cx, y, 31) < 0.7) px(ctx, cx - 3, y, 1, 1, '#f1e6c8');
    if (hash2(cx, y, 32) < 0.7) px(ctx, cx + 3, y + 1, 1, 1, '#f1e6c8');
  }

  // Blossom on top
  if (stageIndex >= 4) {
    px(ctx, cx - 1, top - 2, 3, 2, wilted ? '#c28a98' : '#e08aa0');
    px(ctx, cx, top - 3, 1, 1, '#f1a0b4');
    px(ctx, cx, top - 1, 1, 1, '#f2c94c');
  }
  if (variant >= 1) {
    px(ctx, cx - 4, top - 4, 1, 1, '#f2c94c');
    px(ctx, cx + 4, top - 2, 1, 1, '#f7dc8a');
  }
}

// -------------------------------- Bonsai -----------------------------------
function drawBonsai(ctx, stageIndex, variant, droop, sway, frame, reducedMotion, cx, gy) {
  const wilted = droop === 2;
  const pal = wilted ? GREEN_WILT : BONSAI;

  // Terracotta pot with a rim, shaded side and little feet
  px(ctx, cx - 7, gy - 4, 15, 1, '#c0644c');
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 13; i++) {
      let c = '#a4503a';
      if (i === 0) c = '#b9604a';
      else if (i === 12) c = '#7d3a2a';
      if (j === 2) c = '#7d3a2a';
      px(ctx, cx - 6 + i, gy - 3 + j, 1, 1, c);
    }
  }
  px(ctx, cx - 5, gy, 3, 1, '#7d3a2a');
  px(ctx, cx + 3, gy, 3, 1, '#7d3a2a');
  px(ctx, cx - 5, gy - 5, 11, 1, '#4a2c1d');
  px(ctx, cx - 3, gy - 5, 1, 1, '#8a8a4a');
  px(ctx, cx + 2, gy - 5, 2, 1, '#8a8a4a');

  // Twisting trunk
  const dxs = [0, 0, 0, -1, -1, -1, 0, 0, 1, 1, 1, 1];
  const trunkH = stageIndex === 2 ? 4 : stageIndex === 3 ? 8 : 11;
  for (let t = 0; t <= trunkH; t++) {
    const x = cx + dxs[t];
    const y = gy - 6 - t;
    const x0 = t < 2 ? x - 1 : x;
    for (let xx = x0; xx <= x + 1; xx++) {
      px(ctx, xx, y, 1, 1, xx === x0 ? '#7a3a3a' : '#5a2a2a');
    }
  }

  const pad = (px0, py0, rx, ry, seed) => {
    const s = new Set();
    addEllipse(s, px0, py0 + droop, rx, ry);
    addEllipse(s, px0 - 2, py0 - 1 + droop, Math.max(2, rx - 2), ry);
    paintCells(ctx, s, { ...pal, spark: stageIndex >= 5 ? (variant >= 1 ? '#f2c94c' : '#deb3b3') : null }, seed);
  };

  if (stageIndex === 2) {
    pad(cx, gy - 12, 3, 2, 41);
    return;
  }

  // Side branches
  for (let i = 0; i < 6; i++) px(ctx, cx - 2 - i, gy - 11 - Math.floor(i * 0.6), 1, 1, '#5a2a2a');
  if (stageIndex >= 4) for (let i = 0; i < 7; i++) px(ctx, cx + 2 + i, gy - 14 - Math.floor(i * 0.5), 1, 1, '#5a2a2a');

  if (stageIndex === 3) {
    pad(cx - 6, gy - 14, 4, 2, 42);
    pad(cx + 1, gy - 16, 5, 2.5, 43);
    return;
  }

  pad(cx - 7, gy - 14, 5, 2.5, 42);
  pad(cx + 8, gy - 17, 5, 2.5, 43);
  pad(cx + 1, gy - 20 + (stageIndex >= 5 ? -1 : 0), stageIndex >= 5 ? 7 : 6, stageIndex >= 5 ? 3.5 : 3, 44);
  if (stageIndex >= 5) pad(cx - 4, gy - 17, 4, 2, 45);
}

function drawPlant(ctx, plantType, stageInfo, healthStatus, frame, reducedMotion, cx, gy) {
  const { stageIndex, variant } = stageInfo;
  const droop = healthStatus === 'wilted' ? 2 : healthStatus === 'thirsty' ? 1 : 0;
  const sway = !reducedMotion && droop === 0 && Math.floor(frame / 18) % 2 === 1 ? 1 : 0;
  const leafCol = droop === 2 ? '#6d6a38' : '#7d8456';
  const leafHi = droop === 2 ? '#8a8a4a' : '#9aa684';

  // Stage 0: Seed
  if (stageIndex === 0) {
    px(ctx, cx - 1, gy - 2, 3, 2, '#a06a3e');
    px(ctx, cx, gy - 3, 1, 1, PLANTS[plantType]?.accent || '#deb3b3');
    return;
  }

  // Stage 1: Sprout
  if (stageIndex === 1) {
    px(ctx, cx, gy - 4 + droop, 1, 4 - droop, leafCol);
    px(ctx, cx - 2, gy - 4 + droop, 2, 1, leafHi);
    px(ctx, cx + 1, gy - 4 + droop, 2, 1, leafHi);
    return;
  }

  const args = [ctx, stageIndex, variant, droop, sway, frame, reducedMotion, cx, gy];
  if (plantType === 'cactus') return drawCactus(...args);
  if (plantType === 'bonsai') return drawBonsai(...args);
  if (plantType === 'cherry_blossom') return drawCherry(...args);
  if (plantType === 'sunflower') return drawSunflower(...args);
  return drawTulip(...args);
}

function drawWateringEffect(ctx, elapsedMs, cx, gy) {
  const progress = Math.min(1, elapsedMs / 1800);
  const canX = cx + 4;
  const canY = gy - 22 + Math.round(Math.sin(progress * Math.PI));
  px(ctx, canX, canY, 5, 3, '#bac9cf');
  px(ctx, canX - 2, canY + 1, 2, 1, '#a9bcc4');
  for (let i = 0; i < 6; i++) {
    const p = (progress * 3 + i * 0.16) % 1;
    const dx = cx - 1 + (i % 3);
    const dy = gy - 18 + Math.round(p * 17);
    px(ctx, dx, dy, 1, 1, i % 2 === 0 ? '#bac9cf' : '#f7f1ea');
  }
}

function drawDoubleBloomEffect(ctx, elapsedMs, w, h) {
  const progress = Math.min(1, elapsedMs / 3200);
  for (let i = 0; i < 20; i++) {
    const sx = (i * 17 + Math.floor(progress * 18)) % w;
    const sy = (Math.floor(h * 0.68) - Math.floor(progress * 24) + (i * 7)) % Math.floor(h * 0.72);
    px(ctx, sx, sy, 1, 1, i % 2 === 0 ? '#f2c94c' : '#f7dc8a');
  }
}

function drawThinkingEffect(ctx, elapsedMs, cx, gy) {
  const progress = Math.min(1, elapsedMs / 2600);
  const y = gy - 12 - Math.round(progress * 14);
  px(ctx, cx - 2, y, 2, 1, '#e08aa0');
  px(ctx, cx + 1, y, 2, 1, '#e08aa0');
  px(ctx, cx - 1, y + 1, 3, 1, '#4f0816');
  px(ctx, cx, y + 2, 1, 1, '#4f0816');
  px(ctx, cx + 3, y - 1, 1, 1, '#f2c94c');
}

export default function GardenCanvas({
  plantType,
  totalPoints,
  lastWateredAt,
  sharedStreak,
  bestStreak,
  weather = 'clear',
  activeEffect,
  canvasRefExternal,
}) {
  const localRef = useRef(null);
  const canvasRef = canvasRefExternal || localRef;

  const stageInfo = getGrowthStage(totalPoints);
  const health = getPlantHealth(lastWateredAt);
  const unlocked = getUnlockedDecorations(bestStreak, sharedStreak).map((d) => d.id);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let grid = { w: 128, h: 80 };
    let frame = 0;

    const drawFrame = () => {
      const { w, h } = grid;
      const plant = PLANTS[plantType] || PLANTS.cherry_blossom;
      const tod = getTimeOfDay();
      const isDesktop = w >= 80;
      const cx = isDesktop ? Math.round(w * 0.4) : Math.round(w * 0.49);
      const gy = isDesktop ? Math.round(h * 0.71) : Math.round(h * 0.69);

      ctx.clearRect(0, 0, w, h);
      drawSky(ctx, w, h, tod, plant, weather, frame, reducedMotion);
      drawGround(ctx, w, h, tod, plant, health.status, cx, gy);
      drawWoodenPost(ctx, cx, gy, w);
      drawDecorations(ctx, unlocked, tod, frame, reducedMotion, cx, gy, w);
      drawPlant(ctx, plantType, stageInfo, health.status, frame, reducedMotion, cx, gy);
      drawWeatherParticles(ctx, w, h, weather, frame, reducedMotion, gy);

      if (activeEffect) {
        const elapsed = Date.now() - activeEffect.startedAt;
        if (activeEffect.type === 'water' && elapsed < 1900) {
          drawWateringEffect(ctx, elapsed, cx, gy);
        } else if (activeEffect.type === 'double' && elapsed < 3300) {
          drawWateringEffect(ctx, Math.min(elapsed, 1800), cx, gy);
          drawDoubleBloomEffect(ctx, elapsed, w, h);
        } else if (activeEffect.type === 'ping' && elapsed < 2700) {
          drawThinkingEffect(ctx, elapsed, cx, gy);
        }
      }
    };

    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      // Exact 10px chunky pixel grid matching the sample HTML SVG (39x58 mobile, 128x80 desktop)
      const cols = Math.max(36, Math.round(rect.width / 10));
      const rows = Math.max(48, Math.round(rect.height / 10));
      if (canvas.width !== cols || canvas.height !== rows) {
        canvas.width = cols;
        canvas.height = rows;
      }
      grid = { w: cols, h: rows };
      drawFrame();
    };

    syncSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    if (ro) ro.observe(canvas);
    window.addEventListener('resize', syncSize);

    let rafId = null;
    let lastTick = 0;

    const render = (now) => {
      if (now - lastTick >= 100) {
        lastTick = now;
        frame += 1;
        drawFrame();
      }

      if (!reducedMotion || activeEffect) {
        rafId = requestAnimationFrame(render);
      }
    };

    if (!reducedMotion || activeEffect) {
      rafId = requestAnimationFrame(render);
    }
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', syncSize);
    };
  }, [
    canvasRef,
    plantType,
    totalPoints,
    health.status,
    unlocked.join(','),
    weather,
    activeEffect,
  ]);

  return (
    <canvas
      ref={canvasRef}
      className="scene-canvas"
      aria-label="Your shared pixel-art garden scene"
    />
  );
}
