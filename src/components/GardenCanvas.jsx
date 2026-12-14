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
      px(ctx, mx - 2, my - 2, 5, 5, '#ebe1d8');
      px(ctx, mx, my - 2, 4, 4, pal[0]);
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
      const sx = isWide ? 12 : 24;
      const sy = isWide ? 8 : 13;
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

function drawGround(ctx, w, h, tod, plant, healthStatus, cx, gy) {
  const isNight = tod === 'night';
  const hillTop = gy - 6;

  // Grass top ridge matching #9aa684 & #7d8456
  px(ctx, 0, hillTop, w, 4, isNight ? '#4f5944' : '#9aa684');
  px(ctx, 0, hillTop + 3, w, 4, isNight ? '#434d39' : '#7d8456');

  // Dithered transition band (#6d6a38 / #8a8a4a)
  drawDitherBand(
    ctx,
    w,
    hillTop + 7,
    2,
    isNight ? '#383d29' : '#6d6a38',
    isNight ? '#484d33' : '#8a8a4a'
  );

  // Main moss field (#5c5530 + #4f4a28 speckles) matching sample HTML
  const mossMain = isNight ? '#34321e' : '#5c5530';
  const mossSpeckle = isNight ? '#282616' : '#4f4a28';
  px(ctx, 0, hillTop + 9, w, h - (hillTop + 9), mossMain);

  for (let y = hillTop + 10; y < h; y += 3) {
    for (let x = (y * 5) % 9; x < w; x += 11) {
      px(ctx, x, y, 1, 1, mossSpeckle);
    }
  }

  // Scattered fallen pink petals on the grass like the sample HTML
  if (plant?.id === 'cherry_blossom') {
    [
      [cx - 16, gy + 3],
      [cx + 12, gy + 4],
      [cx - 8, gy + 7],
      [cx + 19, gy + 2],
    ].forEach(([px0, py0]) => {
      px(ctx, px0, py0, 1, 1, '#deb3b3');
    });
  }

  // Central soil mound (#6b4430 / #4a2c1d)
  const soilTop = healthStatus === 'healthy' ? '#6b4430' : '#7a5d48';
  const soilDark = healthStatus === 'healthy' ? '#4a2c1d' : '#5c4333';
  px(ctx, cx - 5, gy - 1, 11, 2, soilTop);
  px(ctx, cx - 7, gy, 15, 2, soilDark);
  px(ctx, cx - 4, gy + 2, 9, 1, soilDark);
}

function drawWoodenPost(ctx, cx, gy) {
  // Exact pixel wooden signpost on right of plant from sample HTML
  const sx = cx + 10;
  const sy = gy - 5;
  px(ctx, sx, sy, 1, 6, '#5a3a22');
  px(ctx, sx + 7, sy, 1, 6, '#5a3a22');
  px(ctx, sx + 1, sy + 1, 6, 1, '#a06a3e');
  px(ctx, sx + 1, sy + 3, 6, 1, '#8a5a34');
  px(ctx, sx - 1, sy + 3, 1, 1, '#8a5a34');
  px(ctx, sx + 8, sy + 1, 1, 1, '#a06a3e');
  px(ctx, sx + 8, sy + 3, 1, 1, '#8a5a34');
}

function drawDecorations(ctx, unlockedIds, tod, frame, reducedMotion, cx, gy) {
  const has = (id) => unlockedIds.includes(id);
  const isNight = tod === 'night' || tod === 'dusk';

  if (has('bench')) {
    const bx = cx - 22;
    const by = gy - 4;
    px(ctx, bx, by, 9, 1, '#8a5a34');
    px(ctx, bx, by + 2, 9, 1, '#a06a3e');
    px(ctx, bx + 1, by + 3, 1, 2, '#5a3a22');
    px(ctx, bx + 7, by + 3, 1, 2, '#5a3a22');
  }

  if (has('lantern')) {
    const lx = cx - 11;
    const ly = gy - 9;
    px(ctx, lx, ly, 1, 9, '#5a3a22');
    px(ctx, lx + 1, ly, 2, 1, '#5a3a22');
    px(ctx, lx + 2, ly + 1, 2, 3, isNight ? '#f2c94c' : '#ebe1d8');
  }

  if (has('pond')) {
    const px0 = cx + 20;
    const py0 = gy + 1;
    px(ctx, px0, py0, 10, 3, '#a9bcc4');
    px(ctx, px0 + 2, py0 + 1, 6, 1, '#d2dde1');
  }

  // Cute pink pixel butterfly matching sample HTML (#e08aa0 + #4f0816)
  if (has('butterfly')) {
    const ox = reducedMotion ? 0 : Math.round(Math.sin(frame * 0.14) * 2);
    const oy = reducedMotion ? 0 : Math.round(Math.cos(frame * 0.18) * 1);
    const fx = cx + 14 + ox;
    const fy = gy - 17 + oy;
    px(ctx, fx - 1, fy - 1, 1, 1, '#e08aa0');
    px(ctx, fx + 1, fy - 1, 1, 1, '#e08aa0');
    px(ctx, fx, fy, 1, 1, '#4f0816');
    px(ctx, fx - 1, fy + 1, 1, 1, '#e08aa0');
    px(ctx, fx + 1, fy + 1, 1, 1, '#e08aa0');
  }

  if (has('bee')) {
    const bx = cx - 12 + (reducedMotion ? 0 : Math.round(Math.cos(frame * 0.15) * 2));
    const by = gy - 18;
    px(ctx, bx, by, 2, 1, '#f2c94c');
    px(ctx, bx + 1, by, 1, 1, '#4f0816');
    px(ctx, bx, by - 1, 1, 1, '#f7f1ea');
  }

  if (has('fireflies') && isNight) {
    [
      [-14, -8],
      [14, -10],
      [-6, -15],
      [20, -6],
    ].forEach(([dx, dy], idx) => {
      const lit = reducedMotion || (frame + idx * 3) % 10 < 6;
      if (lit) px(ctx, cx + dx, gy + dy, 1, 1, '#f2c94c');
    });
  }
}

function drawPlant(ctx, plantType, stageInfo, healthStatus, frame, reducedMotion, cx, gy) {
  const { stageIndex, variant } = stageInfo;
  const droop = healthStatus === 'wilted' ? 2 : healthStatus === 'thirsty' ? 1 : 0;
  const sway = !reducedMotion && droop === 0 && Math.floor(frame / 18) % 2 === 1 ? 1 : 0;

  const trunkDark = '#5a2a2a';
  const trunkLight = '#7a3a3a';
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

  if (plantType === 'cactus') {
    const h = stageIndex === 2 ? 7 : stageIndex === 3 ? 11 : 15;
    px(ctx, cx - 1, gy - h + droop, 3, h - droop, leafCol);
    px(ctx, cx, gy - h + 1 + droop, 1, h - 2 - droop, leafHi);
    if (stageIndex >= 2) {
      px(ctx, cx - 4, gy - Math.floor(h * 0.6) + droop, 3, 2, leafCol);
      px(ctx, cx - 4, gy - Math.floor(h * 0.6) - 2 + droop, 2, 2, leafCol);
    }
    if (stageIndex >= 3) {
      px(ctx, cx + 2, gy - Math.floor(h * 0.7) + droop, 3, 2, leafCol);
      px(ctx, cx + 3, gy - Math.floor(h * 0.7) - 2 + droop, 2, 2, leafCol);
    }
    if (stageIndex >= 4) {
      px(ctx, cx - 1, gy - h - 2 + droop, 3, 2, '#e08aa0');
      px(ctx, cx, gy - h - 1 + droop, 1, 1, '#f2c94c');
    }
    if (variant >= 1) {
      px(ctx, cx - 4, gy - Math.floor(h * 0.6) - 3 + droop, 2, 1, '#f2c94c');
    }
    return;
  }

  if (plantType === 'bonsai') {
    px(ctx, cx - 5, gy - 2, 11, 2, '#4f4a28');
    px(ctx, cx - 1, gy - 8, 2, 6, trunkDark);
    px(ctx, cx - 3, gy - 12 + droop, 3, 5, trunkLight);
    px(ctx, cx - 7 + sway, gy - 13 + droop, 7, 3, leafCol);
    px(ctx, cx - 5 + sway, gy - 14 + droop, 5, 1, leafHi);
    if (stageIndex >= 3) {
      px(ctx, cx + 1 + sway, gy - 15 + droop, 7, 3, leafCol);
    }
    if (stageIndex >= 4) {
      px(ctx, cx - 4 + sway, gy - 19 + droop, 9, 4, leafHi);
    }
    if (stageIndex >= 5) {
      px(ctx, cx - 2 + sway, gy - 18 + droop, 1, 1, '#deb3b3');
      px(ctx, cx + 2 + sway, gy - 17 + droop, 1, 1, '#f2c94c');
    }
    return;
  }

  if (plantType === 'cherry_blossom') {
    const h = stageIndex === 2 ? 9 : stageIndex === 3 ? 13 : 16;
    // Trunk matching sample HTML (#5a2a2a & #7a3a3a)
    px(ctx, cx - 1, gy - h + 4, 1, h - 3, trunkDark);
    px(ctx, cx, gy - h + 4, 1, h - 3, trunkLight);

    if (stageIndex === 2) {
      px(ctx, cx - 4 + sway, gy - 10 + droop, 4, 3, leafCol);
      px(ctx, cx + 1 + sway, gy - 11 + droop, 4, 3, leafHi);
      return;
    }

    if (stageIndex === 3) {
      px(ctx, cx - 5 + sway, gy - 14 + droop, 4, 3, '#deb3b3');
      px(ctx, cx + 2 + sway, gy - 15 + droop, 4, 3, '#e9c4c7');
      return;
    }

    // Lush cherry blossom canopy matching sample HTML (#deb3b3, #f1cfd2, #e9c4c7, #cf98a3, #c48a94)
    const cy = gy - 19 + droop;
    px(ctx, cx - 12 + sway, cy - 3, 25, 8, '#deb3b3');
    px(ctx, cx - 10 + sway, cy - 6, 21, 12, '#deb3b3');
    px(ctx, cx - 6 + sway, cy - 8, 13, 3, '#f1cfd2');
    px(ctx, cx - 11 + sway, cy - 2, 3, 3, '#e9c4c7');
    px(ctx, cx + 8 + sway, cy - 3, 3, 3, '#e9c4c7');
    px(ctx, cx - 9 + sway, cy + 4, 18, 2, '#c48a94');
    px(ctx, cx - 4 + sway, cy + 1, 2, 1, '#cf98a3');
    px(ctx, cx + 3 + sway, cy - 1, 2, 1, '#cf98a3');

    if (stageIndex >= 5) {
      px(ctx, cx - 14 + sway, cy - 1, 4, 5, '#deb3b3');
      px(ctx, cx + 11 + sway, cy - 2, 4, 5, '#deb3b3');
    }
    if (variant >= 1) {
      px(ctx, cx - 2 + sway, cy - 5, 2, 2, '#f2c94c');
      px(ctx, cx + 4 + sway, cy - 3, 2, 2, '#f7dc8a');
    }
    return;
  }

  // Sunflower & Tulip
  const stemH = stageIndex === 2 ? 8 : stageIndex === 3 ? 12 : 16;
  px(ctx, cx, gy - stemH + droop, 1, stemH - droop, leafCol);
  px(ctx, cx - 3, gy - 5 + droop, 3, 2, leafHi);
  px(ctx, cx + 1, gy - 7 + droop, 3, 2, leafCol);

  if (stageIndex === 2) {
    px(ctx, cx - 1, gy - stemH - 1 + droop, 3, 2, leafHi);
    return;
  }

  const headY = gy - stemH - 2 + droop;
  if (stageIndex === 3) {
    px(ctx, cx - 1, headY, 3, 3, plantType === 'sunflower' ? '#f2c94c' : '#e08aa0');
    return;
  }

  if (plantType === 'sunflower') {
    px(ctx, cx - 3 + sway, headY - 2, 7, 7, '#f2c94c');
    px(ctx, cx - 2 + sway, headY - 3, 5, 9, '#f7dc8a');
    px(ctx, cx - 1 + sway, headY, 3, 3, '#5a2a2a');
  } else {
    px(ctx, cx - 2 + sway, headY - 2, 5, 5, '#e08aa0');
    px(ctx, cx - 2 + sway, headY - 4, 1, 2, '#deb3b3');
    px(ctx, cx + sway, headY - 4, 1, 2, '#f1cfd2');
    px(ctx, cx + 2 + sway, headY - 4, 1, 2, '#deb3b3');
  }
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
      drawWoodenPost(ctx, cx, gy);
      drawDecorations(ctx, unlocked, tod, frame, reducedMotion, cx, gy);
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
