// Render the original figures on paper without changing the downloadable artwork.
(() => {
  function clearWhite(img) {
    const w = img.naturalWidth;
    const h = img.naturalHeight;
    if (!w || !h || w * h > 4000000 || new URL(img.src).origin !== location.origin) return;

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, 0, 0);
    const frame = ctx.getImageData(0, 0, w, h);
    const pixels = frame.data;

    // Diagram lines enclose white panels, so inspect the entire image.
    // Feather near-white antialiasing and remove the white matte from its RGB.
    let changed = false;
    for (let i = 0; i < pixels.length; i += 4) {
      if (!pixels[i + 3]) continue;
      const min = Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
      if (min <= 230) continue;
      const opacity = Math.max(0, (248 - min) / 18);
      pixels[i + 3] *= opacity;
      if (opacity) {
        for (let c = i; c < i + 3; c++) {
          pixels[c] = 255 - (255 - pixels[c]) / opacity;
        }
      }
      changed = true;
    }
    if (!changed) return;
    ctx.putImageData(frame, 0, 0);
    canvas.toBlob(blob => {
      if (blob) img.src = URL.createObjectURL(blob);
    });
  }

  document.querySelectorAll('.publication-card__thumb img, .publication-figure, .experience-logo img').forEach(img => {
    if (img.complete) clearWhite(img);
    else img.addEventListener('load', () => clearWhite(img), { once: true });
  });
})();
