// Card ke upar mouse/finger le jao to card 3D mein jhukta hai
// aur ek roshni cursor ke saath chalti hai.
// "event delegation" use kiya hai, isliye naye bane cards par bhi kaam karta hai.

document.addEventListener('pointermove', (e) => {
  // Cursor ke neeche jo .tilt element hai wo dhundo
  const el = e.target.closest && e.target.closest('.tilt');

  // Baaki sab cards ko seedha kar do
  document.querySelectorAll('.tilt.on').forEach((x) => {
    if (x !== el) {
      x.style.transform = '';
      x.classList.remove('on');
    }
  });

  if (!el) return;

  // Cursor card ke andar kahan hai (0 se 1 ke beech)
  const rect = el.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width;
  const y = (e.clientY - rect.top) / rect.height;

  el.classList.add('on');

  // Roshni ki position (CSS variables)
  el.style.setProperty('--mx', x * 100 + '%');
  el.style.setProperty('--my', y * 100 + '%');

  // Card ko jhukao (rotate) aur thoda aage lao (translateZ)
  el.style.transform =
    `rotateX(${(0.5 - y) * 9}deg) ` +
    `rotateY(${(x - 0.5) * 9}deg) ` +
    `translateZ(24px)`;
});