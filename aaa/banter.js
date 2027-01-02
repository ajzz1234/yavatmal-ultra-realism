// Whoever says something to the hero in the street gets an answer. Three to choose from: kind, cheeky, rude. What comes back depends on the person: most laugh it off, some are proud, a few only
// wait for it. A quarrel goes up step by step (words, a shove, fists) and can be calmed at every step; who has had enough gives up, and the hero can let it be.
const { min, max, hypot, atan2, sin, random: rnd } = Math, WOMEN = /^(civil1|civil3|civil5|girl)$/, pick = (a) => a[Math.floor(rnd() * a.length)];
const KIND = [['Ram Ram! Sagla bara.', 'Friendly'], ['Ho kaka, tumhi kase?', 'Friendly'], ['Jevlo bhau, dhanyavaad!', 'Friendly'], ['Ya na, chaha mi pajto!', 'Friendly']], CHEEK = [['Tumhi CID madhe aahat ka?', 'Cheeky'], ['Paise dya, mag sangto!', 'Cheeky'], ['Aaj lai handsome distay bhau!', 'Cheeky'], ['Autograph pahije ka?', 'Cheeky']], RUDE = [['Tula kay karaychay?', 'Rude'], ['Chal nigh ithun!', 'Rude'], ['Tujhya baapacha rasta ka?', 'Rude'], ['Tond band thev!', 'Rude']];
const SORRY = [['Chukla bhau, maaf kar.', 'Calm down'], ['Jau de na, majak hoti.', 'Calm down']], MORE = [['Kay karshil? Sang!', 'Push him'], ['Ye na, baghto tula!', 'Push him']], FIGHT = [['Chal, hou de mag!', 'Fight'], ['Aaj dakhavtoch tula!', 'Fight']];
const BACK = {
  kind: ['Lai bara vaatla bhetun!', 'Changla por aahe ha!', 'Ye kadhi tari gharla!', 'Dev bhala karo tujha!'], tip: ['Premacha chaha ghe, State Bank chowkat!', 'Budhicha chiwda khalla ka? Ekdum bhari!', 'Postal Ground var match chalu aahe!', 'Kharra pahije tar paan thela baghun ghe!'],
  laugh: ['Hahaha! Bara bolto re!', 'Lai shahana aahes tu!', 'Tujhya sarkha tuch!'], huff: ['Shahanpana nako karu!', 'Jara neet bol na!', 'He kay bolna jhala?'], hurt: ['Laaj vaatu de jara!', 'Aaj kalchi pora… deva!', 'Mothyanshi asa bolta ka?'],
  angry: ['Kaay mhanla be? Punha bol!', 'E shahanya! Mala olakhto ka?', 'Jeebh aavar, nahitar…!'], shove: ['Haat lavto? Aata bagh!', 'Aata sampla tu!', 'Ye ikde, ye!'], calm: ['Thik aahe, jau de.', 'Punha asa bolu nako.', 'Sodla ya vela.'], never: ['Maafi? Aata ushir jhala!', 'Maaf bif kahi nahi!'], quit: ['Bas bas! Harlo mi!', 'Nako maaru bhau, sodh!', 'Chukla majha, maaf kar!'], friend: ['E! Majhya bhavala haat lavto?', 'Thamb, mi yeto!'], leave: ['Bolat pan nahi… shahana!', 'Bara, chal yeto mi.'],
};
export function createBanter({ game, people }) {
  const roam = game.roam, street = game.street, tools = street.tools, acts = street.acts, V = { hero: game.actors3.hero }; let c = null, mine = false, rest = 0, time = 0; const foes = new Set();
  const tell = (e, lines) => { mine = true; tools.tell(e, lines); mine = false; }, speak = (text) => { mine = true; street.talk.say(V.hero, text, (v) => people.joint(V.hero, 'head', v), 2.2); mine = false; }, far = (n) => hypot(n.x - roam.j.x, n.z - roam.j.z), lit = () => roam.mode === 'pied' && !roam.message && !street.quiet && !roam.board.on && !(roam.arsenal && roam.arsenal.busy);
  const act = (n, clip, t) => { n.react = { clip, t }; n.arret = true; n.change = t; n.th = atan2(roam.j.x - n.x, roam.j.z - n.z); };
  const man = (n) => !WOMEN.test(n.look || '') && !(n.h && n.h < 1.5);
  // somebody spoke. Near enough and with the hero on foot, that is the beginning of a talk
  { const was = street.talk.say; street.talk.say = (who, text, where, dur) => { const ok = was(who, text, where, dur); if (ok && !mine && !c && rest <= 0 && lit() && who && who !== V.hero && typeof who === 'object' && who.type === 'civil' && who.etat === 'flane' && roam.pnj.includes(who) && !who.eat && far(who) < 4.5) open(who, text); return ok; }; }
  function open(n, text) { const r = n.mood ?? (n.mood = rnd()); c = { n, text, step: 0, t: 7, hot: r > 0.82 ? 2 : r > 0.55 ? 1 : 0, o: [pick(KIND), pick(CHEEK), pick(RUDE)] }; }
  const end = (s = 5) => { if (c && c.n.etat === 'flane') c.n.met = Infinity; c = null; rest = s; };
  function angry() { const n = c.n; c.step++; c.t = 7; if (!man(n)) { tell(n, BACK.hurt); act(n, 'angry', 2.6); end(); return; } act(n, 'angry', 7.5); tell(n, BACK.angry); c.o = [pick(SORRY), c.step > 1 ? null : pick(MORE), pick(FIGHT)].filter(Boolean); }
  function say(o, tone) {
    const n = c.n; speak(o[0]); if (roam.j.face3 === null || roam.j.face3 === undefined) { const th = atan2(n.x - roam.j.x, n.z - roam.j.z); if (!roam.gait || !roam.gait.g || roam.gait.g.v < 0.4) { roam.j.th = th; if (roam.gait && roam.gait.g) roam.gait.g.h = th; } }
    c.busy = 1.5; c.next = () => {
      if (tone === 'kind') { act(n, 'talk', 3); tell(n, rnd() < 0.45 ? BACK.tip : BACK.kind); end(); }
      else if (tone === 'cheek') { if (c.hot === 2) angry(); else { act(n, c.hot ? 'talk2' : 'talk', 3); tell(n, c.hot ? BACK.huff : BACK.laugh); end(); } }
      else if (tone === 'rude') { if (c.hot === 0 && rnd() < 0.6) { act(n, 'point', 3); tell(n, BACK.hurt); end(); } else angry(); }
      else if (tone === 'sorry') { if (c.hot === 2 && c.step > 1 && rnd() < 0.5) { tell(n, BACK.never); brawl(n); } else { act(n, 'talk2', 2.4); tell(n, BACK.calm); end(); } }
      else if (tone === 'push') { push(n); angry(); } else brawl(n);
    };
  }
  function push(n) { const j = roam.j, d = far(n) || 1, ux = (n.x - j.x) / d, uz = (n.z - j.z) / d; if (d < 2.2) { n.slide = { x: ux, z: uz, v: 2.2 }; if (!j.action) j.action = { type: 'poing', t: 0, dur: 0.42, fait: true }; roam.fx('poing', { gain: 0.45, rate: 0.8 }); } }
  // fists. He is an ordinary man, not one of a gang: fewer blows are enough, a friend may come, and there is no great scene at the end
  function brawl(n) {
    const turn = (e, pv) => { if (e.sc) tools.release(e, false); Object.assign(e, { was3: e.type, type: 'dada', brawl: true, pv, pv0: pv, provoque: true, etat: 'poursuit', t: 0, cool: 0.7 + rnd() * 0.4, react: null, arret: false, goal: null, agace: 9 }); foes.add(e); };
    turn(n, 55 + rnd() * 25); tell(n, BACK.shove); const j = roam.j, d = far(n) || 1; if (d < 2.4) roam.meBlesser(2, false, (j.x - n.x) / d, (j.z - n.z) / d);
    const pal = rnd() < 0.35 && roam.pnj.find((e) => e !== n && e.type === 'civil' && e.etat === 'flane' && !e.sc && !e.spot && man(e) && hypot(e.x - n.x, e.z - n.z) < 12); if (pal) { turn(pal, 45); setTimeout(() => { if (foes.has(pal)) tell(pal, BACK.friend); }, 1100); } end(3);
  }
  function fights() {
    for (const e of foes) {
      if (!roam.pnj.includes(e)) { foes.delete(e); continue; } const d = far(e), down = e.etat === 'ko' || e.pv <= 0;
      if (!down && !e.asked && e.pv < (e.pv0 || 60) * 0.34 && e.etat !== 'touche') { e.asked = true; if (rnd() < 0.7) { tell(e, BACK.quit); calm(e, true); continue; } } if (down) { e.type = e.was3 || 'civil'; foes.delete(e); } else if (d > 28 || roam.message) calm(e, false);
    }
  }
  function calm(e, run) { foes.delete(e); Object.assign(e, { type: e.was3 || 'civil', brawl: false, provoque: false, agace: 0, swing: null, etat: run ? 'fuit' : 'flane', t: 0, met: Infinity }); }
  return {
    step(dt) {
      time += dt; rest = max(0, rest - dt); if (foes.size) fights(); if (!c) return; const n = c.n; if (!lit() || !roam.pnj.includes(n) || n.etat !== 'flane' || far(n) > 6.5) { end(3); return; }
      if (c.step) n.th += Math.atan2(sin(atan2(roam.j.x - n.x, roam.j.z - n.z) - n.th), Math.cos(atan2(roam.j.x - n.x, roam.j.z - n.z) - n.th)) * min(1, dt * 6);
      if (c.busy > 0) { if (n.react) n.react.t = max(n.react.t, 0.3); if ((c.busy -= dt) <= 0) { const f = c.next; c.next = null; f(); } return; }
      if (!n.react || n.react.t < 0.4) act(n, c.step ? 'angry' : 'listen', 1.2); if ((c.t -= dt) < 0) { tell(n, c.step ? BACK.calm : BACK.leave); end(); return; }
      const tones = c.step ? (c.o.length === 3 ? ['sorry', 'push', 'fight'] : ['sorry', 'fight']) : ['kind', 'cheek', 'rude']; acts.ask({ rank: c.step ? 8 : 6, title: c.step ? 'He wants a fight' : 'Answer', opts: c.o.map((o, i) => ({ key: { sorry: 'E', kind: 'E', cheek: 'Y', push: 'Y', rude: 'H', fight: 'H' }[tones[i]], label: o[0], price: o[1], main: i === 0, fn: () => say(o, tones[i]) })) });
    },
    open, get talk() { return c; }, foes, reset() { c = null; for (const e of [...foes]) calm(e, false); },
  };
}
