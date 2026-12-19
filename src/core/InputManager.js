export class InputManager {
  constructor({ touchRoot = null } = {}) {
    this.down = new Set();
    this.pressed = new Set();
    this.pointerActions = new Map();
    this.touchRoot = touchRoot;
    this.joystick = touchRoot?.querySelector('[data-joystick]') ?? null;
    this.joystickThumb = this.joystick?.querySelector('[data-joystick-thumb]') ?? null;
    this.joystickPointerId = null;
    this.joystickAxes = { x: 0, y: 0 };
    this.joystickDeadZone = 0.16;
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

    this.joystick?.addEventListener('pointerdown', (event) => this._startJoystick(event));
    this.joystick?.addEventListener('pointermove', (event) => this._moveJoystick(event));
    this.joystick?.addEventListener('pointerup', (event) => this._endPointer(event));
    this.joystick?.addEventListener('pointercancel', (event) => this._endPointer(event));
    this.joystick?.addEventListener('lostpointercapture', (event) => this._endPointer(event));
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

  getMovementVector() {
    let x = this.joystickAxes.x;
    let y = this.joystickAxes.y;
    if (this.isDownAny('KeyA', 'ArrowLeft')) x -= 1;
    if (this.isDownAny('KeyD', 'ArrowRight')) x += 1;
    if (this.isDownAny('KeyW', 'ArrowUp')) y -= 1;
    if (this.isDownAny('KeyS', 'ArrowDown')) y += 1;
    const magnitude = Math.hypot(x, y);
    if (magnitude > 1) {
      x /= magnitude;
      y /= magnitude;
    }
    return { x, y };
  }

  clear() {
    this.down.clear();
    this.pressed.clear();
    this.pointerActions.clear();
    this.joystickPointerId = null;
    this.joystickAxes.x = 0;
    this.joystickAxes.y = 0;
    this._positionJoystickThumb(0, 0);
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

  _startJoystick(event) {
    if (this.joystickPointerId !== null) return;
    event.preventDefault();
    this.joystickPointerId = event.pointerId;
    this.joystick.classList.add('is-active');
    this.joystick.setPointerCapture?.(event.pointerId);
    this._updateJoystick(event);
  }

  _moveJoystick(event) {
    if (event.pointerId !== this.joystickPointerId) return;
    event.preventDefault();
    this._updateJoystick(event);
  }

  _updateJoystick(event) {
    const rect = this.joystick.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const maxTravel = Math.max(1, Math.min(rect.width, rect.height) * 0.34);
    const x = (event.clientX - centerX) / maxTravel;
    const y = (event.clientY - centerY) / maxTravel;
    const magnitude = Math.hypot(x, y);
    const clampedMagnitude = Math.min(1, magnitude);
    const directionX = magnitude > 0 ? x / magnitude : 0;
    const directionY = magnitude > 0 ? y / magnitude : 0;
    if (clampedMagnitude <= this.joystickDeadZone) {
      this.joystickAxes.x = 0;
      this.joystickAxes.y = 0;
    } else {
      const outputMagnitude = (clampedMagnitude - this.joystickDeadZone) / (1 - this.joystickDeadZone);
      this.joystickAxes.x = directionX * outputMagnitude;
      this.joystickAxes.y = directionY * outputMagnitude;
    }
    this._positionJoystickThumb(
      directionX * clampedMagnitude,
      directionY * clampedMagnitude,
      maxTravel
    );
  }

  _positionJoystickThumb(x, y, maxTravel = 0) {
    if (!this.joystickThumb) return;
    const rect = this.joystick?.getBoundingClientRect();
    const travel = maxTravel || Math.max(1, Math.min(rect?.width || 1, rect?.height || 1) * 0.34);
    this.joystickThumb.style.transform = `translate(${Math.round(x * travel)}px, ${Math.round(y * travel)}px)`;
  }

  _endPointer(event) {
    if (event.pointerId === this.joystickPointerId) {
      this.joystickPointerId = null;
      this.joystickAxes.x = 0;
      this.joystickAxes.y = 0;
      this.joystick?.classList.remove('is-active');
      this._positionJoystickThumb(0, 0);
    }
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
