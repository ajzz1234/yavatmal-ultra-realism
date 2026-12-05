import { OEUF } from './oeuf.js';
import { MAP } from './mapdata.js';
import { streetAt } from './world.js';
import { carteGrande, REPERE } from './carte.js';
// MUMBAI : interface Material 3 Expressive. Menu des vues de caméra, bulle d'information, compteur de vitesse,
// raccourcis clavier en touches dessinées. Ne touche pas à la logique du jeu : lit window.game et window.__cam.

const ICONS = { 'Chase': 'directions_car', 'Far chase': 'zoom_out_map', 'Low chase': 'swipe_down', 'Bonnet': 'visibility',
  'Bumper': 'speed', 'Cinematic': 'movie', 'Drone': 'flight', 'Explore': '360' };
const $ = (id) => document.getElementById(id);

function pret(f) { if (window.__cam && window.game) f(); else setTimeout(() => pret(f), 100); }

pret(() => {
  const cam = window.__cam, btn = $('cambtn'), menu = $('cammenu'), snack = $('snack');
  const hud = new URLSearchParams(location.search).get('hud') !== '0';
  if (!hud) { $('bar').style.display = 'none'; $('speedo').style.display = 'none'; $('map').style.display = 'none'; return; }

  // ---- menu des vues
  cam.modes.forEach((m, i) => {
    const b = document.createElement('button');
    b.setAttribute('role', 'menuitemradio');
    b.innerHTML = `<span class="ms">${ICONS[m.nom] || 'videocam'}</span><span></span>${i === 0 ? '<kbd>V</kbd>' : ''}`;
    b.children[1].textContent = m.nom;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); cam.set(i); fermer(); });
    menu.appendChild(b);
  });
  const items = [...menu.querySelectorAll('button')];
  const marquer = () => items.forEach((b, i) => { b.classList.toggle('sel', i === cam.get()); b.setAttribute('aria-checked', i === cam.get()); });
  marquer();
  const ouvrir = () => { marquer(); menu.classList.add('on'); btn.classList.add('open'); };
  const fermer = () => { menu.classList.remove('on'); btn.classList.remove('open'); };
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); menu.classList.contains('on') ? fermer() : ouvrir(); });
  addEventListener('pointerdown', (e) => { if (!e.target.closest('#cammenu, #cambtn')) fermer(); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') fermer(); });

  // ---- bulle : vue choisie
  let tS = 0;
  const bulle = (icone, texte) => {
    snack.querySelector('.ms').textContent = icone; snack.querySelector('.tx').textContent = texte;
    snack.classList.add('on'); clearTimeout(tS); tS = setTimeout(() => snack.classList.remove('on'), texte.length > 30 ? 3500 : 1500);
  };
  addEventListener('camchange', (e) => {
    marquer();
    const nom = e.detail.nom;
    btn.querySelector('.ms').textContent = ICONS[nom] || 'videocam';
    bulle(ICONS[nom] || 'videocam', nom === 'Explore' ? 'Explore · drag to look · scroll to zoom' : nom + ' camera');
  });
  // le mode crash a son propre bouton : une bulle quand il change
  const cb = $('crashbtn');
  new MutationObserver(() => bulle(cb.classList.contains('on') ? 'car_crash' : 'directions_car', cb.classList.contains('on') ? 'Crash mode on' : 'Calm drive')).observe(cb, { attributes: true, attributeFilter: ['class'] });

  // ---- météo et heure : menu, touche T, pluie sur l'objectif, éclairs
  const met = window.__meteo, mbtn = $('meteobtn'), mmenu = $('meteomenu');
  met.modes.forEach((m, i) => {
    const b = document.createElement('button');
    b.setAttribute('role', 'menuitemradio');
    b.innerHTML = `<span class="ms">${m.icone}</span><span></span>${i === 0 ? '<kbd>T</kbd>' : ''}`;
    b.children[1].textContent = m.nom;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); met.set(i); mfermer(); });
    mmenu.appendChild(b);
  });
  const mitems = [...mmenu.querySelectorAll('button')];
  const mmarquer = () => { mitems.forEach((b, i) => { b.classList.toggle('sel', i === met.get()); b.setAttribute('aria-checked', i === met.get()); }); mbtn.querySelector('.ms').textContent = met.modes[met.get()].icone; };
  mmarquer();
  const mfermer = () => { mmenu.classList.remove('on'); mbtn.classList.remove('open'); };
  mbtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (mmenu.classList.contains('on')) mfermer(); else { fermer(); mmarquer(); mmenu.classList.add('on'); mbtn.classList.add('open'); } });
  btn.addEventListener('pointerdown', () => mfermer());
  addEventListener('pointerdown', (e) => { if (!e.target.closest('#meteomenu, #meteobtn')) mfermer(); });
  addEventListener('keydown', (e) => { if ((e.key === 't' || e.key === 'T') && !e.repeat) met.set(met.get() + 1); if (e.key === 'Escape') mfermer(); });
  addEventListener('meteochange', (e) => { mmarquer(); bulle(met.modes[e.detail.i].icone, e.detail.nom); });
  // la pluie : des traînées obliques, et des gouttes qui glissent sur l'objectif
  const pc = $('pluie'), px = pc.getContext('2d'), traits = [], gouttes = [];
  let niv = 0;
  const flash = $('eclair');
  addEventListener('eclair', (e) => { flash.style.transition = 'none'; flash.style.opacity = String(0.55 * e.detail.force); requestAnimationFrame(() => { flash.style.transition = 'opacity .7s ease-out'; flash.style.opacity = '0'; }); });
  const pluie = () => {
    const cible = met.modes[met.get()].atmo[2];
    niv += (cible - niv) * 0.02;
    const W = pc.clientWidth, H = pc.clientHeight;
    if (pc.width !== W || pc.height !== H) { pc.width = W; pc.height = H; }
    px.clearRect(0, 0, W, H);
    if (niv > 0.01) {
      const n = Math.floor(niv * 420);
      while (traits.length < n) traits.push({ x: Math.random() * W, y: Math.random() * H, l: 18 + Math.random() * 40, v: 900 + Math.random() * 700 });
      traits.length = Math.min(traits.length, n);
      px.strokeStyle = 'rgba(210, 220, 235, 0.32)'; px.lineWidth = 1;
      px.beginPath();
      for (const t of traits) { t.y += t.v / 60; t.x -= t.v / 60 * 0.18; if (t.y > H) { t.y = -t.l; t.x = Math.random() * W * 1.2; } px.moveTo(t.x, t.y); px.lineTo(t.x + t.l * 0.18, t.y - t.l); }
      px.stroke();
      if (Math.random() < niv * 0.35 && gouttes.length < 60) gouttes.push({ x: Math.random() * W, y: Math.random() * H * 0.8, r: 2 + Math.random() * 5, v: 0, vie: 1 });
      for (let i = gouttes.length - 1; i >= 0; i--) {
        const g = gouttes[i];
        g.v += Math.random() < 0.05 ? 0.6 : 0; g.y += g.v; g.vie -= 0.004;
        if (g.vie <= 0 || g.y > H) { gouttes.splice(i, 1); continue; }
        const gr = px.createRadialGradient(g.x - g.r * 0.3, g.y - g.r * 0.3, 0, g.x, g.y, g.r);
        gr.addColorStop(0, `rgba(255,255,255,${0.35 * g.vie})`); gr.addColorStop(1, `rgba(180,190,205,${0.12 * g.vie})`);
        px.fillStyle = gr; px.beginPath(); px.arc(g.x, g.y, g.r, 0, 6.283); px.fill();
      }
    } else { traits.length = 0; gouttes.length = 0; }
    requestAnimationFrame(pluie);
  };
  pluie();

  // ---- la radio : les stations de Yavatmal FM, ou votre musique depuis YouTube (lien de vidéo ou de playlist)
  const snd = window.game.sound, rmenu = $('radiomenu'), rbtn = $('radiobtn'), ytbox = $('ytbox');
  const STATIONS = ['Disco Deewane · Bollywood Pop', 'Maidan Masala · Filmi Dance', 'Shaam-e-Yavatmal · Indi-Pop', 'Dhol Baja · Bhangra Pop', 'Aaj Ki Raat · Club Bollywood'];
  const ICR = ['headphones', 'celebration', 'nightlife', 'music_note', 'coffee'];
  const lire = (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const ecrire = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* stockage indisponible */ } };
  let yt = false, coupe = lire('ytl_musique') === 'off';
  // la musique coupée (le moteur, les chocs et Ajzz restent) ; retenu d'une partie à l'autre
  const bCoupe = document.createElement('button');
  bCoupe.setAttribute('role', 'menuitemcheckbox');
  bCoupe.innerHTML = '<span class="ms"></span><span></span>';
  const majCoupe = () => {
    bCoupe.querySelector('.ms').textContent = coupe ? 'music_off' : 'music_note';
    bCoupe.children[1].textContent = coupe ? 'Music off · tap to turn on' : 'Music on · tap to turn off';
    bCoupe.classList.toggle('sel', coupe); bCoupe.setAttribute('aria-checked', coupe);
    snd.radioOn = !coupe && !yt;
    rbtn.querySelector('.ms').textContent = coupe ? 'music_off' : 'radio';
  };
  bCoupe.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation();
    coupe = !coupe; ecrire('ytl_musique', coupe ? 'off' : 'on');
    if (coupe) arreterYT(); else { snd.start && snd.start(); snd.radioJoue && snd.radioJoue(snd.radioI || 0); }
    majCoupe(); bulle(coupe ? 'music_off' : 'music_note', coupe ? 'Music off' : 'Music on');
  });
  rmenu.appendChild(bCoupe);
  const rItems = STATIONS.map((nom, i) => {
    const b = document.createElement('button');
    b.setAttribute('role', 'menuitemradio');
    b.innerHTML = `<span class="ms">${ICR[i]}</span><span></span>`;
    b.children[1].textContent = nom;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); arreterYT(); coupe = false; ecrire('ytl_musique', 'on'); majCoupe(); snd.start && snd.start(); snd.radioJoue(i); rfermer(); });
    rmenu.appendChild(b);
    return b;
  });
  majCoupe();
  const zone = document.createElement('div');
  zone.innerHTML = '<div class="h">Your music · YouTube</div><div class="yt"><input type="url" placeholder="Paste a YouTube song or playlist link" aria-label="YouTube link"><button>Play</button></div><button class="ytskip" type="button">Show video to skip ad</button><button class="ytstop" type="button">Stop YouTube music</button><div class="note">Plays in the background with no video popup; tap Skip YT Ad if an ad plays.</div>';
  rmenu.appendChild(zone);
  const champ = zone.querySelector('input'), go = zone.querySelector('.yt button'), ytSkipBtn = zone.querySelector('.ytskip'), ytStop = zone.querySelector('.ytstop'), ytPill = $('ytskip');
  let ytPillT = 0;
  champ.value = lire('ytl_youtube') || '';
  champ.disabled = true;
  champ.addEventListener('pointerdown', (e) => e.stopPropagation());
  champ.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') jouerYT(); });
  go.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); jouerYT(); });
  const montrerYT = () => { if (!yt) return; ytbox.classList.add('show'); clearTimeout(ytPillT); ytPill && ytPill.classList.remove('on'); rfermer(); };
  const cacherYT = () => { ytbox.classList.remove('show'); };
  ytSkipBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); montrerYT(); });
  if (ytPill) ytPill.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); montrerYT(); });
  ytStop.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); arreterYT(); snd.radioJoue && snd.radioJoue(snd.radioI || 0); rmarquer(); });
  function lienYT(u) {
    try {
      const x = new URL(u.trim()), list = x.searchParams.get('list');
      let v = x.searchParams.get('v');
      if (!v && /youtu\.be$/.test(x.hostname)) v = x.pathname.slice(1);
      if (!v && x.pathname.startsWith('/shorts/')) v = x.pathname.split('/')[2];
      if (!/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(x.hostname)) return null;
      if (list) return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(list)}&autoplay=1&loop=1`;
      if (v && /^[\w-]{6,20}$/.test(v)) return `https://www.youtube-nocookie.com/embed/${v}?autoplay=1&loop=1&playlist=${v}`;
    } catch (e) { /* pas un lien */ }
    return null;
  }
  function jouerYT() {
    const src = lienYT(champ.value);
    if (!src) { champ.style.borderColor = 'var(--err)'; bulle('error', 'Paste a YouTube video or playlist link'); return; }
    champ.style.borderColor = ''; champ.blur();
    ecrire('ytl_youtube', champ.value.trim());
    ytbox.querySelector('iframe')?.remove();
    const f = document.createElement('iframe');
    f.src = src; f.allow = 'autoplay; encrypted-media'; f.title = 'Your music'; f.referrerPolicy = 'strict-origin-when-cross-origin';
    ytbox.appendChild(f); ytbox.classList.add('on'); ytbox.classList.remove('show');
    yt = true; coupe = false; ecrire('ytl_musique', 'on'); majCoupe(); snd.radioOn = false;
    ytStop.classList.add('on'); ytSkipBtn.classList.add('on');
    if (ytPill) { ytPill.classList.add('on'); clearTimeout(ytPillT); ytPillT = setTimeout(() => ytPill.classList.remove('on'), 14000); }
    rItems.forEach(b => b.classList.remove('sel'));
    rfermer(); bulle('smart_display', 'Playing YouTube in background');
  }
  function arreterYT() {
    if (!yt) return;
    ytbox.querySelector('iframe')?.remove(); ytbox.classList.remove('on', 'show');
    clearTimeout(ytPillT); ytPill && ytPill.classList.remove('on');
    yt = false; ytStop.classList.remove('on'); ytSkipBtn.classList.remove('on'); snd.radioOn = !coupe;
  }
  ytbox.querySelector('.barre .hide').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); cacherYT(); });
  ytbox.querySelector('.barre .close').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); arreterYT(); snd.radioJoue && snd.radioJoue(snd.radioI || 0); });
  const rmarquer = () => rItems.forEach((b, i) => b.classList.toggle('sel', !yt && !coupe && i === snd.radioI));
  const rfermer = () => {
    champ.blur(); champ.disabled = true;
    if (document.activeElement && document.activeElement.tagName === 'INPUT') document.activeElement.blur();
    rmenu.classList.remove('on'); rbtn.classList.remove('open');
  };
  // le bouton radio ouvre ce menu (au lieu de passer au morceau suivant ; la touche R le fait toujours)
  addEventListener('pointerdown', (e) => {
    if (e.target.closest('#radiobtn')) {
      e.preventDefault(); e.stopPropagation();
      if (rmenu.classList.contains('on')) rfermer();
      else { fermer(); mfermer(); rmarquer(); champ.disabled = false; rmenu.classList.add('on'); rbtn.classList.add('open'); }
    } else if (!e.target.closest('#radiomenu')) {
      rfermer();
      if (!e.target.closest('input') && document.activeElement && document.activeElement.tagName === 'INPUT') document.activeElement.blur();
    }
  }, true);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { rfermer(); cacherYT(); } });

  // ---- Graphics quality setting (High / Medium / Low / Very Low)
  const gfx = window.__gfx, gbtn = $('gfxbtn'), gmenu = $('gfxmenu');
  if (gfx && gbtn && gmenu) {
    gfx.modes.forEach((m, i) => {
      const b = document.createElement('button');
      b.setAttribute('role', 'menuitemradio');
      b.innerHTML = `<span class="ms">${m.icone}</span><span></span>`;
      b.children[1].textContent = m.nom;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); gfx.set(i); gfermer(); });
      gmenu.appendChild(b);
    });
    const gitems = [...gmenu.querySelectorAll('button')];
    const gsep = document.createElement('div');
    gsep.className = 'gfx-sep';
    gmenu.appendChild(gsep);
    const gboke = document.createElement('button');
    gboke.id = 'gfxbokeh';
    gboke.setAttribute('role', 'menuitemcheckbox');
    gboke.innerHTML = `<span class="ms">blur_on</span><span>GTA Focus Bokeh</span><kbd></kbd>`;
    gboke.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (!gfx.isHigh()) return;
      gfx.setBokeh(!gfx.getBokehPref());
    });
    gmenu.appendChild(gboke);
    const gmarquer = () => {
      gitems.forEach((b, i) => { b.classList.toggle('sel', i === gfx.get()); b.setAttribute('aria-checked', i === gfx.get()); });
      gbtn.querySelector('.ms').textContent = gfx.modes[gfx.get()].icone;
      const hi = gfx.isHigh(), on = gfx.getBokeh();
      gboke.disabled = !hi;
      gboke.classList.toggle('sel', hi && on);
      gboke.setAttribute('aria-checked', String(hi && on));
      gboke.querySelector('kbd').textContent = hi ? (on ? 'ON' : 'OFF') : 'High only';
    };
    const gfermer = () => { gmenu.classList.remove('on'); gbtn.classList.remove('open'); };
    gmarquer();
    gbtn.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (gmenu.classList.contains('on')) gfermer();
      else { fermer(); mfermer(); rfermer(); gmarquer(); gmenu.classList.add('on'); gbtn.classList.add('open'); }
    });
    addEventListener('pointerdown', (e) => { if (!e.target.closest('#gfxmenu, #gfxbtn')) gfermer(); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape') gfermer(); });
    const gstat = document.createElement('div');
    gstat.id = 'gfxstatus';
    gstat.style.cssText = 'padding:8px 14px 4px;font:600 11px/1.3 var(--font);color:#9ef09e;opacity:.9;';
    const majCache = () => {
      const c = window.__localCache;
      gstat.textContent = c ? `Saved on device: ${c.cached}/${c.total} files` : 'Caching game assets locally…';
    };
    majCache();
    addEventListener('localcache', majCache);
    gmenu.appendChild(gstat);
    addEventListener('gfxchange', (e) => {
      gmarquer();
      if (e.detail.bokehOnly) bulle('blur_on', gfx.getBokehPref() ? 'GTA Focus Bokeh ON' : 'GTA Focus Bokeh OFF');
      else bulle(gfx.modes[e.detail.i].icone, `${e.detail.nom} graphics`);
    });
  }

  // ---- la surprise : le cortège de Navratri et la grande idole de Durga Mata
  const gulal = $('gulal'), ban = $('banner');
  let tB = 0;
  const banniere = (icone, titre, sous, ms) => {
    ban.querySelector('.ms').textContent = icone; ban.querySelector('.tx').textContent = titre; ban.querySelector('small').textContent = sous;
    ban.classList.add('on'); clearTimeout(tB); tB = setTimeout(() => ban.classList.remove('on'), ms);
  };
  addEventListener('visarjan', (e) => {
    const k = e.detail.etat;
    if (k === 'debut') { gulal.classList.add('on'); banniere('celebration', 'JAI MATA DI!', 'Navratri Durga procession ahead · stop for a blessing', 4200); }
    if (k === 'ashirwad') banniere('volunteer_activism', "MATA'S BLESSING", 'You stopped for the procession · +5,000', 3600);
    if (k === 'fin') { gulal.classList.remove('on'); }
  });

  // ---- raccourcis : touches dessinées
  const hint = $('hint');
  const txt = hint.textContent;
  if (txt && !/phone|finger|swipe/i.test(txt)) {
    const R = [['←→', 'steer'], ['↑', 'drive'], ['Space', 'brake'], ['G', 'walk'], ['B', 'RX100'], ['V', 'camera'], ['T', 'weather'], ['C', 'crash mode'], ['R', 'radio']];
    hint.innerHTML = R.map(([k, t]) => `<span class="k"><kbd>${k}</kbd>${t}</span>`).join('');
  }

  // ---- la carte : les rues réelles autour du Postal Ground, la boucle et la voiture ; elle tourne avec la route
  minicarte();

  // ---- mode libre et RX100 : boutons de la barre, bulle, aide
  {
    const marche = $('walkbtn'), moto = $('bikebtn');
    marche.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); const r = window.game.roam; r.actif ? r.sortir() : r.entrer(); });
    moto.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); window.game.roam.entrer('moto'); });
    addEventListener('roam', (e) => {
      const { actif, mode } = e.detail, hint = $('hint');
      marche.classList.toggle('on', actif && mode === 'pied'); moto.classList.toggle('on', actif && mode === 'moto');
      document.body.classList.toggle('libre', !!actif);
      const cle = actif ? 'libre-' + mode : 'route';
      if (cle === hint.dataset.mode) return;
      hint.dataset.mode = cle;
      const R = !actif ? [['←→', 'steer'], ['↑', 'drive'], ['Space', 'brake'], ['G', 'walk'], ['B', 'RX100'], ['V', 'camera'], ['T', 'weather'], ['C', 'crash mode']]
        : mode === 'pied' ? [['WASD', 'walk'], ['Shift', 'run'], ['Space', 'jump'], ['J / click', 'hit / punch'], ['K', 'kick / sixer'], ['C', 'sit'], ['F', 'ride or grab'], ['drag', 'look'], ['G', 'road']]
          : mode === 'heli' ? [['W S', 'forward / back'], ['A D', 'turn'], ['Space', 'up'], ['Shift', 'down'], ['J / hold click', 'machine gun'], ['K / right click', 'rocket'], ['drag', 'aim'], ['F', 'jump out']]
            : [['W', 'throttle'], ['S', 'brake / back'], ['A D', 'steer'], ['N / Shift', 'NOS boost'], ['F', 'get off'], ['drag', 'look'], ['G', 'back to road']];
      hint.innerHTML = R.map(([k, t]) => `<span class="k"><kbd>${k}</kbd>${t}</span>`).join('');
      hint.classList.add('on'); clearTimeout(hint._t); hint._t = setTimeout(() => hint.classList.remove('on'), 7000);
      if (actif) bulle(mode === 'heli' ? 'flight' : mode === 'moto' ? 'two_wheeler' : mode === 'auto' ? 'directions_car' : 'directions_walk', mode === 'heli' ? 'Natraj gunship' : mode === 'moto' ? 'Yamaha RX100' : mode === 'auto' ? ((window.game.roam.auto && window.game.roam.auto.look && window.game.roam.auto.look.nom) || 'Padmini') : 'Free roam');
    });
    if (window.game.roam.actif) window.game.roam.annoncer();
  }

  // ---- compteur de vitesse
  const sp = $('speedo'), val = sp.querySelector('.val'), num = sp.querySelector('b');
  let shown = -1;
  sp.classList.add('on');
  const tick = () => {
    const p = window.game.world.p, r = window.game.roam, kmh = Math.round(Math.abs(p.v || 0) * 3.6);
    if (kmh !== shown) {
      shown = kmh; num.textContent = kmh;
      val.setAttribute('stroke-dasharray', `${Math.min(75, kmh / 200 * 75).toFixed(1)} 100`);
      sp.classList.toggle('fast', kmh > 120);
    }
    sp.classList.toggle('nos', !!((r && r.actif && r.nosActive) || p.nosOn));
    requestAnimationFrame(tick);
  };
  tick();
});

// YAVATMAL : le nom de la rue et la petite carte (dessinée une fois, puis tournée et centrée sur la voiture)
function minicarte() {
  const box = $('map'), cv = $('minimap'), rue = $('street');
  if (!box || !cv) return;
  const K = 1.25, [x0, x1, z0, z1] = MAP.bounds;      // pixels par mètre sur la carte de fond
  const fond = document.createElement('canvas');
  fond.width = Math.ceil((x1 - x0) * K); fond.height = Math.ceil((z1 - z0) * K);
  const g = fond.getContext('2d');
  // repère de la carte : est à droite, nord en haut (x du jeu = ouest)
  const px = (x) => (x1 - x) * K, py = (z) => (z1 - z) * K;
  const trace = (f, close) => { g.beginPath(); for (let i = 0; i < f.length; i += 2) g[i ? 'lineTo' : 'moveTo'](px(f[i]), py(f[i + 1])); if (close) g.closePath(); };
  g.fillStyle = '#2a2118'; g.fillRect(0, 0, fond.width, fond.height);
  const TEINTES = ['#3a2f22', '#6b5138', '#8a5a40', '#3f5b2a', '#4d5a2c', '#2f6f8f', '#43382b', '#8a4a30', '#35a6c8', '#34502a'];
  for (const [t, f] of MAP.areas) { trace(f, true); g.fillStyle = TEINTES[t]; g.fill(); }
  g.fillStyle = '#5a4a38';
  for (const [x, z, a, w, d] of MAP.buildings) {
    g.save(); g.translate(px(x), py(z)); g.rotate(a); g.fillRect(-w * K / 2, -d * K / 2, w * K, d * K); g.restore();
  }
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [h, k, f] of MAP.roads) { trace(f); g.strokeStyle = k < 2 ? '#cdbb9a' : '#97886f'; g.lineWidth = Math.max(1, h * 1.5 * K); g.stroke(); }
  const boucle = []; for (let i = 0; i < MAP.n; i += 2) boucle.push(MAP.route[i * 3], MAP.route[i * 3 + 1]);
  trace(boucle, true); g.strokeStyle = '#ffc93d'; g.lineWidth = 9 * K; g.stroke();
  const noms = [['Samata Maidan', -4, 0], ['Collector Office', 240, 42], ['Shivtirth', 222, -352], ['ST Stand', 88, -575], ['City Police', -358, -452], ['State Bank Chowk', -75, 390], ['खाऊ गल्ली', -12, -90], ['प्रेमाचा चहा', -49, -127]];

  const ctx = cv.getContext('2d'), a = {};
  let dernier = '', t0 = 0;
  const dessiner = (t) => {
    requestAnimationFrame(dessiner);
    if (t - t0 < 60) return;
    t0 = t;
    const { world } = window.game, p = world.p;
    world.road.at(p.s, a);
    const r = window.game.roam && window.game.roam.actif ? window.game.roam.repere() : null;
    const x = r ? r.x : a.x + Math.cos(a.th) * p.d, z = r ? r.z : a.z - Math.sin(a.th) * p.d, cap = r ? r.th : a.th;
    const W = cv.width, H = cv.height, zoom = 0.78;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
    ctx.translate(W / 2, H * 0.62);
    ctx.rotate(cap);      // le cap en haut : sur la carte, le cap compas vaut -th
    ctx.scale(zoom, zoom);
    ctx.drawImage(fond, -px(x), -py(z));
    if (REPERE.on) {      // le repère posé sur la grande carte : un point rose, collé au bord quand il est loin
      let dx = px(REPERE.x) - px(x), dy = py(REPERE.z) - py(z); const dm = Math.hypot(dx, dy), lim = 88 / zoom;
      if (dm > lim) { dx *= lim / dm; dy *= lim / dm; }
      ctx.save(); ctx.translate(dx, dy); ctx.rotate(-cap); ctx.fillStyle = '#ff3d8b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, dm > lim ? 8 : 11, 0, 6.29); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    // les noms restent droits
    ctx.font = '700 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,14,8,.9)'; ctx.fillStyle = '#fff3da';
    for (const [nom, nx, nz] of noms) { ctx.save(); ctx.translate(px(nx) - px(x), py(nz) - py(z)); ctx.rotate(-cap); ctx.strokeText(nom, 0, 0); ctx.fillText(nom, 0, 0); ctx.restore(); }
    { // l'œuf de Pâques : une étoile dorée qui scintille sur la carte
      ctx.save(); ctx.translate(px(OEUF.x) - px(x), py(OEUF.z) - py(z)); ctx.rotate(-cap);
      const pul = 0.5 + 0.5 * Math.sin(t / 170);
      ctx.fillStyle = `rgba(255,214,61,${0.22 + 0.38 * pul})`; ctx.beginPath(); ctx.arc(0, 0, 11 + 9 * pul, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#ffd23d'; ctx.strokeStyle = '#7a4a00'; ctx.lineWidth = 2; ctx.beginPath();
      for (let k = 0; k < 10; k++) { const rr = k % 2 ? 5 : 11, an = -Math.PI / 2 + k * Math.PI / 5; ctx[k ? 'lineTo' : 'moveTo'](Math.cos(an) * rr, Math.sin(an) * rr); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.font = '700 13px system-ui, sans-serif'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,14,8,.9)'; ctx.fillStyle = '#ffe9a0'; ctx.strokeText('♪ Natraj Academy', 0, 24); ctx.fillText('♪ Natraj Academy', 0, 24);
      ctx.restore();
    }
    if (r) {      // en mode libre : la moto, la voiture, les havaldars
      const point = (v, teinte, lettre) => { if (!v) return; ctx.save(); ctx.translate(px(v.x) - px(x), py(v.z) - py(z)); ctx.rotate(-cap); ctx.fillStyle = teinte; ctx.beginPath(); ctx.arc(0, 0, 8, 0, 6.29); ctx.fill(); if (lettre) { ctx.fillStyle = '#fff'; ctx.fillText(lettre, 0, 5); } ctx.restore(); };
      point(r.moto, '#c4121f', 'R'); point(r.auto, '#2a6fdb', 'P');
      if (r.tank) point(r.tank, '#5a8f3d', 'T');
      if (r.eHeli) point(r.eHeli, '#ff3030', 'H');
      for (const n of r.police) point(n, n.type === 'army' ? '#65a30d' : Math.floor(t / 220) % 2 ? '#ff3030' : '#3060ff');
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.translate(W / 2, H * 0.62); ctx.rotate(r ? -r.cap : -p.yaw);
    ctx.beginPath(); ctx.moveTo(0, -13); ctx.lineTo(9, 10); ctx.lineTo(0, 5); ctx.lineTo(-9, 10); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#a4161a'; ctx.lineWidth = 3; ctx.stroke(); ctx.fill();
    const st = streetAt(p.s);
    if (st[2] !== dernier) { dernier = st[2]; rue.children[0].textContent = st[1]; rue.children[1].textContent = st[2]; }
  };
  requestAnimationFrame(dessiner);
  // la grande carte : on la rend en touchant la mini-carte
  const ou = {};
  carteGrande({ fond, K, px, py }, () => {
    const { world, roam } = window.game, p = world.p;
    if (roam && roam.actif) { const r = roam.repere(); return { x: r.x, z: r.z, th: r.cap + r.th }; }
    world.road.at(p.s, ou); return { x: ou.x + Math.cos(ou.th) * p.d, z: ou.z - Math.sin(ou.th) * p.d, th: ou.th + p.yaw };
  });
}
