import React, { useEffect, useRef } from 'react';
import { PLANTS, getGrowthStage, getPlantHealth } from '../data/plants';
import { getUnlockedDecorations } from '../data/decorations';
import { getTimeOfDay } from '../lib/time';

export const CANVAS_W = 640;
export const CANVAS_H = 512;

/**
 * Smooth, anti-aliased botanical night-garden renderer (640x512).
 *
 * HOW TO ADD A NEW PLANT SPRITE:
 * - Add a case for your `plantType` inside `drawPlant(...)` below.
 * - Handle `stageIndex` 0..5, `variant` >= 1 (for 55+ points), and `droop` (0=healthy, 1=thirsty, 2=wilted).
 *
 * HOW TO ADD A NEW DECORATION:
 * - Register it in `src/data/decorations.js`, then draw it inside `drawDecorations(...)`
 *   when `unlockedIds.includes('<your_id>')`.
 */

function drawSky(ctx, tod, plant, timeSec, reducedMotion) {
  // Cozy dark-night harmonized skies for every time of day
  const palettes = {
    dawn: ['#1d1833', '#352645', '#6b4961', '#9c6e77'],
    day: ['#172434', '#243a4c', '#3b5868', '#567580'],
    dusk: ['#171329', '#312142', '#643d58', '#985c62'],
    night: ['#0c0b18', '#15142b', '#221f3d', '#2f294d'],
  };
  const stops = palettes[tod] || palettes.night;

  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H * 0.76);
  grad.addColorStop(0, stops[0]);
  grad.addColorStop(0.4, stops[1]);
  grad.addColorStop(0.76, stops[2]);
  grad.addColorStop(1, stops[3]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Subtle plant-type atmospheric tint
  if (plant?.sceneTint?.skyTint) {
    ctx.fillStyle = plant.sceneTint.skyTint;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H * 0.75);
  }

  // Soft stars (always subtle in night/dusk/dawn, faint at day)
  const starAlphaBase = tod === 'day' ? 0.16 : 0.78;
  const stars = [
    [68, 54, 1.8],
    [134, 96, 1.4],
    [206, 44, 2.1],
    [278, 82, 1.3],
    [354, 48, 1.7],
    [418, 108, 1.5],
    [572, 92, 1.9],
    [92, 152, 1.2],
    [310, 144, 1.4],
    [468, 58, 1.6],
    [594, 156, 1.3],
  ];
  stars.forEach(([sx, sy, r], idx) => {
    const pulse = reducedMotion ? 1 : 0.6 + 0.4 * Math.sin(timeSec * 1.8 + idx * 1.7);
    ctx.fillStyle = idx % 3 === 0 ? `rgba(242, 201, 76, ${starAlphaBase * pulse})` : `rgba(244, 235, 228, ${starAlphaBase * pulse})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  });

  // Glowing moon or soft twilight sun
  if (tod === 'day') {
    const sunGrad = ctx.createRadialGradient(505, 86, 8, 505, 86, 95);
    sunGrad.addColorStop(0, 'rgba(242, 201, 76, 0.55)');
    sunGrad.addColorStop(0.45, 'rgba(242, 201, 76, 0.16)');
    sunGrad.addColorStop(1, 'rgba(242, 201, 76, 0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(505, 86, 95, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f5dc93';
    ctx.beginPath();
    ctx.arc(505, 86, 22, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const mx = tod === 'dawn' ? 118 : 514;
    const my = tod === 'dusk' ? 120 : 84;
    const moonGlow = ctx.createRadialGradient(mx, my, 12, mx, my, 92);
    moonGlow.addColorStop(0, 'rgba(244, 235, 228, 0.28)');
    moonGlow.addColorStop(0.5, 'rgba(222, 179, 179, 0.08)');
    moonGlow.addColorStop(1, 'rgba(244, 235, 228, 0)');
    ctx.fillStyle = moonGlow;
    ctx.beginPath();
    ctx.arc(mx, my, 92, 0, Math.PI * 2);
    ctx.fill();

    // Soft crescent moon
    ctx.save();
    ctx.fillStyle = '#f4ebe4';
    ctx.beginPath();
    ctx.arc(mx, my, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = stops[1];
    ctx.beginPath();
    ctx.arc(mx + 10, my - 6, 21, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Soft drifting night clouds
  const drift = reducedMotion ? 0 : (timeSec * 7) % (CANVAS_W + 220);
  drawSoftCloud(ctx, ((120 + drift) % (CANVAS_W + 220)) - 110, 108, 1, 'rgba(244, 235, 228, 0.07)');
  drawSoftCloud(ctx, ((410 + drift * 0.65) % (CANVAS_W + 220)) - 110, 148, 0.8, 'rgba(222, 179, 179, 0.07)');
}

function drawSoftCloud(ctx, x, y, scale, col) {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x, y, 22 * scale, 0, Math.PI * 2);
  ctx.arc(x + 26 * scale, y - 8 * scale, 26 * scale, 0, Math.PI * 2);
  ctx.arc(x + 56 * scale, y, 20 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawGround(ctx, tod, plant, healthStatus) {
  const isDay = tod === 'day';

  // Far misty hill
  ctx.fillStyle = isDay ? '#223338' : '#1b1d2e';
  ctx.beginPath();
  ctx.moveTo(0, 340);
  ctx.quadraticCurveTo(160, 282, 340, 326);
  ctx.quadraticCurveTo(500, 360, CANVAS_W, 294);
  ctx.lineTo(CANVAS_W, CANVAS_H);
  ctx.lineTo(0, CANVAS_H);
  ctx.closePath();
  ctx.fill();

  // Mid hill
  ctx.fillStyle = isDay ? '#273a32' : '#21262c';
  ctx.beginPath();
  ctx.moveTo(0, 348);
  ctx.quadraticCurveTo(210, 314, 420, 342);
  ctx.quadraticCurveTo(540, 358, CANVAS_W, 330);
  ctx.lineTo(CANVAS_W, CANVAS_H);
  ctx.lineTo(0, CANVAS_H);
  ctx.closePath();
  ctx.fill();

  // Foreground garden meadow gradient
  const groundGrad = ctx.createLinearGradient(0, 345, 0, CANVAS_H);
  groundGrad.addColorStop(0, isDay ? '#354836' : '#263029');
  groundGrad.addColorStop(1, isDay ? '#212e23' : '#171c19');
  ctx.fillStyle = groundGrad;
  ctx.beginPath();
  ctx.moveTo(0, 356);
  ctx.quadraticCurveTo(320, 336, CANVAS_W, 356);
  ctx.lineTo(CANVAS_W, CANVAS_H);
  ctx.lineTo(0, CANVAS_H);
  ctx.closePath();
  ctx.fill();

  // Subtle plant-type warm tint on ground
  if (plant?.id === 'cactus') {
    ctx.fillStyle = 'rgba(184, 159, 124, 0.16)';
    ctx.fillRect(0, 346, CANVAS_W, 166);
  }

  // Soft grass blades
  ctx.strokeStyle = isDay ? 'rgba(152, 163, 118, 0.45)' : 'rgba(152, 163, 118, 0.3)';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  [
    [54, 404],
    [118, 456],
    [214, 426],
    [438, 434],
    [556, 464],
  ].forEach(([gx, gy]) => {
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx - 4, gy - 10, gx - 8, gy - 14);
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + 5, gy - 11, gx + 7, gy - 15);
    ctx.stroke();
  });

  // Cozy central soil mound with subtle rim pebbles
  const soilGrad = ctx.createRadialGradient(320, 396, 12, 320, 412, 108);
  if (healthStatus === 'healthy') {
    soilGrad.addColorStop(0, '#6a4834');
    soilGrad.addColorStop(1, '#362319');
  } else {
    soilGrad.addColorStop(0, '#786250');
    soilGrad.addColorStop(1, '#46372c');
  }
  ctx.fillStyle = soilGrad;
  ctx.beginPath();
  ctx.ellipse(320, 408, 86, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Smooth river pebbles around soil bed
  [
    [244, 418, 9, 5, '#6a6570'],
    [262, 424, 7, 4, '#837c88'],
    [382, 422, 10, 5, '#6a6570'],
    [398, 415, 7, 4, '#79727f'],
  ].forEach(([px0, py0, rx, ry, col]) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(px0, py0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  });
}

function drawDecorations(ctx, unlockedIds, tod, timeSec, reducedMotion) {
  const has = (id) => unlockedIds.includes(id);

  // 14-day: Cozy curved cedar bench (left)
  if (has('bench')) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(112, 404, 52, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    // Legs
    ctx.strokeStyle = '#4e3123';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(76, 360);
    ctx.lineTo(74, 402);
    ctx.moveTo(148, 360);
    ctx.lineTo(150, 402);
    ctx.stroke();

    // Backrest & seat planks
    ctx.fillStyle = '#7c4f37';
    ctx.beginPath();
    ctx.roundRect(68, 344, 88, 12, 5);
    ctx.roundRect(68, 360, 88, 10, 5);
    ctx.fill();

    ctx.fillStyle = '#996547';
    ctx.beginPath();
    ctx.roundRect(64, 376, 96, 12, 5);
    ctx.fill();
    ctx.restore();
  }

  // 14-day: Warm glowing lantern
  if (has('lantern')) {
    const lx = 194;
    const ly = 300;
    const glowPulse = reducedMotion ? 1 : 0.9 + 0.1 * Math.sin(timeSec * 2.4);

    // Warm lantern light halo
    const halo = ctx.createRadialGradient(lx + 18, ly + 32, 4, lx + 18, ly + 32, 74 * glowPulse);
    halo.addColorStop(0, 'rgba(242, 201, 76, 0.42)');
    halo.addColorStop(0.5, 'rgba(242, 201, 76, 0.14)');
    halo.addColorStop(1, 'rgba(242, 201, 76, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lx + 18, ly + 32, 74 * glowPulse, 0, Math.PI * 2);
    ctx.fill();

    // Post
    ctx.strokeStyle = '#4e372a';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx, 396);
    ctx.lineTo(lx, ly);
    ctx.quadraticCurveTo(lx, ly - 10, lx + 18, ly - 8);
    ctx.lineTo(lx + 18, ly + 10);
    ctx.stroke();

    // Lantern glass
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
    const px = 516;
    const py = 414;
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

    // Gentle moonlight ripples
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
    const fx = 242 + Math.sin(t) * 24;
    const fy = 264 + Math.cos(t * 1.4) * 14;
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
    const bx = 398 + Math.cos(t) * 20;
    const by = 242 + Math.sin(t * 1.7) * 10;

    ctx.save();
    ctx.translate(bx, by);
    // Wings
    ctx.fillStyle = 'rgba(244, 235, 228, 0.72)';
    const wLift = reducedMotion ? 0 : Math.sin(timeSec * 22) * 2;
    ctx.beginPath();
    ctx.ellipse(-3, -6 + wLift, 5, 3.5, -0.4, 0, Math.PI * 2);
    ctx.ellipse(3, -6 + wLift, 5, 3.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // Body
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

  // 30-day: Soft glowing night fireflies
  if (has('fireflies') && tod !== 'day') {
    const flies = [
      [130, 330, 0],
      [218, 294, 1.4],
      [428, 310, 2.7],
      [496, 360, 0.9],
      [548, 304, 3.5],
      [284, 224, 2.1],
    ];
    flies.forEach(([fx, fy, phase]) => {
      const ox = reducedMotion ? 0 : Math.sin(timeSec * 1.2 + phase) * 14;
      const oy = reducedMotion ? 0 : Math.cos(timeSec * 1.5 + phase) * 9;
      const glow = reducedMotion ? 0.8 : 0.45 + 0.55 * Math.sin(timeSec * 2.8 + phase * 2);
      const gx = fx + ox;
      const gy = fy + oy;

      const rad = ctx.createRadialGradient(gx, gy, 1, gx, gy, 14);
      rad.addColorStop(0, `rgba(250, 227, 140, ${0.85 * glow})`);
      rad.addColorStop(0.4, `rgba(242, 201, 76, ${0.35 * glow})`);
      rad.addColorStop(1, 'rgba(242, 201, 76, 0)');
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(gx, gy, 14, 0, Math.PI * 2);
      ctx.fill();
    });
  }
}

function drawNoteSign(ctx, hasNote) {
  const sx = 416;
  const sy = 368;
  ctx.save();
  // Post
  ctx.strokeStyle = '#5c3c29';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx, sy + 20);
  ctx.lineTo(sx, sy + 44);
  ctx.stroke();

  // Board
  ctx.fillStyle = hasNote ? '#f2e8df' : '#8d6c56';
  ctx.strokeStyle = '#4f3324';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(sx - 22, sy, 44, 26, 7);
  ctx.fill();
  ctx.stroke();

  if (hasNote) {
    ctx.strokeStyle = '#6e2334';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(sx - 13, sy + 9);
    ctx.lineTo(sx + 13, sy + 9);
    ctx.moveTo(sx - 13, sy + 16);
    ctx.lineTo(sx + 6, sy + 16);
    ctx.stroke();
  } else {
    // Little leaf hint
    ctx.fillStyle = '#98a376';
    ctx.beginPath();
    ctx.ellipse(sx, sy + 13, 6, 3.5, -0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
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

function drawPlant(ctx, plantType, stageInfo, healthStatus, timeSec, reducedMotion) {
  const plant = PLANTS[plantType] || PLANTS.cherry_blossom;
  const { stageIndex, variant } = stageInfo;
  const droop = healthStatus === 'wilted' ? 2 : healthStatus === 'thirsty' ? 1 : 0;
  const sway = !reducedMotion && droop === 0 ? Math.sin(timeSec * 1.4) * 4 : 0;

  const cx = 320;
  const baseY = 394;

  const leaf = droop === 2 ? '#6f7358' : plant.leafColor;
  const leafHi = droop === 2 ? '#878b6e' : plant.leafLight;
  const bloom = droop === 2 ? '#b89ea3' : plant.bloomColor;
  const bloomHi = droop === 2 ? '#d6c4c7' : plant.bloomHighlight;
  const trunk = '#684431';

  // Stage 0: Smooth cozy seed tucked into soil
  if (stageIndex === 0) {
    ctx.fillStyle = '#8b6446';
    ctx.beginPath();
    ctx.ellipse(cx, baseY - 6, 11, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = plant.accent;
    ctx.beginPath();
    ctx.arc(cx - 2, baseY - 10, 4.5, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  // Stage 1: Tender curved sprout
  if (stageIndex === 1) {
    const dy = droop * 6;
    ctx.strokeStyle = leaf;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx + sway * 0.5, baseY - 18, cx + sway + droop * 5, baseY - 32 + dy);
    ctx.stroke();

    ctx.fillStyle = leafHi;
    ctx.beginPath();
    ctx.ellipse(cx - 12 + sway + droop * 4, baseY - 32 + dy * 1.4, 12, 6, -0.4 + droop * 0.3, 0, Math.PI * 2);
    ctx.ellipse(cx + 12 + sway + droop * 6, baseY - 32 + dy * 1.4, 12, 6, 0.4 + droop * 0.3, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (plantType === 'cactus') {
    const h = stageIndex === 2 ? 58 : stageIndex === 3 ? 86 : 112;
    const tilt = droop * 7;
    ctx.save();
    ctx.strokeStyle = leaf;
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 6);
    ctx.quadraticCurveTo(cx + tilt * 0.4, baseY - h * 0.5, cx + tilt, baseY - h + droop * 8);
    ctx.stroke();

    ctx.strokeStyle = leafHi;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(cx - 5, baseY - 14);
    ctx.quadraticCurveTo(cx - 5 + tilt * 0.4, baseY - h * 0.5, cx - 5 + tilt, baseY - h + 12 + droop * 8);
    ctx.stroke();

    if (stageIndex >= 2) {
      ctx.strokeStyle = leaf;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(cx - 8 + tilt * 0.5, baseY - h * 0.48);
      ctx.quadraticCurveTo(cx - 32 + tilt, baseY - h * 0.48, cx - 32 + tilt, baseY - h * 0.72 + droop * 6);
      ctx.stroke();
    }
    if (stageIndex >= 3) {
      ctx.strokeStyle = leaf;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(cx + 8 + tilt * 0.6, baseY - h * 0.58);
      ctx.quadraticCurveTo(cx + 32 + tilt, baseY - h * 0.58, cx + 32 + tilt, baseY - h * 0.8 + droop * 6);
      ctx.stroke();
    }

    const topY = baseY - h + droop * 8 - 10;
    if (stageIndex === 3) {
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(cx + tilt, topY, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (stageIndex >= 4) {
      drawBlossomCluster(ctx, cx + tilt, topY, 13, bloom, bloomHi, '#f2c94c');
      if (stageIndex >= 5) {
        drawBlossomCluster(ctx, cx - 32 + tilt, baseY - h * 0.74 + droop * 6, 9, bloom, bloomHi, '#f2c94c');
      }
      if (variant >= 1) {
        drawBlossomCluster(ctx, cx + 32 + tilt, baseY - h * 0.82 + droop * 6, 9, '#f2c94c', '#fae38c', '#6e2334');
      }
    }
    ctx.restore();
    return;
  }

  if (plantType === 'bonsai') {
    // Smooth ceramic bonsai tray
    ctx.fillStyle = '#464f54';
    ctx.beginPath();
    ctx.roundRect(cx - 46, baseY - 14, 92, 22, 8);
    ctx.fill();
    ctx.fillStyle = '#5c666b';
    ctx.beginPath();
    ctx.roundRect(cx - 50, baseY - 18, 100, 8, 4);
    ctx.fill();

    const dy = droop * 6;
    ctx.strokeStyle = trunk;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 16);
    ctx.bezierCurveTo(cx - 22, baseY - 48, cx + 18, baseY - 76, cx - 4, baseY - 106 + dy);
    ctx.stroke();

    // Canopy clouds
    ctx.fillStyle = leaf;
    ctx.beginPath();
    ctx.ellipse(cx - 32 + sway, baseY - 78 + dy, 32, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    if (stageIndex >= 3) {
      ctx.fillStyle = leafHi;
      ctx.beginPath();
      ctx.ellipse(cx + 28 + sway, baseY - 92 + dy, 30, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stageIndex >= 4) {
      ctx.fillStyle = leaf;
      ctx.beginPath();
      ctx.ellipse(cx - 2 + sway, baseY - 116 + dy, 42, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = leafHi;
      ctx.beginPath();
      ctx.ellipse(cx - 2 + sway, baseY - 122 + dy, 28, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stageIndex >= 5) {
      drawBlossomCluster(ctx, cx - 18 + sway, baseY - 116 + dy, 7, '#deb3b3', '#fff0f3', '#f2c94c');
      drawBlossomCluster(ctx, cx + 18 + sway, baseY - 94 + dy, 7, '#deb3b3', '#fff0f3', '#f2c94c');
    }
    if (variant >= 1) {
      drawBlossomCluster(ctx, cx - 32 + sway, baseY - 78 + dy, 6, '#f2c94c', '#fae38c', '#fff');
    }
    return;
  }

  if (plantType === 'cherry_blossom') {
    const dy = droop * 7;
    const h = stageIndex === 2 ? 66 : stageIndex === 3 ? 96 : 126;

    // Graceful curved trunk & branches
    ctx.strokeStyle = trunk;
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.quadraticCurveTo(cx - 8, baseY - h * 0.5, cx + sway * 0.3, baseY - h * 0.72 + dy);
    ctx.stroke();

    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(cx - 2, baseY - h * 0.58 + dy);
    ctx.quadraticCurveTo(cx - 28, baseY - h * 0.72 + dy, cx - 44 + sway, baseY - h * 0.84 + dy);
    ctx.moveTo(cx + 2, baseY - h * 0.62 + dy);
    ctx.quadraticCurveTo(cx + 30, baseY - h * 0.76 + dy, cx + 44 + sway, baseY - h * 0.88 + dy);
    ctx.stroke();

    if (stageIndex === 2) {
      ctx.fillStyle = leafHi;
      ctx.beginPath();
      ctx.ellipse(cx - 18 + sway, baseY - 62 + dy, 16, 9, -0.4, 0, Math.PI * 2);
      ctx.ellipse(cx + 18 + sway, baseY - 66 + dy, 16, 9, 0.4, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (stageIndex === 3) {
      ctx.fillStyle = bloom;
      [
        [cx - 38 + sway, baseY - 82 + dy],
        [cx + 38 + sway, baseY - 86 + dy],
        [cx + sway, baseY - 102 + dy],
      ].forEach(([bx, by]) => {
        ctx.beginPath();
        ctx.arc(bx, by, 9, 0, Math.PI * 2);
        ctx.fill();
      });
      return;
    }

    // Lush soft cherry blossom canopy
    const canopyClusters = [
      [cx - 38 + sway, baseY - 106 + dy, 28],
      [cx + 38 + sway, baseY - 110 + dy, 28],
      [cx + sway, baseY - 134 + dy, 34],
      [cx - 16 + sway, baseY - 118 + dy, 30],
      [cx + 20 + sway, baseY - 122 + dy, 28],
    ];
    canopyClusters.forEach(([bx, by, br], idx) => {
      ctx.fillStyle = idx % 2 === 0 ? bloom : bloomHi;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    });

    if (stageIndex >= 5) {
      drawBlossomCluster(ctx, cx - 26 + sway, baseY - 122 + dy, 10, bloomHi, '#fff5f7', '#f2c94c');
      drawBlossomCluster(ctx, cx + 22 + sway, baseY - 114 + dy, 10, bloomHi, '#fff5f7', '#f2c94c');
      // Soft fallen petals on soil
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.ellipse(cx - 34, baseY + 6, 5, 2.5, 0.3, 0, Math.PI * 2);
      ctx.ellipse(cx + 28, baseY + 10, 4, 2, -0.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (variant >= 1) {
      drawBlossomCluster(ctx, cx + sway, baseY - 144 + dy, 10, '#f2c94c', '#fae38c', '#fff');
    }
    return;
  }

  // Sunflower & Tulip: graceful curved stem & expressive bloom
  const stemH = stageIndex === 2 ? 64 : stageIndex === 3 ? 92 : stageIndex === 4 ? 116 : 134;
  const headX = cx + sway + droop * 14;
  const headY = baseY - stemH + droop * 18;

  ctx.strokeStyle = leaf;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.quadraticCurveTo(cx + sway * 0.4, baseY - stemH * 0.55, headX, headY);
  ctx.stroke();

  // Flowing leaves
  ctx.fillStyle = leafHi;
  ctx.beginPath();
  ctx.ellipse(cx - 22, baseY - 38 + droop * 5, 20, 9, -0.45 + droop * 0.25, 0, Math.PI * 2);
  ctx.ellipse(cx + 22, baseY - 56 + droop * 5, 20, 9, 0.45 + droop * 0.25, 0, Math.PI * 2);
  ctx.fill();

  if (stageIndex === 2) {
    ctx.fillStyle = leafHi;
    ctx.beginPath();
    ctx.ellipse(headX, headY - 4, 14, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }

  if (stageIndex === 3) {
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.ellipse(headX, headY - 8, 12, 16, 0, 0, Math.PI * 2);
    ctx.fill();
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
    // Smooth Tulip cup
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
}

function drawWateringEffect(ctx, elapsedMs) {
  const progress = Math.min(1, elapsedMs / 1800);
  const canX = 396;
  const canY = 148 + Math.sin(progress * Math.PI) * 14;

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

  // Falling smooth water droplets
  for (let i = 0; i < 12; i++) {
    const p = (progress * 2.8 + i * 0.12) % 1;
    const dx = 304 + ((i * 19) % 38) - 10;
    const dy = 186 + p * 206;
    if (dy < 394) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(186, 201, 207, 0.88)' : 'rgba(127, 166, 184, 0.9)';
      ctx.beginPath();
      ctx.ellipse(dx, dy, 3, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawDoubleBloomEffect(ctx, elapsedMs) {
  const progress = Math.min(1, elapsedMs / 3200);
  const fade = 1 - Math.pow(progress, 2);
  for (let i = 0; i < 32; i++) {
    const sx = ((i * 89 + progress * (90 + (i % 5) * 40)) % CANVAS_W);
    const sy = ((380 - progress * (220 + (i % 4) * 45) + Math.sin(progress * 7 + i) * 18 + CANVAS_H) % 430);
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

function drawThinkingEffect(ctx, elapsedMs) {
  const progress = Math.min(1, elapsedMs / 2600);
  const items = [
    [304, 240, 0],
    [346, 224, 0.22],
    [276, 232, 0.42],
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
  hasNote,
  activeEffect,
  onTapPlant,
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

    let rafId = null;

    const render = (nowMs) => {
      const timeSec = nowMs / 1000;
      const plant = PLANTS[plantType] || PLANTS.cherry_blossom;
      const tod = getTimeOfDay();

      ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
      drawSky(ctx, tod, plant, timeSec, reducedMotion);
      drawGround(ctx, tod, plant, health.status);
      drawDecorations(ctx, unlocked, tod, timeSec, reducedMotion);
      drawNoteSign(ctx, hasNote);
      drawPlant(ctx, plantType, stageInfo, health.status, timeSec, reducedMotion);

      if (activeEffect) {
        const elapsed = Date.now() - activeEffect.startedAt;
        if (activeEffect.type === 'water' && elapsed < 1900) {
          drawWateringEffect(ctx, elapsed);
        } else if (activeEffect.type === 'double' && elapsed < 3300) {
          drawWateringEffect(ctx, Math.min(elapsed, 1800));
          drawDoubleBloomEffect(ctx, elapsed);
        } else if (activeEffect.type === 'ping' && elapsed < 2700) {
          drawThinkingEffect(ctx, elapsed);
        }
      }

      if (!reducedMotion || activeEffect) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [
    canvasRef,
    plantType,
    stageInfo,
    health.status,
    unlocked.join(','),
    hasNote,
    activeEffect,
  ]);

  return (
    <button
      type="button"
      className="garden-canvas-btn"
      onClick={onTapPlant}
      aria-label="Your shared garden. Tap to leave or read a tiny note on the plant."
    >
      <canvas
        ref={canvasRef}
        width={CANVAS_W}
        height={CANVAS_H}
        className="garden-canvas"
      />
    </button>
  );
}
