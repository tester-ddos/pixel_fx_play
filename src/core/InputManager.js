export class InputManager {
  constructor({ touchRoot = null } = {}) {
    this.down = new Set();
    this.pressed = new Set();
    this.pointerActions = new Map();
    this.touchRoot = touchRoot;
    this.touchEnabled = Boolean(
      window.matchMedia?.('(pointer: coarse)').matches || navigator.maxTouchPoints > 0
    );

    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (!this.down.has(e.code)) this.pressed.add(e.code);
      this.down.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.down.delete(e.code);
    });
    window.addEventListener('blur', () => this.clear());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.clear();
    });

    this.touchRoot?.querySelectorAll('[data-control]').forEach((button) => {
      const action = button.dataset.control;
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        if (this.pointerActions.has(event.pointerId)) return;
        this.pointerActions.set(event.pointerId, action);
        this.pressed.add(this._keyForAction(action));
        this.down.add(this._keyForAction(action));
        button.classList.add('is-pressed');
        button.setPointerCapture?.(event.pointerId);
      });
      button.addEventListener('pointerup', (event) => this._endPointer(event));
      button.addEventListener('pointercancel', (event) => this._endPointer(event));
      button.addEventListener('lostpointercapture', (event) => this._endPointer(event));
    });

    window.addEventListener('pointerup', (event) => this._endPointer(event));
    window.addEventListener('pointercancel', (event) => this._endPointer(event));
    this.touchRoot?.classList.toggle('active', this.touchEnabled);
  }

  endFrame() {
    this.pressed.clear();
  }

  isDown(code) {
    return this.down.has(code);
  }

  isPressed(code) {
    return this.pressed.has(code);
  }

  isDownAny(...codes) {
    return codes.some((code) => this.isDown(code));
  }

  wasPressedAny(...codes) {
    return codes.some((code) => this.isPressed(code));
  }

  clear() {
    this.down.clear();
    this.pressed.clear();
    this.pointerActions.clear();
    this.touchRoot?.querySelectorAll('.is-pressed').forEach((button) => {
      button.classList.remove('is-pressed');
    });
  }

  _keyForAction(action) {
    return ({
      up: 'ArrowUp',
      down: 'ArrowDown',
      left: 'ArrowLeft',
      right: 'ArrowRight',
      jump: 'Space',
      attack: 'KeyJ',
      skill: 'KeyK',
      interact: 'KeyE',
      fish: 'KeyF',
      element: 'KeyQ',
      inventory: 'KeyI'
    })[action] ?? `Touch:${action}`;
  }

  _endPointer(event) {
    if (!this.pointerActions.has(event.pointerId)) return;
    const action = this.pointerActions.get(event.pointerId);
    this.pointerActions.delete(event.pointerId);
    const code = this._keyForAction(action);
    const stillHeld = [...this.pointerActions.values()].some((value) => this._keyForAction(value) === code);
    if (!stillHeld) {
      this.down.delete(code);
      this.touchRoot?.querySelector(`[data-control="${action}"]`)?.classList.remove('is-pressed');
    }
  }
}
