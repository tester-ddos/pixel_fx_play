export class DayNightSystem {
  constructor() {
    this.timeOfDay = 8.5; // 0.0 -> 24.0
    this.dayDurationSeconds = 120;
  }

  update(dt) {
    this.timeOfDay = (this.timeOfDay + dt * (24 / this.dayDurationSeconds)) % 24;
  }

  getFormattedTime() {
    const h = Math.floor(this.timeOfDay);
    const m = Math.floor((this.timeOfDay - h) * 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  getSkyState() {
    const t = this.timeOfDay;
    const isNight = t < 5.5 || t >= 19.0;
    const isDusk = (t >= 17.0 && t < 19.0) || (t >= 5.5 && t < 7.0);

    if (isNight) {
      return {
        phase: 'NIGHT',
        topColor: [0.03, 0.05, 0.11, 1],
        bottomColor: [0.07, 0.11, 0.22, 1],
        ambientDarkness: 0.68
      };
    }
    if (isDusk) {
      return {
        phase: 'DUSK/DAWN',
        topColor: [0.18, 0.16, 0.38, 1],
        bottomColor: [0.85, 0.38, 0.22, 1],
        ambientDarkness: 0.28
      };
    }
    return {
      phase: 'DAY',
      topColor: [0.11, 0.38, 0.72, 1],
      bottomColor: [0.45, 0.78, 0.96, 1],
      ambientDarkness: 0.0
    };
  }
}
