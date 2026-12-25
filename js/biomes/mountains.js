function createMountainLayer({
  seed,
  z,
  peakSpacing,
  maxHeight,
  color,
  sharpPeaks,
  rimAlpha = 0,
  snowColor = null,
  lightChance = 0,
}) {
  function heightAt(x) {
    let value = layeredNoise(x / peakSpacing, seed, 5);
    // Flipping the bottom half of the noise upwards turns round hilltops
    // into sharp peaks.
    if (sharpPeaks) value = 1 - Math.abs(value * 2 - 1);
    return maxHeight * (0.12 + 0.88 * value);
  }

  const fill = hazed(color, z);
  const haze = hazeAt(z);
  let snowFill = null;
  if (snowColor) snowFill = hazed(snowColor, z);

  return {
    z,
    draw() {
      const scale = scaleAt(z);
      const baseY = groundYAt(z);

      const outline = [];
      for (let screenX = -6; screenX <= window.innerWidth + 6; screenX += 6) {
        const x = worldXAt(screenX, z);
        const height = heightAt(x);
        outline.push({ screenX, x, height, y: baseY - height * scale });
      }
      const first = outline[0];
      const last = outline[outline.length - 1];

      function traceRange() {
        ctx.beginPath();
        ctx.moveTo(first.screenX, baseY + 1);
        for (const point of outline) ctx.lineTo(point.screenX, point.y);
        ctx.lineTo(last.screenX, baseY + 1);
        ctx.closePath();
      }

      ctx.fillStyle = fill;
      traceRange();
      ctx.fill();

      // Snow hangs from the crest: deepest under the high peaks, thinning
      // to nothing at the snow line, with a ragged lower edge where it lies
      // in the gullies.
      if (snowFill) {
        const snowLine = maxHeight * 0.42;
        ctx.fillStyle = snowFill;
        ctx.beginPath();
        ctx.moveTo(first.screenX, first.y);
        for (const point of outline) ctx.lineTo(point.screenX, point.y);
        for (const point of [...outline].reverse()) {
          const above = Math.max(0, point.height - snowLine);
          const gully = layeredNoise((point.x / peakSpacing) * 9, seed + 3, 3);
          ctx.lineTo(point.screenX, point.y + above * (0.2 + gully * 0.75) * scale);
        }
        ctx.closePath();
        ctx.fill();
      }

      // The moon is on the right, so only slopes facing right catch its light.
      if (rimAlpha > 0) {
        ctx.strokeStyle = `rgba(130, 150, 230, ${rimAlpha * (1 - haze)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let i = 1; i < outline.length; i++) {
          const from = outline[i - 1];
          const to = outline[i];
          const facesRight = to.y > from.y;
          if (facesRight) {
            ctx.moveTo(from.screenX, from.y);
            ctx.lineTo(to.screenX, to.y);
          }
        }
        ctx.stroke();
      }

      if (lightChance > 0) {
        ctx.fillStyle = "#c98f4a";
        forEachSlot(z, 40, 0, (index, x) => {
          const random = seededRandom(seed, index);
          if (random() > lightChance) return;
          const lightX = x + random() * 40;
          const lightHeight = heightAt(lightX) * (0.1 + random() * 0.4);
          const brightness = 0.4 + random() * 0.5;
          const lightY = baseY - lightHeight * scale;
          ctx.globalAlpha = brightness * (1 - haze * 0.7);
          ctx.fillRect(screenXAt(lightX, z), lightY, 2, 2);
          ctx.globalAlpha = 1;
          drawGlow(screenXAt(lightX, z) + 1, lightY + 1, 7, warmLight, brightness * 0.5);
        });
      }
    },
  };
}

function createMountainLayers(seed) {
  const snowing = activeWeather === "snow";
  const farRange = createMountainLayer({
    seed: seed + 1,
    z: 2000,
    peakSpacing: 1100,
    maxHeight: 1600,
    color: "#0e1130",
    sharpPeaks: true,
    rimAlpha: 0.22,
    snowColor: snowing ? "#8d97c8" : null,
  });
  const middleRange = createMountainLayer({
    seed: seed + 2,
    z: 1100,
    peakSpacing: 600,
    maxHeight: 700,
    color: "#0a0d24",
    sharpPeaks: true,
    rimAlpha: 0.14,
    snowColor: snowing ? "#5d679c" : null,
  });
  const foothills = createMountainLayer({
    seed: seed + 3,
    z: 350,
    peakSpacing: 180,
    maxHeight: 110,
    color: "#070a1a",
    sharpPeaks: false,
    lightChance: 0.3,
  });
  // Pines on the lower slopes, and a few scattered near the line.
  const slopeForest = createTreeRow({ seed: seed + 4, z: 220, spacing: 6, minHeight: 10, heightRange: 8, color: "#0a0d20", gapChance: 0.45, edgeAlpha: 0.12 });
  const nearPines = createTreeRow({ seed: seed + 5, z: 45, spacing: 7, minHeight: 9, heightRange: 10, color: "#06070e", gapChance: 0.75, edgeAlpha: 0.25 });
  return [farRange, middleRange, foothills, slopeForest, nearPines];
}
