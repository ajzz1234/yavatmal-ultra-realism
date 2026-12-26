// What each weapon does.
export const ARMS = {
  fist: { name: 'Fists', slot: 'melee', melee: true, dmg: 13, reach: 1.7, rate: .52, act: 'poing' }, knife: { name: 'Knife', slot: 'melee', melee: true, dmg: 42, reach: 1.9, rate: .55, act: 'knife' }, bat: { name: 'Bat', slot: 'melee', melee: true, dmg: 36, reach: 2.4, rate: .78, act: 'bat' },
  katta: { name: 'Katta', slot: 'side', dmg: 58, head: 1.7, mag: 1, spare: 9, rate: .3, reload: 1.35, spread: .012, kick: .05, range: 60, look: 'gun', far: [16, 45, .45] },
  pistol: { name: 'Pistol', slot: 'side', dmg: 25, head: 2, mag: 12, spare: 36, rate: .17, reload: 1.5, spread: .009, kick: .02, range: 90, look: 'gun', far: [25, 70, .55] },
  shotgun: { name: 'Shotgun', slot: 'main', dmg: 11, pellets: 9, head: 1.4, mag: 5, spare: 15, rate: .85, reload: 2.5, spread: .042, kick: .07, range: 45, look: 'shotgun', far: [8, 30, .2] },
  rifle: { name: 'Rifle', slot: 'main', dmg: 22, head: 2, mag: 30, spare: 60, rate: .105, auto: true, reload: 2.2, spread: .010, kick: .0125, range: 160, look: 'rifle', far: [45, 130, .65] },
  rpg: { name: 'RPG', slot: 'main', rocket: true, mag: 1, spare: 2, rate: .8, reload: 2.8, spread: .004, kick: .09, range: 200, look: 'rpg', blast: [7, 125] },
  grenade: { name: 'Grenade', slot: 'nade', thrown: true, rate: .9, act: 'knife', blast: [7.5, 110], fuse: 2.6 },
};
export const ORDER = Object.keys(ARMS), LOOTNAME = { medkit: 'Medkit', vest: 'Vest', ammo: 'Ammo' };

