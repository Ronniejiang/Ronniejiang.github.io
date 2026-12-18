// Render the original figures on paper without changing the downloadable artwork.
(() => {
  function clearMargin(img) {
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

    // Flood from all four edges, leaving enclosed labels and white panels intact.
    const queue = new Uint32Array(w * h);
    const seen = new Uint8Array(w * h);
    let end = 0;
    let changed = false;
    function visit(index) {
      if (seen[index]) return;
      seen[index] = 1;
      const i = index * 4;
      if (pixels[i + 3]) {
        if (Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) < 248) return;
        pixels[i + 3] = 0;
        changed = true;
      }
      queue[end++] = index;
    }
    for (let x = 0; x < w; x++) {
      visit(x);
      visit((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      visit(y * w);
      visit(y * w + w - 1);
    }
    for (let n = 0; n < end; n++) {
      const i = queue[n];
      if (i % w) visit(i - 1);
      if (i % w !== w - 1) visit(i + 1);
      if (i >= w) visit(i - w);
      if (i < w * (h - 1)) visit(i + w);
    }
    if (!changed) return;
    ctx.putImageData(frame, 0, 0);
    canvas.toBlob(blob => {
      if (blob) img.src = URL.createObjectURL(blob);
    });
  }

  document.querySelectorAll('.publication-card__thumb img, .experience-logo img').forEach(img => {
    if (img.complete) clearMargin(img);
    else img.addEventListener('load', () => clearMargin(img), { once: true });
  });
})();
