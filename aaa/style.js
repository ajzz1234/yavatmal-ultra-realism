// What a slide, a wheel in the air or a car missed by a hand is worth, and what the town thinks of the hero by now. The name grows over the visits (kept on the device).
const mk = (id, html) => { const d = document.createElement('div'); d.id = id; d.innerHTML = html; document.body.append(d); return d; };
export const RANKS = [[0, 'New in town'], [400, 'Known on the lane'], [1500, 'Talk of the chowk'], [4500, 'Tiger of Postal Ground'], [12000, 'King of Arni Road']];
export function createStyle({ store, big, ping, pay }) {
  const box = mk('style', '<b></b><em></em><ul></ul>'), [name, far, list] = box.children; let fame = +store.get('fame', 0) || 0, sig = '', kept = 0;
  const rankOf = (f) => { let i = 0; for (let k = 0; k < RANKS.length; k++) if (f >= RANKS[k][0]) i = k; return i; };
  return {
    live(a, b) { const s = a ? a + b : ''; if (s === sig) return; sig = s; box.classList.toggle('live', !!a); if (a) { if (name.textContent !== a) name.textContent = a; far.textContent = b; } },
    score(what, points, note = '') {
      const r0 = rankOf(fame); fame += points; pay(Math.round(points / 2)); const li = document.createElement('li'); li.innerHTML = '<span></span><i></i>'; li.children[0].textContent = note ? `${what}, ${note}` : what; li.children[1].textContent = '+' + points; list.prepend(li); while (list.children.length > 3) list.lastChild.remove(); setTimeout(() => li.classList.add('off'), 1500); setTimeout(() => li.remove(), 1950);
      const r = rankOf(fame); if (r > r0) { big(RANKS[r][1], 'That is what they call you now', null); ping(1.5); } if (performance.now() - kept > 4000) { kept = performance.now(); store.set('fame', String(fame)); }
    },
    save() { store.set('fame', String(fame)); }, get fame() { return fame; }, get rank() { return RANKS[rankOf(fame)][1]; }, get next() { return RANKS[rankOf(fame) + 1] || null; },
  };
}
