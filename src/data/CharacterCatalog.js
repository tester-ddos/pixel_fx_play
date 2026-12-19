export const CHARACTER_CATALOG = Object.freeze([
  Object.freeze({
    id: 'traveler',
    name: 'Kael',
    title: 'Kỵ sĩ nguyên tố',
    spriteId: 'player.traveler',
    description: 'Chiến binh cân bằng, đổi linh hoạt giữa bốn nguyên tố.',
    skillName: 'Kỹ năng nguyên tố',
    skillHint: 'K · tiêu hao 25 thể lực',
    skillMultiplier: 2.1
  }),
  Object.freeze({
    id: 'wayfarer_female',
    name: 'Mira',
    title: 'Nữ pháp sư lữ hành',
    spriteId: 'player.wayfarer_female',
    description: 'Nữ pháp sư cơ động, tập trung sức mạnh vào đòn kỹ năng.',
    skillName: 'Tinh Vũ',
    skillHint: 'K · tiêu hao 25 thể lực',
    skillMultiplier: 2.35
  })
]);

export function getCharacter(characterId) {
  return CHARACTER_CATALOG.find((character) => character.id === characterId)
    ?? CHARACTER_CATALOG[0];
}
