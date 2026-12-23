(() => {
  const PHONE = '201034467018';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Order message: every WhatsApp link carries the current choice.
  const form = document.getElementById('pick'), msg = document.getElementById('msg');
  const boxes = [...form.querySelectorAll('input')];
  const save = v => { try { sessionStorage.setItem('viola', JSON.stringify(v)); } catch {} };
  const load = () => { try { return JSON.parse(sessionStorage.getItem('viola')) || []; } catch { return []; } };
  const write = () => {
    const picked = boxes.filter(b => b.checked).map(b => b.value);
    const text = picked.length
      ? `أهلًا فيولا، ده طلبي: ${picked.join('، ')}. ممكن أعرف السعر والتوصيل؟`
      : 'أهلًا فيولا، ممكن أعرف التركيبات المتاحة والأسعار والتوصيل؟';
    msg.textContent = text;
    document.querySelectorAll('[data-wa]').forEach(a => { a.href = `https://wa.me/${PHONE}?text=${encodeURIComponent(text)}`; });
    save(picked);
  };
  const old = load(); boxes.forEach(b => { b.checked = old.includes(b.value); });
  form.addEventListener('change', write);
  form.addEventListener('submit', e => e.preventDefault());
  write();

  // Aging drawing: three ingredients start in layers and end evenly mixed.
  const c = document.getElementById('blend'), g = c.getContext('2d');
  const range = document.getElementById('t'), state = document.getElementById('state');
  const colors = ['#e9c9a0', '#dfe4ee', '#4f78e8'];
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const L = 70, R = 570, T = 300, B = 800;
  const dots = Array.from({ length: 1500 }, (_, i) => {
    const k = i % 3, h = (B - T) / 3;
    return { k, r: 5 + rnd() * 6, x0: L + rnd() * (R - L), y0: T + k * h + rnd() * h, x1: L + rnd() * (R - L), y1: T + rnd() * (B - T), a: rnd() * 6.28, w: 30 + rnd() * 70 };
  });
  const glass = new Path2D(); glass.roundRect(50, 240, 540, 580, 90);
  const draw = v => {
    const e = v * v * (3 - 2 * v), swirl = Math.sin(Math.PI * e);
    g.clearRect(0, 0, 640, 860);
    g.save(); g.clip(glass);
    g.fillStyle = '#0d2464'; g.fillRect(50, 285, 540, 540);
    for (const d of dots) {
      g.fillStyle = colors[d.k]; g.beginPath();
      g.arc(d.x0 + (d.x1 - d.x0) * e + Math.cos(d.a + e * 5) * d.w * swirl, Math.max(296, d.y0 + (d.y1 - d.y0) * e + Math.sin(d.a + e * 5) * d.w * swirl), d.r, 0, 6.29); g.fill();
    }
    g.restore();
    g.lineWidth = 7; g.strokeStyle = '#dfe4ee'; g.stroke(glass);
    g.fillStyle = '#dfe4ee'; g.fillRect(205, 212, 230, 28);
    g.fillStyle = '#17358a'; g.beginPath(); g.roundRect(195, 20, 250, 192, 14); g.fill();
    state.value = v < .15 ? 'كل مكوّن لوحده' : v < .85 ? 'المكونات بتدخل في بعض' : 'المكونات اتمازجت';
  };
  let raf = 0;
  const stop = () => cancelAnimationFrame(raf);
  range.addEventListener('input', () => { stop(); played = true; draw(range.value / 100); });
  let played = reduce; draw(1);
  if (!reduce && 'IntersectionObserver' in window) {
    new IntersectionObserver((en, ob) => {
      if (!en[0].isIntersecting) return; ob.disconnect(); if (played) return; played = true;
      const s = performance.now();
      const step = n => { const v = Math.min(1, Math.max(0, (n - s - 500) / 3500)); range.value = v * 100; draw(v); if (v < 1) raf = requestAnimationFrame(step); };
      raf = requestAnimationFrame(step);
    }, { threshold: .5 }).observe(c);
  }
})();
