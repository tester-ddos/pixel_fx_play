import { PixelFXManager } from './engine/PixelFXManager.js';

const effects = [
  ['fire/torch', 'Fire · Torch'],
  ['water/ripples', 'Water · Ripples'],
  ['water/splash', 'Water · Splash'],
  ['lightning/spark-arc', 'Metal · Spark arc'],
  ['weather/falling-leaves', 'Wood · Falling leaves'],
  ['weather/fireflies', 'Night · Fireflies'],
  ['nature/leaf-storm', 'Nature · Leaf storm'],
  ['ui/achievement', 'UI · Achievement'],
  ['pickups/collect-burst', 'Pickup · Collect burst']
];

const root = document.querySelector('#gallery');
const cards = [];

for (const [id, label] of effects) {
  const figure = document.createElement('figure');
  const canvas = document.createElement('canvas');
  canvas.width = 480;
  canvas.height = 270;
  const caption = document.createElement('figcaption');
  caption.textContent = label;
  const note = document.createElement('small');
  note.textContent = id;
  caption.append(note);
  figure.append(canvas, caption);
  root.append(figure);
  const manager = new PixelFXManager({ quality: 'HIGH' });
  await manager.spawn(id, {
    id: `gallery-${id}`,
    x: 240,
    y: 140,
    layer: 'front',
    seed: 41 + cards.length,
    priority: 1
  });
  cards.push({ id, canvas, manager });
}

let previous = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - previous) / 1000);
  previous = now;
  for (const { id, canvas, manager } of cards) {
    manager.update(dt);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (!manager.getActiveCount()) {
      manager.spawn(id, { id: `gallery-${id}`, x: 240, y: 140, seed: 41, priority: 1 });
    }
    manager.render({ ctx }, { x: 0, y: 0 }, 'front');
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
