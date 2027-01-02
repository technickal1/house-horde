// Moving a face into the ring: photos.html (everybody's faces) and controller.html (your own) both use it.
(() => {
  /** A photo somebody picked, opened at a sensible size so a big one doesn't fill the phone's memory. */
  window.ttPhoto = async file => {
    const u = URL.createObjectURL(file); try { const im = new Image(); im.src = u; await im.decode(); const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.naturalWidth * k)); c.height = Math.max(1, Math.round(im.naturalHeight * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c; } finally { URL.revokeObjectURL(u); }
  };
  /** view: a 640 by 640 canvas; slider: a range from 0 to 100. Drag, pinch or slide. */
  window.ttCrop = (view, slider) => {
    let pic = null, x = 0, y = 0, z = 1, least = 1; const hands = new Map();
    const draw = () => { const c = view.getContext('2d'); c.fillStyle = '#dfe6ff'; c.fillRect(0, 0, 640, 640); if (pic) { x = Math.min(0, Math.max(640 - pic.width * z, x)); y = Math.min(0, Math.max(640 - pic.height * z, y)); c.drawImage(pic, x, y, pic.width * z, pic.height * z); } };
    const zoom = (k, cx = 320, cy = 320) => { const n = Math.min(least * 6, Math.max(least, k)); x = cx - (cx - x) * n / z; y = cy - (cy - y) * n / z; z = n; draw(); slider.value = Math.log(z / least) / Math.log(6) * 100; };
    slider.addEventListener('input', () => { const v = +slider.value; zoom(least * 6 ** (v / 100)); });
    const where = e => { const r = view.getBoundingClientRect(); return { x: (e.clientX - r.left) * 640 / r.width, y: (e.clientY - r.top) * 640 / r.height }; };
    view.addEventListener('pointerdown', e => { try { view.setPointerCapture(e.pointerId); } catch (x) {} hands.set(e.pointerId, where(e)); });
    view.addEventListener('pointermove', e => { const o = hands.get(e.pointerId); if (!o || !pic) return; const p = where(e), two = [...hands].find(([k]) => k !== e.pointerId); if (two) { const q = two[1], a = Math.hypot(o.x - q.x, o.y - q.y), b = Math.hypot(p.x - q.x, p.y - q.y); if (a > 5) zoom(z * b / a, (p.x + q.x) / 2, (p.y + q.y) / 2); x += (p.x - o.x) / 2; y += (p.y - o.y) / 2; } else { x += p.x - o.x; y += p.y - o.y; } hands.set(e.pointerId, p); draw(); });
    for (const k of ['pointerup', 'pointercancel']) view.addEventListener(k, e => hands.delete(e.pointerId));
    return {
      open(p) { pic = p; hands.clear(); if (!pic) return; least = z = 640 / Math.min(pic.width, pic.height); x = (640 - pic.width * z) / 2; y = (640 - pic.height * z) / 3; slider.value = 0; draw(); },
      /** What is in the ring, as the text of a small JPEG. */
      jpeg() { let img = ''; const c = document.createElement('canvas'); c.width = c.height = 320; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(view, 0, 0, 320, 320); for (let q = .85; q > .2; q -= .15) { img = c.toDataURL('image/jpeg', q).split(',')[1]; if (img.length <= 60000) break; } return img; },
    };
  };
})();
