import { fillNotebook } from './sample.js';

fillNotebook(document.querySelector('.notebook'));

// Pointing at a choice, or at its paper, brings that paper to the front.
const main = document.querySelector('main');
for (const e of document.querySelectorAll('[data-paper]')) {
  const front = () => main.dataset.front = e.dataset.paper;
  e.addEventListener('pointerenter', front);
  e.addEventListener('focusin', front);
}

// The papers follow the cursor: a small tilt, the highlighter on the nearest topic, and the report tidied down to that height.
if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) {
  const papers = document.querySelector('.papers'), report = document.querySelector('.paper.report'), exam = document.querySelector('.paper.exam');
  const lines = document.getElementById('topics').children.length, now = { x: 0, y: 0, seam: 216 }, goal = { ...now };
  const limit = (n, low, high) => Math.min(high, Math.max(low, n));
  const gaps = [32, 92, 124, 146, 168, 190, 216, 252, 274, 296, 318, 344, 370, 392, 414, 440]; // between the report's lines, from the heights in home.css
  let running = false;
  const step = () => {
    let moving = false;
    for (const k in now) { const gap = goal[k] - now[k]; if (Math.abs(gap) > (k === 'seam' ? .5 : .002)) { now[k] += gap * .14; moving = true; } else now[k] = goal[k]; }
    papers.style.transform = `rotateX(${-now.y * 5}deg) rotateY(${now.x * 7}deg)`;
    report.style.setProperty('--seam', `${now.seam}px`);
    running = moving;
    if (moving) requestAnimationFrame(step);
  };
  addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const desk = papers.getBoundingClientRect();
    goal.x = limit((e.clientX - desk.left - desk.width / 2) / innerWidth * 2, -1, 1);
    goal.y = limit((e.clientY / innerHeight - .5) * 2, -1, 1);
    const down = e.clientY - report.getBoundingClientRect().top;
    goal.seam = gaps.reduce((a, b) => Math.abs(b - down) < Math.abs(a - down) ? b : a);
    const line = limit(Math.floor((e.clientY - exam.getBoundingClientRect().top - 56) / 40), 0, lines - 1);
    exam.style.setProperty('--line', line);
    if (!running) { running = true; requestAnimationFrame(step); }
  });
}
