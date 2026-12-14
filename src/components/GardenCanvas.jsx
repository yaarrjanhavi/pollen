import React, { useEffect, useRef } from 'react';
import { PLANTS, getGrowthStage, getPlantHealth } from '../data/plants';
import { getUnlockedDecorations } from '../data/decorations';
import { getTimeOfDay } from '../lib/time';

/**
 * Full-bleed, responsive smooth botanical night-garden renderer.
 * Adapts smoothly to mobile portrait and desktop widescreen viewports using ResizeObserver.
 */

function drawSky(ctx, w, h, tod, plant, timeSec, reducedMotion) {
  const palettes = {
    dawn: ['#1d1833', '#352645', '#6b4961', '#9c6e77'],
    day: ['#172434', '#243a4c', '#3b5868', '#567580'],
    dusk: ['#171329', '#312142', '#643d58', '#985c62'],
    night: ['#0c0b18', '#15142b', '#221f3d', '#2f294d'],
  };
  const stops = palettes[tod] || palettes.night;

  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.78);
  grad.addColorStop(0, stops[0]);
  grad.addColorStop(0.38, stops[1]);
  grad.addColorStop(0.74, stops[2]);
  grad.addColorStop(1, stops[3]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  if (plant?.sceneTint?.skyTint) {
    ctx.fillStyle = plant.sceneTint.skyTint;
    ctx.fillRect(0, 0, w, h * 0.75);
  }

  // Stars
  const starAlphaBase = tod === 'day' ? 0.16 : 0.78;
  const starCoords = [
    [0.1, 0.12, 1.8],
    [0.21, 0.2, 1.4],
    [0.32, 0.09, 2.0],
    [0.44, 0.17, 1.4],
    [0.56, 0.1, 1.7],
    [0.65, 0.22, 1.5],
    [0.88, 0.18, 1.9],
    [0.15, 0.3, 1.2],
    [0.48, 0.28, 1.5],
    [0.73, 0.12, 1.6],
    [0.92, 0.31, 1.3],
  ];
  starCoords.forEach(([rx, ry, r], idx) => {
    const pulse = reducedMotion ? 1 : 0.6 + 0.4 * Math.sin(timeSec * 1.8 + idx * 1.7);
    ctx.fillStyle =
      idx % 3 === 0
        ? `rgba(242, 201, 76, ${starAlphaBase * pulse})`
        : `rgba(244, 235, 228, ${starAlphaBase * pulse})`;
    ctx.beginPath();
    ctx.arc(rx * w, ry * h, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Moon or soft sun
  const isWide = w >= 900;
  const moonX = isWide ? w * 0.56 : w * 0.8;
  const moonY = isWide ? h * 0.17 : h * 0.16;

  if (tod === 'day') {
    const sunGrad = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 96);
    sunGrad.addColorStop(0, 'rgba(242, 201, 76, 0.55)');
    sunGrad.addColorStop(0.45, 'rgba(242, 201, 76, 0.16)');
    sunGrad.addColorStop(1, 'rgba(242, 201, 76, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 96, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f5dc93';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const moonGlow = ctx.createRadialGradient(moonX, moonY, 12, moonX, moonY, 94);
    moonGlow.addColorStop(0, 'rgba(244, 235, 228, 0.25)');
    moonGlow.addColorStop(0.5, 'rgba(222, 179, 179, 0.08)');
    moonGlow.addColorStop(1, 'rgba(244, 235, 228, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 94, 0, Math.PI * 2);
    ctx.fill();

    // Offscreen mask crescent moon so no dark circle shows over the halo
    ctx.save();
    ctx.fillStyle = '#f4ebe4';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.arc(moonX + 11, moonY - 7, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Re-fill sky behind punched out crescent cleanly? Even simpler: draw moon on scratch or draw sky-colored crescent only matching stops[1] without halo inside:
    ctx.save();
    ctx.fillStyle = '#f4ebe4';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 23, 0.35 * Math.PI, 1.85 * Math.PI, false);
    ctx.quadraticCurveTo(moonX + 2, moonY - 4, moonX + Math.cos(0.35 * Math.PI) * 23, moonY + Math.sin(0.35 * Math.PI) * 23);
    ctx.fill();
    ctx.restore();
  }

  // Soft drifting clouds
  const drift = reducedMotion ? 0 : (timeSec * 8) % (w + 220);
  drawSoftCloud(ctx, ((w * 0.2 + drift) % (w + 220)) - 110, h * 0.22, 1, 'rgba(244, 235, 228, 0.07)');
  drawSoftCloud(ctx, ((w * 0.65 + drift * 0.65) % (w + 220)) - 110, h * 0.29, 0.85, 'rgba(222, 179, 179, 0.07)');
}

function drawSoftCloud(ctx, x, y, scale, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x, y, 24 * scale, 0, Math.PI * 2);
  ctx.arc(x + 28 * scale, y - 9 * scale, 28 * scale, 0, Math.PI * 2);
  ctx.arc(x + 60 * scale, y, 22 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, w, h, tod, plant, healthStatus, centerX, groundY) {
  const isDay = tod === 'day';
  const horizonY = groundY - h * 0.1;

  // Far misty hill
  ctx.fillStyle = isDay ? '#223338' : '#1b1d2e';
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  ctx.quadraticCurveTo(w * 0.25, horizonY - 56, w * 0.55, horizonY - 12);
  ctx.quadraticCurveTo(w * 0.8, horizonY + 24, w, horizonY - 42);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Mid hill
  ctx.fillStyle = isDay ? '#273a32' : '#21262c';
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 10);
  ctx.quadraticCurveTo(w * 0.34, horizonY - 24, w * 0.68, horizonY + 4);
  ctx.quadraticCurveTo(w * 0.86, horizonY + 18, w, horizonY - 8);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Foreground garden meadow gradient
  const groundGrad = ctx.createLinearGradient(0, horizonY + 12, 0, h);
  groundGrad.addColorStop(0, isDay ? '#354836' : '#263029');
  groundGrad.addColorStop(1, isDay ? '#1b261d' : '#131815');
  ctx.fillStyle = groundGrad;
  ctx.beginPath();
  ctx.moveTo(0, horizonY + 22);
  ctx.quadraticCurveTo(w * 0.5, horizonY - 4, w, horizonY + 22);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  if (plant?.id === 'cactus') {
    ctx.fillStyle = 'rgba(184, 159, 124, 0.14)';
    ctx.fillRect(0, horizonY + 10, w, h - horizonY);
  }

  // Soft grass blades
  ctx.strokeStyle = isDay ? 'rgba(152, 163, 118, 0.42)' : 'rgba(152, 163, 118, 0.28)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  [
    [centerX - 180, groundY + 18],
    [centerX - 110, groundY + 52],
    [centerX + 125, groundY + 34],
    [centerX + 195, groundY + 62],
  ].forEach(([gx, gy]) => {
    if (gx < 16 || gx > w - 16 || gy > h - 10) return;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx - 4, gy - 10, gx - 8, gy - 14);
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + 5, gy - 11, gx + 7, gy - 15);
    ctx.stroke();
  });

  // Central soil mound with pebbles
  const soilGrad = ctx.createRadialGradient(centerX, groundY - 8, 12, centerX, groundY + 6, 110);
  if (healthStatus === 'healthy') {
    soilGrad.addColorStop(0, '#6a4834');
    soilGrad.addColorStop(1, '#362319');
  } else {
    soilGrad.addColorStop(0, '#786250');
    soilGrad.addColorStop(1, '#46372c');
  }
  ctx.fillStyle = soilGrad;
  ctx.beginPath();
  ctx.ellipse(centerX, groundY + 6, 86, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  [
    [centerX - 74, groundY + 16, 9, 5, '#6a6570'],
    [centerX - 56, groundY + 22, 7, 4, '#837c88'],
    [centerX + 62, groundY + 20, 10, 5, '#6a6570'],
    [centerX + 78, groundY + 13, 7, 4, '#79727f'],
  ].forEach(([px0, py0, rx, ry, col]) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(px0, py0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawDecorations(ctx, unlockedIds, tod, timeSec, reducedMotion, cx, gy) {
  const has = (id) => unlockedIds.includes(id);

  // 14-day: Cozy curved cedar bench (left of plant)
  if (has('bench')) {
    const bx = cx - 200;
    const by = gy - 44;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(bx + 44, by + 54, 52, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#4e3123';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx + 8, by + 12);
    ctx.lineTo(bx + 6, by + 52);
    ctx.moveTo(bx + 80, by + 12);
    ctx.lineTo(bx + 82, by + 52);
    ctx.stroke();

    ctx.fillStyle = '#7c4f37';
    ctx.beginPath();
    ctx.roundRect(bx, by, 88, 12, 5);
    ctx.roundRect(bx, by + 16, 88, 10, 5);
    ctx.fill();

    ctx.fillStyle = '#996547';
    ctx.beginPath();
    ctx.roundRect(bx - 4, by + 32, 96, 12, 5);
    ctx.fill();
    ctx.restore();
  }

  // 14-day: Warm glowing lantern
  if (has('lantern')) {
    const lx = cx - 122;
    const ly = gy - 102;
    const glowPulse = reducedMotion ? 1 : 0.9 + 0.1 * Math.sin(timeSec * 2.4);

    const halo = ctx.createRadialGradient(lx + 18, ly + 32, 4, lx + 18, ly + 32, 74 * glowPulse);
    halo.addColorStop(0, 'rgba(242, 201, 76, 0.42)');
    halo.addColorStop(0.5, 'rgba(242, 201, 76, 0.14)');
    halo.addColorStop(1, 'rgba(242, 201, 76, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lx + 18, ly + 32, 74 * glowPulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#4e372a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx, gy - 4);
    ctx.lineTo(lx, ly);
    ctx.quadraticCurveTo(lx, ly - 10, lx + 18, ly - 8);
    ctx.lineTo(lx + 18, ly + 10);
    ctx.stroke();

    ctx.fillStyle = '#2d2226';
    ctx.beginPath();
    ctx.roundRect(lx + 9, ly + 10, 18, 24, 6);
    ctx.fill();
    ctx.fillStyle = '#f6d56c';
    ctx.beginPath();
    ctx.roundRect(lx + 12, ly + 14, 12, 16, 4);
    ctx.fill();
  }

  // 30-day: Pebble pond (right)
  if (has('pond')) {
    const px = cx + 190;
    const py = gy + 14;
    ctx.fillStyle = '#5c5864';
    ctx.beginPath();
    ctx.ellipse(px, py, 68, 24, 0, 0, Math.PI * 2);
    ctx.fill();

    const waterGrad = ctx.createRadialGradient(px - 8, py - 4, 8, px, py, 60);
    waterGrad.addColorStop(0, '#6a97ad');
    waterGrad.addColorStop(1, '#314f61');
    ctx.fillStyle = waterGrad;
    ctx.beginPath();
    ctx.ellipse(px, py, 60, 19, 0, 0, Math.PI * 2);
    ctx.fill();

    const rShift = reducedMotion ? 0 : Math.sin(timeSec * 1.4) * 6;
    ctx.strokeStyle = 'rgba(244, 235, 228, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px + rShift, py - 3, 24, 5, 0, 0, Math.PI);
    ctx.stroke();
  }

  // 7-day: Monarch butterfly
  if (has('butterfly')) {
    const t = reducedMotion ? 0 : timeSec * 1.5;
    const fx = cx - 78 + Math.sin(t) * 24;
    const fy = gy - 134 + Math.cos(t * 1.4) * 14;
    const wingSpan = reducedMotion ? 1 : 0.45 + 0.55 * Math.abs(Math.sin(timeSec * 8));

    ctx.save();
    ctx.translate(fx, fy);
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath();
    ctx.ellipse(-6 * wingSpan, -3, 7 * wingSpan, 5, -0.3, 0, Math.PI * 2);
    ctx.ellipse(6 * wingSpan, -3, 7 * wingSpan, 5, 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#deb3b3';
    ctx.beginPath();
    ctx.ellipse(-4 * wingSpan, 4, 4 * wingSpan, 3.5, 0.2, 0, Math.PI * 2);
    ctx.ellipse(4 * wingSpan, 4, 4 * wingSpan, 3.5, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#241822';
    ctx.beginPath();
    ctx.ellipse(0, 0, 1.8, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 7-day: Pollen bee
  if (has('bee')) {
    const t = reducedMotion ? 0 : timeSec * 1.9;
    const bx = cx + 78 + Math.cos(t) * 20;
    const by = gy - 156 + Math.sin(t * 1.7) * 10;

    ctx.save();
    ctx.translate(bx, by);
    ctx.fillStyle = 'rgba(244, 235, 228, 0.72)';
    const wLift = reducedMotion ? 0 : Math.sin(timeSec * 22) * 2;
    ctx.beginPath();
    ctx.ellipse(-3, -6 + wLift, 5, 3.5, -0.4, 0, Math.PI * 2);
    ctx.ellipse(3, -6 + wLift, 5, 3.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c94c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#241822';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-2, -4.5);
    ctx.lineTo(-2, 4.5);
    ctx.moveTo(2, -4.5);
    ctx.lineTo(2, 4.5);
    ctx.stroke();
    ctx.restore();
  }

  // 30-day: Night fireflies
  if (has('fireflies') && tod !== 'day') {
    const flies = [
      [-180, -70, 0],
      [-100, -110, 1.4],
      [110, -90, 2.7],
      [176, -40, 0.9],
      [220, -100, 3.5],
      [-36, -170, 2.1],
    ];
    flies.forEach(([ox0, oy0, phase]) => {
      const ox = reducedMotion ? 0 : Math.sin(timeSec * 1.2 + phase) * 14;
      const oy = reducedMotion ? 0 : Math.cos(timeSec * 1.5 + phase) * 9;
      const glow = reducedMotion ? 0.8 : 0.45 + 0.55 * Math.sin(timeSec * 2.8 + phase * 2);
      const gx = cx + ox0 + ox;
      const gy0 = gy + oy0 + oy;

      const rad = ctx.createRadialGradient(gx, gy0, 1, gx, gy0, 14);
      rad.addColorStop(0, `rgba(250, 227, 140, ${0.85 * glow})`);
      rad.addColorStop(0.4, `rgba(242, 201, 76, ${0.35 * glow})`);
      rad.addColorStop(1, 'rgba(242, 201, 76, 0)');
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(gx, gy0, 14, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

function drawBlossomCluster(ctx, x, y, radius, col, hi, centerCol) {
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    const px = x + Math.cos(a) * radius * 0.65;
    const py = y + Math.sin(a) * radius * 0.65;
    ctx.fillStyle = i % 2 === 0 ? col : hi;
    ctx.beginPath();
    ctx.arc(px, py, radius * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }
  if (centerCol) {
    ctx.fillStyle = centerCol;
    ctx.beginPath();
    ctx.arc(x, y, radius * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlant(ctx, plantType, stageInfo, healthStatus, timeSec, reducedMotion, cx, baseY, scale) {
  const plant = PLANTS[plantType] || PLANTS.cherry_blossom;
  const { stageIndex, variant } = stageInfo;
  const droop = healthStatus === 'wilted' ? 2 : healthStatus === 'thirsty' ? 1 : 0;
  const sway = !reducedMotion && droop === 0 ? Math.sin(timeSec * 1.4) * 4 : 0;

  ctx.save();
  ctx.translate(cx, baseY);
  ctx.scale(scale, scale);

  const leaf = droop === 2 ? '#6f7358' : plant.leafColor;
  const leafHi = droop === 2 ? '#878b6e' : plant.leafLight;
  const bloom = droop === 2 ? '#b89ea3' : plant.bloomColor;
  const bloomHi = droop === 2 ? '#d6c4c7' : plant.bloomHighlight;
  const trunk = '#684431';

  if (stageIndex === 0) {
    ctx.fillStyle = '#8b6446';
    ctx.beginPath();
    ctx.ellipse(0, -6, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = plant.accent;
    ctx.beginPath();
    ctx.arc(-2, -10, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (stageIndex === 1) {
    const dy = droop * 6;
    ctx.strokeStyle = leaf;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(sway * 0.5, -18, sway + droop * 5, -32 + dy);
    ctx.stroke();

    ctx.fillStyle = leafHi;
    ctx.beginPath();
    ctx.ellipse(-12 + sway + droop * 4, -32 + dy * 1.4, 12, 6, -0.4 + droop * 0.3, 0, Math.PI * 2);
    ctx.ellipse(12 + sway + droop * 6, -32 + dy * 1.4, 12, 6, 0.4 + droop * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (plantType === 'cactus') {
    const h = stageIndex === 2 ? 58 : stageIndex === 3 ? 86 : 112;
    const tilt = droop * 7;
    ctx.strokeStyle = leaf;
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.quadraticCurveTo(tilt * 0.4, -h * 0.5, tilt, -h + droop * 8);
    ctx.stroke();

    ctx.strokeStyle = leafHi;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(-5, -14);
    ctx.quadraticCurveTo(-5 + tilt * 0.4, -h * 0.5, -5 + tilt, -h + 12 + droop * 8);
    ctx.stroke();

    if (stageIndex >= 2) {
      ctx.strokeStyle = leaf;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(-8 + tilt * 0.5, -h * 0.48);
      ctx.quadraticCurveTo(-32 + tilt, -h * 0.48, -32 + tilt, -h * 0.72 + droop * 6);
      ctx.stroke();
    }
    if (stageIndex >= 3) {
      ctx.strokeStyle = leaf;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(8 + tilt * 0.6, -h * 0.58);
      ctx.quadraticCurveTo(32 + tilt, -h * 0.58, 32 + tilt, -h * 0.8 + droop * 6);
      ctx.stroke();
    }

    const topY = -h + droop * 8 - 10;
    if (stageIndex === 3) {
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(tilt, topY, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (stageIndex >= 4) {
      drawBlossomCluster(ctx, tilt, topY, 13, bloom, bloomHi, '#f2c94c');
      if (stageIndex >= 5) {
        drawBlossomCluster(ctx, -32 + tilt, -h * 0.74 + droop * 6, 9, bloom, bloomHi, '#f2c94c');
      }
      if (variant >= 1) {
        drawBlossomCluster(ctx, 32 + tilt, -h * 0.82 + droop * 6, 9, '#f2c94c', '#fae38c', '#6e2334');
      }
    }
    ctx.restore();
    return;
  }

  if (plantType === 'bonsai') {
    ctx.fillStyle = '#464f54';
    ctx.beginPath();
    ctx.roundRect(-46, -14, 92, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#5c666b';
    ctx.beginPath();
    ctx.roundRect(-50, -18, 100, 8, 4);
    ctx.fill();

    const dy = droop * 6;
    ctx.strokeStyle = trunk;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.bezierCurveTo(-22, -48, 18, -76, -4, -106 + dy);
    ctx.stroke();

    ctx.fillStyle = leaf;
    ctx.beginPath();
    ctx.ellipse(-32 + sway, -78 + dy, 32, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    if (stageIndex >= 3) {
      ctx.fillStyle = leafHi;
      ctx.beginPath();
      ctx.ellipse(28 + sway, -92 + dy, 30, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stageIndex >= 4) {
      ctx.fillStyle = leaf;
      ctx.beginPath();
      ctx.ellipse(-2 + sway, -116 + dy, 42, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = leafHi;
      ctx.beginPath();
      ctx.ellipse(-2 + sway, -122 + dy, 28, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stageIndex >= 5) {
      drawBlossomCluster(ctx, -18 + sway, -116 + dy, 7, '#deb3b3', '#fff0f3', '#f2c94c');
      drawBlossomCluster(ctx, 18 + sway, -94 + dy, 7, '#deb3b3', '#fff0f3', '#f2c94c');
    }
    if (variant >= 1) {
      drawBlossomCluster(ctx, -32 + sway, -78 + dy, 6, '#f2c94c', '#fae38c', '#fff');
    }
    ctx.restore();
    return;
  }

  if (plantType === 'cherry_blossom') {
    const dy = droop * 7;
    const h = stageIndex === 2 ? 66 : stageIndex === 3 ? 96 : 126;

    ctx.strokeStyle = trunk;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-8, -h * 0.5, sway * 0.3, -h * 0.72 + dy);
    ctx.stroke();

    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-2, -h * 0.58 + dy);
    ctx.quadraticCurveTo(-28, -h * 0.72 + dy, -44 + sway, -h * 0.84 + dy);
    ctx.moveTo(2, -h * 0.62 + dy);
    ctx.quadraticCurveTo(30, -h * 0.76 + dy, 44 + sway, -h * 0.88 + dy);
    ctx.stroke();

    if (stageIndex === 2) {
      ctx.fillStyle = leafHi;
      ctx.beginPath();
      ctx.ellipse(-18 + sway, -62 + dy, 16, 9, -0.4, 0, Math.PI * 2);
      ctx.ellipse(18 + sway, -66 + dy, 16, 9, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (stageIndex === 3) {
      ctx.fillStyle = bloom;
      [
        [-38 + sway, -82 + dy],
        [38 + sway, -86 + dy],
        [sway, -102 + dy],
      ].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.arc(bx, by, 9, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
      return;
    }

    [
      [-38 + sway, -106 + dy, 28],
      [38 + sway, -110 + dy, 28],
      [sway, -134 + dy, 34],
      [-16 + sway, -118 + dy, 30],
      [20 + sway, -122 + dy, 28],
    ].forEach(([bx, by, br], idx) => {
      ctx.fillStyle = idx % 2 === 0 ? bloom : bloomHi;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    });

    if (stageIndex >= 5) {
      drawBlossomCluster(ctx, -26 + sway, -122 + dy, 10, bloomHi, '#fff5f7', '#f2c94c');
      drawBlossomCluster(ctx, 22 + sway, -114 + dy, 10, bloomHi, '#fff5f7', '#f2c94c');
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.ellipse(-34, 6, 5, 2.5, 0.3, 0, Math.PI * 2);
      ctx.ellipse(28, 10, 4, 2, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (variant >= 1) {
      drawBlossomCluster(ctx, sway, -144 + dy, 10, '#f2c94c', '#fae38c', '#fff');
    }
    ctx.restore();
    return;
  }

  // Sunflower & Tulip
  const stemH = stageIndex === 2 ? 64 : stageIndex === 3 ? 92 : stageIndex === 4 ? 116 : 134;
  const headX = sway + droop * 14;
  const headY = -stemH + droop * 18;

  ctx.strokeStyle = leaf;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(sway * 0.4, -stemH * 0.55, headX, headY);
  ctx.stroke();

  ctx.fillStyle = leafHi;
  ctx.beginPath();
  ctx.ellipse(-22, -38 + droop * 5, 20, 9, -0.45 + droop * 0.25, 0, Math.PI * 2);
  ctx.ellipse(22, -56 + droop * 5, 20, 9, 0.45 + droop * 0.25, 0, Math.PI * 2);
  ctx.fill();

  if (stageIndex === 2) {
    ctx.fillStyle = leafHi;
    ctx.beginPath();
    ctx.ellipse(headX, headY - 4, 14, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (stageIndex === 3) {
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.ellipse(headX, headY - 8, 12, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (plantType === 'sunflower') {
    const petals = stageIndex >= 5 ? 14 : 10;
    const rad = stageIndex >= 5 ? 30 : 22;
    for (let i = 0; i < petals; i++) {
      const a = (i * Math.PI * 2) / petals + (reducedMotion ? 0 : timeSec * 0.08);
      ctx.save();
      ctx.translate(headX + Math.cos(a) * rad * 0.72, headY + Math.sin(a) * rad * 0.72);
      ctx.rotate(a);
      ctx.fillStyle = i % 2 === 0 ? bloom : bloomHi;
      ctx.beginPath();
      ctx.ellipse(0, 0, rad * 0.48, rad * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#4e2f1c';
    ctx.beginPath();
    ctx.arc(headX, headY, rad * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#75482d';
    ctx.beginPath();
    ctx.arc(headX - 3, headY - 3, rad * 0.26, 0, Math.PI * 2);
    ctx.fill();

    if (variant >= 1) {
      drawBlossomCluster(ctx, headX - 42, headY + 32, 14, bloom, bloomHi, '#4e2f1c');
    }
  } else {
    const w = stageIndex >= 5 ? 24 : 18;
    const h = stageIndex >= 5 ? 32 : 25;
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.moveTo(headX, headY + h * 0.45);
    ctx.bezierCurveTo(headX - w, headY + h * 0.4, headX - w, headY - h * 0.6, headX - w * 0.4, headY - h * 0.85);
    ctx.lineTo(headX, headY - h * 0.35);
    ctx.lineTo(headX + w * 0.4, headY - h * 0.85);
    ctx.bezierCurveTo(headX + w, headY - h * 0.6, headX + w, headY + h * 0.4, headX, headY + h * 0.45);
    ctx.fill();

    ctx.fillStyle = bloomHi;
    ctx.beginPath();
    ctx.ellipse(headX, headY - h * 0.28, w * 0.45, h * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    if (variant >= 1) {
      drawBlossomCluster(ctx, headX + 36, headY + 26, 12, '#f2c94c', '#fae38c', '#6e2334');
    }
  }
  ctx.restore();
}

function drawWateringEffect(ctx, elapsedMs, cx, gy) {
  const progress = Math.min(1, elapsedMs / 1800);
  const canX = cx + 76;
  const canY = gy - 246 + Math.sin(progress * Math.PI) * 14;

  ctx.save();
  ctx.translate(canX, canY);
  ctx.rotate(-0.32);
  ctx.fillStyle = '#7fa6b8';
  ctx.beginPath();
  ctx.roundRect(-22, -16, 44, 34, 10);
  ctx.fill();
  ctx.strokeStyle = '#bac9cf';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(10, -16, 14, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-20, 4);
  ctx.lineTo(-42, -8);
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < 12; i++) {
    const p = (progress * 2.8 + i * 0.12) % 1;
    const dx = cx - 16 + ((i * 19) % 38) - 10;
    const dy = gy - 208 + p * 206;
    if (dy < gy) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(186, 201, 207, 0.88)' : 'rgba(127, 166, 184, 0.9)';
      ctx.beginPath();
      ctx.ellipse(dx, dy, 3, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawDoubleBloomEffect(ctx, elapsedMs, w, h) {
  const progress = Math.min(1, elapsedMs / 3200);
  const fade = 1 - Math.pow(progress, 2);
  for (let i = 0; i < 34; i++) {
    const sx = (i * 89 + progress * (90 + (i % 5) * 40)) % w;
    const sy = (h * 0.78 - progress * (220 + (i % 4) * 45) + Math.sin(progress * 7 + i) * 18 + h) % (h * 0.85);
    const r = 4 + (i % 4) * 2.5;
    const g = ctx.createRadialGradient(sx, sy, 1, sx, sy, r * 2.2);
    g.addColorStop(0, `rgba(255, 244, 194, ${0.9 * fade})`);
    g.addColorStop(0.5, `rgba(242, 201, 76, ${0.45 * fade})`);
    g.addColorStop(1, 'rgba(242, 201, 76, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 2.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawThinkingEffect(ctx, elapsedMs, cx, gy) {
  const progress = Math.min(1, elapsedMs / 2600);
  const items = [
    [cx - 16, gy - 154, 0],
    [cx + 26, gy - 170, 0.22],
    [cx - 44, gy - 162, 0.42],
  ];
  items.forEach(([bx, by, delay], idx) => {
    const p = Math.max(0, Math.min(1, (progress - delay) / 0.7));
    if (p <= 0 || p >= 1) return;
    const alpha = Math.sin(p * Math.PI);
    const y = by - p * 95;
    const x = bx + Math.sin(p * 6 + idx) * 12;

    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = idx % 2 === 0 ? '#deb3b3' : '#f2c94c';
    ctx.beginPath();
    ctx.moveTo(0, 7);
    ctx.bezierCurveTo(-12, -2, -9, -12, 0, -5);
    ctx.bezierCurveTo(9, -12, 12, -2, 0, 7);
    ctx.fill();
    ctx.restore();
  });
}

export default function GardenCanvas({
  plantType,
  totalPoints,
  lastWateredAt,
  sharedStreak,
  bestStreak,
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

    let size = { w: 800, h: 600 };
    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      size = { w: rect.width, h: rect.height };
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    syncSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
    if (ro) ro.observe(canvas);
    window.addEventListener('resize', syncSize);

    let rafId = null;

    const render = (nowMs) => {
      const { w, h } = size;
      const timeSec = nowMs / 1000;
      const plant = PLANTS[plantType] || PLANTS.cherry_blossom;
      const tod = getTimeOfDay();

      // Position plant clearly in the open garden area above the bottom dock
      // and slightly left of center on desktop so the top-right Garden Log doesn't overlap it.
      const isDesktop = w >= 900;
      const cx = isDesktop ? w * 0.42 : w * 0.54;
      const gy = isDesktop ? h * 0.67 : h * 0.66;
      const plantScale = isDesktop ? Math.min(1.25, Math.max(0.95, h / 720)) : Math.min(1.05, Math.max(0.82, w / 420));

      ctx.clearRect(0, 0, w, h);
      drawSky(ctx, w, h, tod, plant, timeSec, reducedMotion);
      drawGround(ctx, w, h, tod, plant, health.status, cx, gy);
      drawDecorations(ctx, unlocked, tod, timeSec, reducedMotion, cx, gy);
      drawPlant(ctx, plantType, stageInfo, health.status, timeSec, reducedMotion, cx, gy - 8, plantScale);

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

      if (!reducedMotion || activeEffect) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', syncSize);
    };
  }, [
    canvasRef,
    plantType,
    stageInfo,
    health.status,
    unlocked.join(','),
    activeEffect,
  ]);

  return (
    <canvas
      ref={canvasRef}
      className="scene-canvas"
      aria-label="Your shared night garden scene"
    />
  );
}
