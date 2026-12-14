/**
 * Generates a downloadable crisp pixel-art postcard PNG from the live garden canvas.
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

  const scale = Math.max(4, Math.round(520 / Math.max(1, gardenCanvas.width)));
  const artW = gardenCanvas.width * scale;
  const artH = gardenCanvas.height * scale;
  const pad = 28;
  const footerH = 112;

  const card = document.createElement('canvas');
  card.width = artW + pad * 2;
  card.height = artH + pad * 2 + footerH;

  const ctx = card.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#ebe1d8';
  ctx.fillRect(0, 0, card.width, card.height);

  ctx.strokeStyle = '#4f0816';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, card.width - 16, card.height - 16);

  ctx.drawImage(gardenCanvas, pad, pad, artW, artH);
  ctx.strokeStyle = '#5c5530';
  ctx.lineWidth = 4;
  ctx.strokeRect(pad - 2, pad - 2, artW + 4, artH + 4);

  const textY = pad + artH + 34;
  ctx.fillStyle = '#4f0816';
  ctx.font = 'bold 24px "Silkscreen", monospace';
  ctx.fillText('POLLEN', pad, textY);

  ctx.fillStyle = '#5c5530';
  ctx.font = '16px "Silkscreen", monospace';
  const namesLine =
    memberNames.length === 2
      ? `${memberNames[0]} & ${memberNames[1]}`
      : memberNames[0] || 'Our Garden';
  ctx.fillText(`${namesLine}  ·  ${plantName} (${stageLabel})`, pad, textY + 34);
  ctx.fillText(`${points} growth pts  ·  ${streak} day shared streak`, pad, textY + 60);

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
