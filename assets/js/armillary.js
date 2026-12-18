(() => {
  const cover = document.querySelector('.frontispiece');
  const instrument = cover.querySelector('.armillary');
  const button = instrument.querySelector('.orbit-zoom');
  const papers = instrument.querySelectorAll('.orbit-paper');
  const dialog = document.querySelector('.orbit-dialog');
  const canvas = instrument.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const backdrop = cover.querySelector('.loggia');
  const pause = cover.querySelector('.motion-toggle');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const { sin, cos, PI } = Math;
  const tau = PI * 2;
  let visible = true, enlarged = false, paused = false, frame = 0, last = 0, time = 0;
  let hovering = false, focused = false;
  let x = 0, y = 0, targetX = 0, targetY = 0, scroll = 0;

  // Rotate a tilted circular orbit, then project it onto the cover.
  function orbit(radius, tilt, angle, speed, divisions) {
    const a = angle + time * speed + x * .42 + scroll * .65;
    const b = tilt + y * .32 + x * sin(angle) * .28;
    const ca = cos(a), sa = sin(a), cb = cos(b), sb = sin(b);
    function point(t, r = radius) {
      const u = r * cos(t), v = r * sin(t);
      return [u * ca - v * cb * sa, u * sa + v * cb * ca, v * sb];
    }
    return { point, divisions };
  }

  function sphere([cx, cy], radius) {
    const light = ctx.createRadialGradient(cx-radius*.34, cy-radius*.4, 0, cx, cy, radius);
    ['#fffce2','#ffde8b','#c68032','#51270f'].forEach((color,i) => light.addColorStop(i/3,color));
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.arc(cx,cy,radius,0,tau);
    ctx.fill();
  }

  function drawRing({ point, divisions }, front) {
    const start = front ? 0 : PI;
    const path = new Path2D();
    for (let i = 0; i <= 96; i++) {
      const [u,v] = point(start + i*PI/96);
      path.lineTo(u,v);
    }
    ctx.strokeStyle = '#462410ba';
    ctx.lineWidth = divisions ? 4 : 2;
    ctx.stroke(path);
    ctx.strokeStyle = brass;
    ctx.lineWidth = divisions ? 2.6 : 1;
    ctx.stroke(path);
    if (divisions) {
      ctx.beginPath();
      for (let i = 0; i < divisions; i++) {
        const t = start + i*PI/divisions;
        const [u,v] = point(t);
        ctx.moveTo(u,v);
        ctx.lineTo(u*(i%6 ? .973 : .93), v*(i%6 ? .973 : .93));
      }
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  instrument.hidden = pause.hidden = false;
  // Fixed drawing coordinates keep the engraving sharp during CSS zoom.
  canvas.width = canvas.height = Math.min(1100, Math.ceil(620 * devicePixelRatio));
  const scale = canvas.width / 480;
  ctx.setTransform(scale,0,0,scale,canvas.width/2,canvas.height/2);
  const brass = ctx.createLinearGradient(-180,-110,180,110);
  ['#b5752e','#ffefbe','#bc7b2d','#fff5c3','#d59843','#fff4cc'].forEach((c,i) => brass.addColorStop(i/5,c));
  const glow = ctx.createRadialGradient(0,0,0,0,0,90);
  glow.addColorStop(0,'#fff8bce0');
  glow.addColorStop(.3,'#ffc25877');
  glow.addColorStop(1,'#ffaf4000');

  function paint() {
    ctx.clearRect(-240,-240,480,480);
    ctx.save();
    ctx.scale(1+scroll*.12,1+scroll*.12);
    const rings = [
      orbit(198,.28,-.5,.045,108), orbit(186,1.21,.45,-.09,72),
      orbit(170,1.12,-.72,.11,0), orbit(149,.92,1.4,.16,0),
      orbit(119,1.27,-.38,-.18,36), orbit(87,.7,1,.22,0)
    ];
    for (const ring of rings) drawRing(ring,false);
    ctx.fillStyle = glow;
    ctx.fillRect(-90,-90,180,180);
    sphere([0,0],26);
    for (const ring of rings) drawRing(ring,true);
    ctx.restore();

    // Keep the targets evenly spaced on the outer ring so they never overlap.
    papers.forEach((paper,i) => {
      const [u,v] = rings[0].point(.5 + time*.065 + tau*i/papers.length);
      const factor = (1+scroll*.12)*100/480;
      paper.style.left = (50 + u*factor) + '%';
      paper.style.top = (50 + v*factor) + '%';
    });
  }

  function schedule() {
    if (!frame && visible && !document.hidden) frame = requestAnimationFrame(update);
  }
  function update(now) {
    frame = 0;
    const dt = Math.min((now-last)/1000,.05);
    last = now;
    if (!reduced.matches && (paused || dialog.open || focused || hovering)) return;
    if (!reduced.matches) {
      time += dt;
      x += (targetX-x)*(1-Math.exp(-5*dt));
      y += (targetY-y)*(1-Math.exp(-5*dt));
      const zoom = 1.025 + .1*scroll + .055*Math.exp(-time*1.4);
      backdrop.style.transform = `translate(${-x*.5}%,${-y*.5}%) scale(${zoom})`;
      schedule();
    } else {
      x = y = scroll = 0;
      backdrop.style.transform = '';
    }
    paint();
  }

  cover.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || reduced.matches) return;
    const box = cover.getBoundingClientRect();
    targetX = 2*(e.clientX-box.left)/box.width-1;
    targetY = 2*(e.clientY-box.top)/box.height-1;
  });
  cover.addEventListener('pointerleave', () => { targetX = targetY = 0; });
  function measure() {
    if (!visible || reduced.matches) return;
    const box = cover.getBoundingClientRect();
    scroll = Math.min(1,Math.max(0,-box.top/box.height));
  }
  function toggle() {
    enlarged = !enlarged;
    instrument.classList.toggle('enlarged',enlarged);
    button.setAttribute('aria-pressed',String(enlarged));
    button.querySelector('span').textContent = enlarged ? 'Zoom out' : 'Zoom in';
    schedule();
  }
  button.addEventListener('click',toggle);
  for (const paper of papers) {
    paper.addEventListener('pointerenter', e => { hovering = e.pointerType === 'mouse'; });
    paper.addEventListener('pointerleave', () => { hovering = false; schedule(); });
    paper.addEventListener('focus', () => { focused = paper.matches(':focus-visible'); });
    paper.addEventListener('blur', () => { focused = false; schedule(); });
    paper.addEventListener('click', () => {
      dialog.querySelector('div').replaceChildren(paper.nextElementSibling.content.cloneNode(true));
      dialog.showModal();
      dialog.scrollTop = 0;
    });
  }
  dialog.addEventListener('close', schedule);
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  });
  pause.addEventListener('click', () => {
    paused = !paused;
    pause.classList.toggle('paused',paused);
    pause.setAttribute('aria-label',paused ? 'Resume animation' : 'Pause animation');
    schedule();
  });
  button.addEventListener('keydown', e => { if (enlarged && e.key === 'Escape') toggle(); });
  window.addEventListener('scroll',measure,{passive:true});
  window.addEventListener('resize',measure);
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener('change',schedule);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    measure();
    schedule();
  }).observe(cover);
  paint();
  schedule();
})();
