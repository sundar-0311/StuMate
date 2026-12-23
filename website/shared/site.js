// Theme buttons and small cursor reactions for every page.
// The theme buttons in the top bar of every page. The saved name is older than StuMate and is kept so nobody loses their choice.
const KEY = 'syllabus-tracker-mode', box = document.getElementById('mode'), mode = localStorage.getItem(KEY) ?? '';
box.querySelectorAll('input').forEach(i => i.checked = i.value === mode);
box.onchange = e => {
  document.documentElement.style.colorScheme = e.target.value;
  localStorage.setItem(KEY, e.target.value);
};

// The line under the tool names moves to the one being pointed at, then back to the current page.
const nav = document.querySelector('#site nav'), here = nav.querySelector('[aria-current]');
const point = a => {
  nav.style.setProperty('--on', a ? 1 : 0);
  if (a) { nav.style.setProperty('--x', `${a.offsetLeft}px`); nav.style.setProperty('--w', a.offsetWidth); }
};
const rest = () => point(nav.querySelector(':focus-visible') ?? here);
for (const a of nav.children) { a.onpointerenter = a.onfocus = () => point(a); a.onblur = rest; }
nav.onpointerleave = rest;
document.fonts.ready.then(() => { rest(); nav.classList.add('live'); });
addEventListener('resize', rest);

// The icon in an upload box leans towards the cursor.
if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) for (const box of document.querySelectorAll('.drop')) {
  const icon = box.querySelector('.icon');
  box.addEventListener('pointermove', e => {
    const r = box.getBoundingClientRect();
    icon.style.translate = `${((e.clientX - r.left) / r.width - .5) * 16}px ${((e.clientY - r.top) / r.height - .5) * 10}px`;
  });
  box.addEventListener('pointerleave', () => icon.style.translate = '');
}
