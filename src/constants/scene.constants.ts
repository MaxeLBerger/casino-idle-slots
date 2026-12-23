/**
 * Raumbilder im Kopf der Nebenscreens (gebaut von `scripts/build-scenes.py`).
 * `focus` ist die `object-position`: welcher Teil sichtbar bleibt, wenn der Kopf flacher oder
 * schmaler ist als das Bild.
 */
export const SCENES = {
  workshop: { image: '/assets/scenes/workshop.webp', focus: '42% 68%' },
  achievements: { image: '/assets/scenes/achievements.webp', focus: '0% 42%' },
  shop: { image: '/assets/scenes/shop.webp', focus: '58% 55%' },
  boutique: { image: '/assets/scenes/boutique.webp', focus: '50% 12%' },
  event: { image: '/assets/scenes/event.webp', focus: '52% 60%' },
  lounge: { image: '/assets/scenes/lounge.webp', focus: '50% 40%' },
  staff: { image: '/assets/scenes/staff.webp', focus: '30% 45%' },
  stats: { image: '/assets/scenes/stats.webp', focus: '42% 62%' },
} as const satisfies Record<string, { image: string; focus: string }>;

export type SceneId = keyof typeof SCENES;
