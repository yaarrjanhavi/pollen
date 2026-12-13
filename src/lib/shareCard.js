/**
 * Generates a downloadable cozy dark-night postcard PNG from the live garden canvas.
 */

export async function downloadGardenShareCard({
  gardenCanvas,
  plantName,
  stageLabel,
  memberNames,
  streak,
  points,
}) {
  if (!gardenCanvas) return false;

  const artW = gardenCanvas.width;
  const artH = gardenCanvas.height;
  const pad = 32;
  const footerH = 110;

  const card = document.createElement('canvas');
  card.width = artW + pad * 2;
  card.height = artH + pad * 2 + footerH;

  const ctx = card.getContext('2d');

  // Cozy dark plum background
  ctx.fillStyle = '#1b1826';
  ctx.fillRect(0, 0, card.width, card.height);

  ctx.strokeStyle = 'rgba(222, 179, 179, 0.42)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(10, 10, card.width - 20, card.height - 20, 22);
  ctx.stroke();

  // Draw rounded garden artwork
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, pad, artW, artH, 18);
  ctx.clip();
  ctx.drawImage(gardenCanvas, pad, pad, artW, artH);
  ctx.restore();

  // Caption area
  const textY = pad + artH + 40;
  ctx.fillStyle = '#f2e8df';
  ctx.font = 'bold 26px Fraunces, Georgia, serif';
  ctx.fillText('Pollen', pad, textY);

  ctx.fillStyle = '#c2b6b0';
  ctx.font = '18px Nunito, sans-serif';
  const namesLine =
    memberNames.length === 2
      ? `${memberNames[0]} & ${memberNames[1]}`
      : memberNames[0] || 'Our Garden';
  ctx.fillText(`${namesLine}  ·  ${plantName} (${stageLabel})`, pad, textY + 32);

  ctx.fillStyle = '#f2c94c';
  ctx.fillText(`${points} growth pts  ·  ${streak} day shared streak`, pad, textY + 58);

  const blob = await new Promise((resolve) => card.toBlob(resolve, 'image/png'));
  if (!blob) return false;

  const file = new File([blob], 'pollen-garden.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({
        title: 'Our Pollen Garden',
        text: 'grow something together',
        files: [file],
      });
      return true;
    } catch (err) {
      if (err && err.name === 'AbortError') return true;
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'pollen-garden.png';
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return true;
}
