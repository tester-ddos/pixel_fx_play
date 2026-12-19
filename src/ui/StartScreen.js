import { CHARACTER_CATALOG } from '../data/CharacterCatalog.js';

const QUALITY_OPTIONS = ['LOW', 'MEDIUM', 'HIGH', 'ULTRA'];

export class StartScreen {
  constructor({ root, selectedCharacter = 'traveler', settings = {}, onStart, onSettings = () => {} }) {
    if (!root) throw new Error('StartScreen requires a root element.');
    this.root = root;
    this.selectedCharacter = CHARACTER_CATALOG.some(({ id }) => id === selectedCharacter)
      ? selectedCharacter
      : CHARACTER_CATALOG[0].id;
    this.settings = { muted: false, quality: 'HIGH', ...settings };
    if (!QUALITY_OPTIONS.includes(this.settings.quality)) this.settings.quality = 'HIGH';
    this.onStart = onStart;
    this.onSettings = onSettings;
    this.screen = 'home';
    this.container = root.closest('#game-container');
    root.addEventListener('click', (event) => this._handleClick(event));
    this.render();
  }

  render() {
    const body = {
      home: this._homeMarkup(),
      characters: this._charactersMarkup(),
      information: this._informationMarkup(),
      settings: this._settingsMarkup()
    }[this.screen];
    this.root.innerHTML = `
      <section class="start-screen" aria-label="Màn hình chính Elemental Chronicles">
        <div class="menu-glow menu-glow-one"></div>
        <div class="menu-glow menu-glow-two"></div>
        <div class="menu-frame">
          <header class="menu-brand">
            <span class="menu-kicker">HÀNH TRÌNH BẮT ĐẦU</span>
            <h1>ELEMENTAL<br><em>CHRONICLES</em></h1>
            <p>Biên niên sử nguyên tố · 2.5D</p>
          </header>
          <main class="menu-content">${body}</main>
          <footer class="menu-footer">LƯU CỤC BỘ · KHÔNG CẦN KẾT NỐI MẠNG</footer>
        </div>
      </section>`;
  }

  _homeMarkup() {
    return `
      <div class="menu-copy">
        <span class="menu-chip">MỘC · HỎA · THỦY · LÔI</span>
        <h2>Thế giới đang chờ bạn</h2>
        <p>Khám phá vùng đất nguyên tố, gặp gỡ dân làng và viết nên hành trình của riêng mình.</p>
      </div>
      <nav class="menu-actions" aria-label="Menu chính">
        <button class="menu-button menu-button-primary" data-action="open-characters">BẮT ĐẦU <span>→</span></button>
        <button class="menu-button" data-action="open-information">THÔNG TIN</button>
        <button class="menu-button" data-action="open-settings">CÀI ĐẶT</button>
      </nav>`;
  }

  _charactersMarkup() {
    const cards = CHARACTER_CATALOG.map((character) => {
      const selected = character.id === this.selectedCharacter;
      return `
        <button class="character-card${selected ? ' is-selected' : ''}" data-action="select-character"
          data-character="${character.id}" aria-pressed="${selected}">
          <span class="character-card-title">${character.name} <small>${character.title}</small></span>
          <span role="img" aria-label="Nhân vật ${character.name}"
            class="character-preview ${character.id === 'wayfarer_female' ? 'character-preview--female' : 'character-preview--traveler'}"></span>
          <span class="character-description">${character.description}</span>
          <span class="character-skill"><b>${character.skillName}</b><small>${character.skillHint}</small></span>
        </button>`;
    }).join('');
    return `
      <div class="menu-subheading">
        <button class="menu-back" data-action="back" aria-label="Quay lại">←</button>
        <div><h2>Chọn nhân vật</h2><p>Mỗi nhân vật có phong cách kỹ năng riêng.</p></div>
      </div>
      <div class="character-grid">${cards}</div>
      <button class="menu-button menu-button-primary menu-start" data-action="start-game">VÀO THẾ GIỚI <span>→</span></button>`;
  }

  _informationMarkup() {
    return `
      <div class="menu-subheading">
        <button class="menu-back" data-action="back" aria-label="Quay lại">←</button>
        <div><h2>Thông tin cuộc phiêu lưu</h2><p>Điều khiển và mục tiêu trong bản chơi hiện tại.</p></div>
      </div>
      <div class="information-grid">
        <section><h3>ĐIỀU KHIỂN</h3><p><b>WASD / Joystick</b> Di chuyển · <b>Shift</b> Chạy · <b>Space</b> Nhảy</p>
          <p><b>J</b> Đánh combo · <b>K</b> Kỹ năng · <b>Q</b> Đổi nguyên tố</p>
          <p><b>E</b> Tương tác · <b>F</b> Câu cá · <b>I</b> Túi đồ</p></section>
        <section><h3>THẾ GIỚI</h3><p>Gặp Trưởng Lão Sol, Thợ Rèn Vulcan, Ngư Dân Kai và Đấu Sĩ Lyra.</p>
          <p>Thu thập tài nguyên, hoàn thành nhiệm vụ và khám phá cổng hầm ngục.</p></section>
      </div>`;
  }

  _settingsMarkup() {
    const qualities = QUALITY_OPTIONS.map((quality) => `
      <button class="quality-button${quality === this.settings.quality ? ' is-selected' : ''}"
        data-action="set-quality" data-quality="${quality}" aria-pressed="${quality === this.settings.quality}">
        ${quality}
      </button>`).join('');
    return `
      <div class="menu-subheading">
        <button class="menu-back" data-action="back" aria-label="Quay lại">←</button>
        <div><h2>Cài đặt</h2><p>Thiết lập được lưu trên thiết bị này.</p></div>
      </div>
      <div class="settings-list">
        <div class="settings-row"><div><b>Âm thanh</b><small>Âm hiệu chiến đấu và tương tác</small></div>
          <button class="menu-button settings-toggle" data-action="toggle-audio">${this.settings.muted ? 'ĐANG TẮT' : 'ĐANG BẬT'}</button></div>
        <div class="settings-row settings-quality"><div><b>Chất lượng hiệu ứng</b><small>Giảm mức này trên điện thoại cấu hình thấp</small></div>
          <div class="quality-options">${qualities}</div></div>
      </div>`;
  }

  _handleClick(event) {
    const button = event.target.closest('button[data-action]');
    if (!button || !this.root.contains(button)) return;
    const { action } = button.dataset;
    if (action === 'open-characters') this.screen = 'characters';
    else if (action === 'open-information') this.screen = 'information';
    else if (action === 'open-settings') this.screen = 'settings';
    else if (action === 'back') this.screen = 'home';
    else if (action === 'select-character') {
      if (!CHARACTER_CATALOG.some(({ id }) => id === button.dataset.character)) return;
      this.selectedCharacter = button.dataset.character;
    } else if (action === 'toggle-audio') {
      this.settings.muted = !this.settings.muted;
      this.onSettings({ ...this.settings });
    } else if (action === 'set-quality') {
      if (!QUALITY_OPTIONS.includes(button.dataset.quality)) return;
      this.settings.quality = button.dataset.quality;
      this.onSettings({ ...this.settings });
    } else if (action === 'start-game') {
      this.onStart?.(this.selectedCharacter);
      this.root.hidden = true;
      this.container?.classList.add('is-playing');
      return;
    }
    this.render();
  }
}
