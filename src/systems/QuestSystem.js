/**
 * Hệ thống Nhiệm Vụ & Hội Thoại NPC
 */
export class QuestSystem {
  constructor(events) {
    this.events = events;
    this.quests = [
      { id: 'q_gather_1', title: 'Giúp Trưởng Lão: thu thập tài nguyên hoặc hạ quái', target: 2, reward: { gold: 120, xp: 80 } },
      { id: 'q_forge_1', title: 'Rèn một món trang bị tại lò của Vulcan', target: 1, reward: { gold: 80, xp: 60 } },
      { id: 'q_fish_1', title: 'Câu một con cá cho Ngư Dân Kai', target: 1, reward: { gold: 70, xp: 45 } },
      { id: 'q_arena_1', title: 'Đánh bại đối thủ của Lyra', target: 1, reward: { gold: 100, xp: 75 } }
    ];
    this.events.on('enemy:killed', (enemy) => this.advanceProgress('enemy', enemy));
    this.events.on('resource:gathered', (resource) => this.advanceProgress('gather', resource));
    this.events.on('fish:caught', (fish) => this.advanceProgress('fish', fish));
    this.events.on('equipment:crafted', (kind) => this.advanceProgress('craft', kind));
  }

  init(saveState) {
    this.saveState = saveState;
  }

  advanceProgress(action = 1, payload = null) {
    if (!this.saveState) return;
    const q = this.saveState.quests;
    if (typeof action === 'number') {
      q.progress += action;
      this._completeIfReady();
      return;
    }
    const active = this.quests.find((quest) => quest.id === q.activeId);
    if (!active || q.completed.includes(active.id)) return;
    const allowed = {
      q_gather_1: ['enemy', 'gather'],
      q_forge_1: ['craft'],
      q_fish_1: ['fish'],
      q_arena_1: ['enemy']
    }[active.id];
    if (!allowed?.includes(action)) return;
    if (active.id === 'q_arena_1' && payloadEnemyTier(payload) !== 'pvp_bot') return;
    q.progress += 1;
    this._completeIfReady();
  }

  _completeIfReady() {
    const q = this.saveState.quests;
    const quest = this.quests.find((item) => item.id === q.activeId);
    if (!quest || q.progress < quest.target || q.completed.includes(quest.id)) return;
    q.completed.push(quest.id);
    this.saveState.gold += quest.reward.gold;
    this.saveState.xp += quest.reward.xp;
    q.activeId = this.quests.find((item) => !q.completed.includes(item.id))?.id ?? null;
    q.progress = 0;
    this.events.emit('quest:completed', quest);
  }

  interactNPC(player, npc, craftingSystem, arenaSystem, enemies) {
    const activeId = player.saveState.quests.activeId;
    if (npc.role === 'CRAFT') {
      if (activeId === 'q_forge_1') craftingSystem.craftWeaponUpgrade(player);
      else if (player.saveState.inventory.ore >= 2 && player.saveState.inventory.crystal >= 1) {
        craftingSystem.craftArmorUpgrade(player);
      } else {
        craftingSystem.craftWeaponUpgrade(player);
      }
      player.say(`${npc.name}: ${player.chatBubble}`);
    } else if (npc.role === 'PVP') {
      arenaSystem.spawnPvpDuelBot(player, enemies);
      player.say(`${npc.name}: Đối thủ đã vào đấu trường!`);
    } else if (npc.role === 'FISHING') {
      player.say(`${npc.name}: Đứng tại bến hồ, nhấn [F] rồi [SPACE] đúng lúc!`);
    } else if (npc.role === 'QUEST') {
      if (activeId === 'q_gather_1') player.say(`${npc.name}: Hãy hạ hai quái hoặc khai thác hai nút tài nguyên.`);
      else if (activeId) player.say(`${npc.name}: Tốt lắm! Hãy tìm người dân có dấu nhiệm vụ tiếp theo.`);
      else player.say(`${npc.name}: Hành trình đã hoàn thành. Cổng Hư Không vẫn còn thử thách.`);
    }
  }
}

function payloadEnemyTier(enemy) { return enemy?.tier; }
