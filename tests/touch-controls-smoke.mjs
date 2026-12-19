import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { InputManager } from '../src/core/InputManager.js';
import { Player25D } from '../src/entities/Player25D.js';

class FakeElement {
  constructor(dataset = {}, rect = null) {
    this.dataset = dataset;
    this.rect = rect;
    this.style = {};
    this.listeners = new Map();
    this.children = new Map();
    this.classes = new Set();
    this.classList = {
      add: (name) => this.classes.add(name),
      remove: (name) => this.classes.delete(name),
      contains: (name) => this.classes.has(name),
      toggle: (name, force) => {
        if (force ?? !this.classes.has(name)) this.classes.add(name);
        else this.classes.delete(name);
      }
    };
  }

  addEventListener(type, handler) {
    const listeners = this.listeners.get(type) ?? [];
    listeners.push(handler);
    this.listeners.set(type, listeners);
  }

  dispatch(type, event) {
    for (const handler of this.listeners.get(type) ?? []) handler(event);
  }

  querySelector(selector) {
    return this.children.get(selector) ?? null;
  }

  querySelectorAll(selector) {
    return selector === '[data-control]' ? this.buttons ?? [] : [];
  }

  getBoundingClientRect() {
    return this.rect;
  }

  setPointerCapture(pointerId) {
    this.capturedPointer = pointerId;
  }
}

class FakeWindow extends FakeElement {
  matchMedia() {
    return { matches: true };
  }
}

const fakeWindow = new FakeWindow();
globalThis.window = fakeWindow;
globalThis.document = new FakeElement();
Object.defineProperty(globalThis, 'navigator', {
  configurable: true,
  value: { maxTouchPoints: 1 }
});

const joystick = new FakeElement({}, { left: 10, top: 20, width: 100, height: 100 });
const thumb = new FakeElement();
const actionButton = new FakeElement({ control: 'attack' });
const root = new FakeElement();
joystick.children.set('[data-joystick-thumb]', thumb);
root.children.set('[data-joystick]', joystick);
root.buttons = [actionButton];
const input = new InputManager({ touchRoot: root });
const pointerEvent = (pointerId, clientX, clientY) => ({
  pointerId,
  clientX,
  clientY,
  preventDefault() {}
});

assert.equal(root.classList.contains('active'), true, 'touch controls activate on coarse pointers');
joystick.dispatch('pointerdown', pointerEvent(1, 60, 70));
assert.equal(joystick.capturedPointer, 1, 'joystick captures its active pointer');
joystick.dispatch('pointermove', pointerEvent(1, 94, 70));
let vector = input.getMovementVector();
assert.ok(vector.x > 0.99 && Math.abs(vector.y) < 0.01, 'joystick gives full horizontal movement at its edge');
assert.match(thumb.style.transform, /translate\(34px, 0px\)/, 'thumb tracks the pointer within its travel range');

joystick.dispatch('pointermove', pointerEvent(1, 63, 70));
vector = input.getMovementVector();
assert.deepEqual(vector, { x: 0, y: 0 }, 'joystick dead zone prevents drift');

joystick.dispatch('pointermove', pointerEvent(1, 94, 36));
vector = input.getMovementVector();
assert.ok(Math.abs(Math.hypot(vector.x, vector.y) - 1) < 0.001, 'diagonal joystick movement is normalized');
joystick.dispatch('pointermove', pointerEvent(2, 60, 70));
assert.ok(input.getMovementVector().y < -0.5, 'a second pointer cannot steal the joystick');

actionButton.dispatch('pointerdown', {
  ...pointerEvent(2, 0, 0),
  preventDefault() {}
});
assert.equal(input.isDown('KeyJ'), true, 'action buttons work independently during joystick input');
assert.equal(input.isPressed('KeyJ'), true);

fakeWindow.dispatch('pointercancel', pointerEvent(1, 94, 36));
assert.deepEqual(input.getMovementVector(), { x: 0, y: 0 }, 'pointer cancellation releases joystick movement');
assert.equal(joystick.classList.contains('is-active'), false);
fakeWindow.dispatch('pointerup', pointerEvent(2, 0, 0));
assert.equal(input.isDown('KeyJ'), false, 'action buttons release on pointerup');

joystick.dispatch('pointerdown', pointerEvent(3, 60, 70));
joystick.dispatch('pointermove', pointerEvent(3, 94, 70));
input.clear();
assert.deepEqual(input.getMovementVector(), { x: 0, y: 0 }, 'blur/clear stops held movement');

const saveState = {
  element: 'FIRE', stamina: 100, maxStamina: 100, hp: 100, maxHp: 100,
  level: 1, name: 'Test', atk: 1, gold: 0
};
const player = new Player25D(saveState);
const analogInput = Object.create(input);
analogInput.getMovementVector = () => ({ x: 1, y: -1 });
player.update(0.1, analogInput, 1920);
assert.ok(player.x > 140 && player.y < 185, 'player movement consumes joystick vectors');

const markup = await readFile(new URL('../index.html', import.meta.url), 'utf8');
assert.match(markup, /data-joystick/);
assert.match(markup, /data-control="skill"/);
assert.match(markup, /data-control="interact"/);
console.log('PASS analog joystick, dead zone, multitouch, pointer cancellation, action buttons and player movement');
