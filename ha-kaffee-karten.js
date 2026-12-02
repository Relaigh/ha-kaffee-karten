/* ha-kaffee-karten.js – Kaffee-Karten für Home Assistant (Marketplace-Paket)
 * Enthält zwei Karten:
 *   custom:kaffee-karte-v2  – Bohnen, Rezept, Ablauf, Durchlauf, Frische, Bezüge
 *   custom:kaffee-eingabe   – Bezug eintragen mit Ampel-Reglern
 * v1.2.0 02.12.2026: Kaffee-Karte v2 aufgenommen (bisher /local/kaffee_karte_v2.js), unverändert.
 * v1.1.0 02.12.2026: Eingabekarte, „Rezept übernehmen“ nimmt bei Spannen die Mitte.
 */

/* kaffee_karte_v2.js – Kaffee-Seite für Home Assistant
 * Stand 30.11.2026 · Setup: Sage Oracle Touch · Varia VS3 · VST 15 g
 * Datenbank: Kartenkonfiguration (bohnen: [...], je Bohne bester, naechster, ziele, bezuege)
 * in dashboard-haus, Ansicht "kaffee". Reine Anzeige, keine Schreibzugriffe.
 * v2: Bohnenwahl als Infofenster (8+ Bohnen, gruppiert), Zielzonen an den Rezeptwerten,
 *     Bezüge mit Verlauf (Zeit gegen Verhältnis) und Infofenster je Bezug, robust bei fehlenden Daten.
 * Rückweg: im Marketplace eine frühere Version installieren.
 */
(() => {
  const TAG = 'kaffee-karte-v2';
  if (customElements.get(TAG)) return;

  const CSS = `
  :host{display:block;--k-bg:#120d0a;--k-panel:#1c1511;--k-panel2:#241b15;--k-line:rgba(217,179,106,.18);
    --k-gold:#d4ad62;--k-gold2:#b8893f;--k-cream:#efe4d0;--k-mute:#a8957b;--k-dim:#8a7862;
    --k-ok:#8fb37a;--k-warn:#e0a640;--k-bad:#e06a4f;
    --k-serif:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;
    --k-sans:var(--sans, "Inter", system-ui, sans-serif);
    font-family:var(--k-sans);color:var(--k-cream)}
  *{box-sizing:border-box}
  button{font:inherit;color:inherit}
  .wrap{background:
      radial-gradient(1200px 500px at 15% -10%, rgba(212,173,98,.10), transparent 60%),
      radial-gradient(900px 600px at 110% 110%, rgba(120,70,35,.22), transparent 60%),
      var(--k-bg);
    border-radius:20px;border:1px solid var(--k-line);padding:20px;max-width:1480px;margin:0 auto;
    box-shadow:0 1px 0 rgba(255,255,255,.04) inset, 0 20px 50px rgba(0,0,0,.35)}
  .narrow.wrap{padding:12px}
  .grid{display:grid;gap:16px;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr)}
  .narrow .grid{grid-template-columns:1fr;gap:12px}
  .panel{background:linear-gradient(180deg,var(--k-panel2),var(--k-panel));border:1px solid var(--k-line);
    border-radius:16px;padding:16px;position:relative;overflow:hidden}
  .narrow .panel{padding:14px}
  .eyebrow{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:var(--k-gold);font-weight:600}
  .muted{color:var(--k-mute)}
  .head{display:grid;grid-template-columns:auto 1fr;gap:18px;align-items:center}
  .cup{width:120px;height:120px;flex:none;filter:drop-shadow(0 10px 18px rgba(0,0,0,.55))}
  .narrow .cup{width:76px;height:76px}
  .narrow .head{gap:12px}
  .title{font-family:var(--k-serif);font-size:34px;line-height:1.05;margin:4px 0 6px;letter-spacing:.01em}
  .narrow .title{font-size:26px}
  .sub{font-size:13px;color:var(--k-mute);line-height:1.35}
  .chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
  .chip{min-height:44px;padding:0 16px;border-radius:22px;border:1px solid var(--k-line);background:rgba(255,255,255,.02);
    font-weight:600;font-size:14px;display:inline-flex;align-items:center;gap:8px;cursor:pointer}
  .chip.pick{background:linear-gradient(135deg,var(--k-gold),var(--k-gold2));color:#1a120c;border-color:transparent}
  .chip.pick svg{width:16px;height:16px}
  .chip .cnt{font-weight:500;opacity:.8}
  .chip .dot{width:8px;height:8px;border-radius:50%;background:var(--k-dim)}
  .chip.machine.on .dot{background:var(--k-ok);box-shadow:0 0 8px var(--k-ok)}
  .tag{font-size:11px;font-weight:600;letter-spacing:.06em;padding:2px 8px;border-radius:10px;border:1px solid var(--k-line);color:var(--k-mute);white-space:nowrap}
  .tag.decaf{color:#c9b6f0;border-color:rgba(201,182,240,.4)}
  .tag.open{color:var(--k-ok);border-color:rgba(143,179,122,.45)}
  .tag.new{color:var(--k-warn);border-color:rgba(224,166,64,.45)}
  .seg{display:inline-flex;border:1px solid var(--k-line);border-radius:12px;overflow:hidden;margin:16px 0 4px;max-width:100%}
  .seg button{min-height:44px;padding:0 14px;background:transparent;border:0;color:var(--k-mute);font-weight:600;font-size:13px;cursor:pointer}
  .seg button[aria-pressed="true"]{background:rgba(212,173,98,.14);color:var(--k-gold)}
  .change{margin:10px 0 2px;padding:10px 12px;border-radius:12px;background:rgba(212,173,98,.10);
    border-left:3px solid var(--k-gold);font-size:14px;line-height:1.4}
  .hint{margin:10px 0 2px;padding:10px 12px;border-radius:12px;background:rgba(224,166,64,.10);border-left:3px solid var(--k-warn);font-size:14px;line-height:1.4}
  .tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px;margin-top:12px}
  .narrow .tiles{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
  .tile{background:rgba(0,0,0,.22);border:1px solid var(--k-line);border-radius:14px;padding:12px 12px 10px;cursor:pointer;
    min-height:84px;text-align:left}
  .tile:hover{border-color:rgba(212,173,98,.45)}
  .tile .k{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--k-mute)}
  .tile .v{font-size:28px;font-weight:650;font-variant-numeric:tabular-nums;margin-top:4px;line-height:1.1;color:var(--k-cream)}
  .narrow .tile .v{font-size:24px}
  .tile .v small{font-size:14px;font-weight:500;color:var(--k-mute);margin-left:3px}
  .tile .n{font-size:12px;color:var(--k-dim);margin-top:4px}
  .tile.hl{border-color:var(--k-gold);background:rgba(212,173,98,.10)}
  .tile.hl .v{color:var(--k-gold)}
  .tile.wide{grid-column:span 2}
  .zone{height:6px;border-radius:3px;margin-top:8px;position:relative;background:rgba(224,106,79,.30)}
  .zone .y,.zone .g{position:absolute;top:0;bottom:0}
  .zone .y{background:rgba(224,166,64,.45)}
  .zone .g{background:rgba(143,179,122,.75)}
  .zone .m{position:absolute;top:-4px;width:3px;height:14px;border-radius:2px;background:var(--k-cream);box-shadow:0 0 6px rgba(239,228,208,.7)}
  .line{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;font-size:13px;color:var(--k-mute)}
  .line b{color:var(--k-cream);font-weight:600}
  .curve svg,.path svg{width:100%;height:auto;display:block}
  .legend{display:flex;gap:14px;font-size:12px;color:var(--k-mute);margin-top:6px;flex-wrap:wrap}
  .legend i{display:inline-block;width:14px;height:3px;border-radius:2px;vertical-align:middle;margin-right:6px}
  .fresh .big{font-size:30px;font-weight:650;font-variant-numeric:tabular-nums}
  .bar{height:10px;border-radius:6px;background:rgba(255,255,255,.06);position:relative;margin:12px 0 6px;overflow:visible;display:flex}
  .bar span{height:100%}
  .bar .mk{position:absolute;top:-5px;width:3px;height:20px;border-radius:2px;background:var(--k-cream);box-shadow:0 0 8px rgba(239,228,208,.6)}
  .scale{display:flex;justify-content:space-between;font-size:11px;color:var(--k-dim)}
  .fresh.state-warn{background:linear-gradient(180deg,rgba(224,166,64,.16),var(--k-panel));border-color:rgba(224,166,64,.45)}
  .fresh.state-bad{background:linear-gradient(180deg,rgba(224,106,79,.16),var(--k-panel));border-color:rgba(224,106,79,.45)}
  .fresh.state-ok{background:linear-gradient(180deg,rgba(143,179,122,.10),var(--k-panel))}
  .notes{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
  .note{font-size:12px;padding:4px 10px;border-radius:12px;border:1px solid var(--k-line);color:var(--k-gold)}
  .taste{font-family:var(--k-serif);font-size:17px;line-height:1.4;margin-top:8px}
  dl{display:grid;grid-template-columns:auto 1fr;gap:6px 12px;margin:10px 0 0;font-size:13px}
  dt{color:var(--k-mute)} dd{margin:0}
  .stack{display:grid;gap:16px;align-content:start}
  .narrow .stack{gap:12px}
  .shots{margin-top:8px;display:grid;gap:6px}
  .shot{display:grid;grid-template-columns:44px 1fr auto;gap:10px;align-items:center;min-height:48px;padding:6px 10px;border-radius:12px;
    border:1px solid var(--k-line);background:rgba(0,0,0,.18);cursor:pointer;text-align:left;width:100%}
  .shot .nr{font-weight:650;font-variant-numeric:tabular-nums;color:var(--k-gold)}
  .shot .t{font-size:13px;line-height:1.3}
  .shot .t span{color:var(--k-mute)}
  .shot .t .s2{display:block;font-size:12px;color:var(--k-dim)}
  .shot .r{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--k-mute);white-space:nowrap}
  .shot.best{border-color:rgba(212,173,98,.55)}
  .dotv{width:10px;height:10px;border-radius:50%;flex:none;background:var(--k-dim)}
  .more{margin-top:8px;min-height:44px;width:100%;border-radius:12px;border:1px solid var(--k-line);background:transparent;color:var(--k-gold);font-weight:600;font-size:14px;cursor:pointer}
  .empty{padding:14px 0 4px;color:var(--k-mute);font-size:14px;line-height:1.45}
  .steps{margin-top:16px;padding-top:14px;border-top:1px solid var(--k-line)}
  .steps ol{list-style:none;margin:10px 0 0;padding:0;columns:2;column-gap:24px;counter-reset:s}
  .narrow .steps ol{columns:1}
  .steps li{counter-increment:s;break-inside:avoid;display:flex;gap:10px;align-items:baseline;font-size:14px;line-height:1.35;padding:5px 0}
  .steps li::before{content:counter(s);flex:none;width:22px;height:22px;border-radius:50%;border:1px solid var(--k-gold);color:var(--k-gold);
    font:600 12px/20px var(--k-sans);text-align:center;font-variant-numeric:tabular-nums;transform:translateY(-1px)}
  .steps b{color:var(--k-gold);font-weight:650;font-variant-numeric:tabular-nums}
  .ov{position:fixed;inset:0;background:rgba(8,5,3,.6);display:flex;align-items:flex-end;justify-content:center;z-index:9;backdrop-filter:blur(3px)}
  .ov[hidden]{display:none}
  .dlg{background:var(--k-panel2);border:1px solid var(--k-line);border-radius:18px 18px 0 0;max-width:600px;width:100%;max-height:86vh;overflow:auto;
    padding:20px 18px 24px;color:var(--k-cream);box-shadow:0 -10px 40px rgba(0,0,0,.5)}
  @media(min-width:700px){.ov{align-items:center}.dlg{border-radius:18px}}
  .dlg h3{font-family:var(--k-serif);font-weight:500;font-size:22px;margin:4px 0 10px}
  .dlg p{font-size:14px;line-height:1.5;margin:8px 0}
  .dlg .close{margin-top:14px;min-height:44px;width:100%;border-radius:12px;border:1px solid var(--k-line);background:transparent;color:var(--k-gold);font-weight:600;font-size:14px;cursor:pointer}
  .grp{margin-top:14px;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--k-mute)}
  .bean{display:grid;grid-template-columns:1fr auto;gap:4px 10px;width:100%;text-align:left;margin-top:8px;padding:12px;border-radius:14px;
    border:1px solid var(--k-line);background:rgba(0,0,0,.2);cursor:pointer;min-height:56px}
  .bean[aria-pressed="true"]{border-color:var(--k-gold);background:rgba(212,173,98,.12)}
  .bean .bn{font-family:var(--k-serif);font-size:18px}
  .bean .bt{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;align-items:flex-start}
  .bean .bs{grid-column:1/-1;font-size:13px;color:var(--k-mute);line-height:1.35}
  .bean .bs b{color:var(--k-cream);font-weight:600}
  .kv{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font-size:14px;margin-top:10px}
  .kv span:nth-child(odd){color:var(--k-mute)}
  `;

  const num = v => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
  const fmt = (n, d = 1) => { const x = num(n); if (x === null) return (n === undefined || n === null || n === '') ? '–' : String(n); return x.toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d }); };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const daysSince = iso => { const t = Date.parse(iso); return isNaN(t) ? null : Math.floor((Date.now() - t) / 864e5); };
  const dateDe = iso => { if (!iso) return '–'; const [y, m, dd] = String(iso).split('-'); return dd ? `${dd}.${m}.${y}` : String(iso); };
  const dateShort = iso => { if (!iso) return 'Datum ?'; const [, m, dd] = String(iso).split('-'); return dd ? `${dd}.${m}.` : String(iso); };
  const zeitMid = r => { const a = num(r.zeit_von), b = num(r.zeit_bis); if (a !== null && b !== null) return (a + b) / 2; return num(String(r.zeit ?? '').split(/[–-]/)[0]); };
  const isMilk = typ => typ && !/^espresso$/i.test(typ);
  const tasteOf = g => { const x = num(g); if (x === null) return { c: 'var(--k-dim)', t: 'nicht notiert' }; if (x <= -1.5) return { c: 'var(--k-bad)', t: 'deutlich sauer' }; if (x < -0.5) return { c: 'var(--k-warn)', t: 'eher sauer' }; if (x <= 0.5) return { c: 'var(--k-ok)', t: 'ausgewogen' }; if (x < 1.5) return { c: 'var(--k-warn)', t: 'eher bitter' }; return { c: 'var(--k-bad)', t: 'deutlich bitter' }; };
  const freshOf = d => { if (d === null) return ['', 'Röstdatum fehlt']; if (d < 7) return ['warn', 'noch ruhen lassen']; if (d <= 42) return ['ok', 'bestes Fenster']; if (d <= 90) return ['warn', 'lässt nach']; return ['bad', 'alt – Süße begrenzt']; };
  const ageTxt = d => d === null ? 'Röstdatum fehlt' : d < 60 ? `${d} Tage` : `${Math.round(d / 30.4)} Monate`;
  const hasBest = b => b.bester && num(b.bester.nr) !== null;

  // Original-Illustration: Keramiktasse mit Crema von oben, Untertasse, eine Bohne
  const CUP = `
  <svg class="cup" viewBox="0 0 160 160" aria-hidden="true">
    <defs>
      <radialGradient id="kk-saucer" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#fbf8f3"/><stop offset=".75" stop-color="#e9e3da"/><stop offset="1" stop-color="#c9c0b3"/></radialGradient>
      <radialGradient id="kk-rim" cx="45%" cy="40%" r="60%"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ddd5ca"/></radialGradient>
      <radialGradient id="kk-crema" cx="42%" cy="40%" r="62%"><stop offset="0" stop-color="#e3b777"/><stop offset=".45" stop-color="#c98d4a"/><stop offset=".8" stop-color="#8a5326"/><stop offset="1" stop-color="#4e2b14"/></radialGradient>
      <linearGradient id="kk-bean" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7a4a2a"/><stop offset="1" stop-color="#3a2114"/></linearGradient>
    </defs>
    <ellipse cx="80" cy="84" rx="70" ry="66" fill="url(#kk-saucer)"/>
    <ellipse cx="80" cy="84" rx="52" ry="49" fill="none" stroke="#d6cec2" stroke-width="1.2"/>
    <path d="M128 70 q22 2 22 16 q0 14 -22 14" fill="none" stroke="url(#kk-rim)" stroke-width="9" stroke-linecap="round"/>
    <circle cx="78" cy="80" r="44" fill="url(#kk-rim)"/>
    <circle cx="78" cy="80" r="37" fill="url(#kk-crema)"/>
    <g fill="#5a3017" opacity=".28"><ellipse cx="96" cy="72" rx="6" ry="3.5" transform="rotate(30 96 72)"/><ellipse cx="62" cy="96" rx="7" ry="3" transform="rotate(-20 62 96)"/>
      <ellipse cx="88" cy="101" rx="4" ry="2.4"/><ellipse cx="58" cy="76" rx="3.5" ry="2"/><ellipse cx="101" cy="90" rx="3" ry="1.8"/></g>
    <ellipse cx="68" cy="68" rx="14" ry="9" fill="#f3d6a6" opacity=".28" transform="rotate(-25 68 68)"/>
    <circle cx="74" cy="62" r="1.6" fill="#fbecd2" opacity=".55"/><circle cx="83" cy="66" r="1.1" fill="#fbecd2" opacity=".5"/>
    <ellipse cx="78" cy="80" rx="37" ry="37" fill="none" stroke="#3a1e0d" stroke-opacity=".35" stroke-width="2"/>
    <g transform="translate(26 128) rotate(-28)"><ellipse cx="0" cy="0" rx="11" ry="7.5" fill="url(#kk-bean)"/>
      <path d="M-9 1 q5 -4 9 0 q4 4 9 0" fill="none" stroke="#1d0f07" stroke-width="1.6" stroke-linecap="round"/></g>
  </svg>`;
  const BEANICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="12" rx="6.5" ry="9" transform="rotate(30 12 12)" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8.5 16.5c2-3 5-6 7-9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  class KaffeeKarteV2 extends HTMLElement {
    setConfig(config) {
      if (!config || !Array.isArray(config.bohnen) || !config.bohnen.length) throw new Error('kaffee-karte-v2: bohnen fehlt');
      this._config = config;
      let sel = null;
      try { sel = localStorage.getItem('kaffee-karte:bohne'); } catch (e) {}
      this._bean = config.bohnen.find(b => b.id === sel) ? sel : (config.aktiv || config.bohnen[0].id);
      this._mode = null;
      if (!this.shadowRoot) {
        this.attachShadow({ mode: 'open' });
        this.shadowRoot.innerHTML = `<style>${CSS}</style><div class="wrap"></div><div class="ov" hidden><div class="dlg" role="dialog" aria-modal="true"></div></div>`;
        this.shadowRoot.addEventListener('click', e => this._click(e));
        this._ro = new ResizeObserver(() => this._layout());
        this._ro.observe(this);
      }
      this._render();
    }
    set hass(h) {
      const key = this._config ? [this._config.maschine, this._config.maschine_heute].map(e => e && h.states[e] ? h.states[e].state : '').join('|') : '';
      this._hass = h;
      if (key !== this._mkey) { this._mkey = key; this._render(); }
    }
    getCardSize() { return 12; }
    getGridOptions() { return { columns: 'full', rows: 'auto' }; }

    _layout() {
      const w = this.getBoundingClientRect().width;
      const wrap = this.shadowRoot && this.shadowRoot.querySelector('.wrap');
      if (!wrap || !w) return;
      const nar = w < 900;
      wrap.classList.toggle('narrow', nar);
      if (this._nar !== nar) { this._nar = nar; this._render(); }
    }
    _cw() { return this._nar ? 360 : 520; }
    _beanObj() { return this._config.bohnen.find(b => b.id === this._bean) || this._config.bohnen[0]; }

    // Zielzone: [rot | gelb | grün | gelb | rot] aus zonen [a,b,c,d] und skala [min,max]
    _zone(z, v) {
      if (!z || !Array.isArray(z.zonen) || z.zonen.length !== 4 || !Array.isArray(z.skala)) return '';
      const [mn, mx] = z.skala, [a, b, c, d] = z.zonen, P = x => Math.max(0, Math.min(100, (x - mn) / (mx - mn) * 100));
      const x = num(v);
      return `<div class="zone" aria-hidden="true"><i class="y" style="left:${P(a)}%;width:${P(d) - P(a)}%"></i><i class="g" style="left:${P(b)}%;width:${P(c) - P(b)}%"></i>${x === null ? '' : `<i class="m" style="left:calc(${P(x)}% - 1.5px)"></i>`}</div>`;
    }
    _zoneWord(z, v) {
      const x = num(v); if (!z || !z.zonen || x === null) return '';
      const [a, b, c, d] = z.zonen;
      return x < a ? 'deutlich unter dem Zielbereich' : x < b ? 'knapp unter dem Zielbereich' : x <= c ? 'im Zielbereich' : x <= d ? 'knapp über dem Zielbereich' : 'deutlich über dem Zielbereich';
    }
    _recipe(b) {
      const best = b.bester || {};
      if (this._mode === 'naechster' && b.naechster) return { ...best, ...b.naechster };
      return best;
    }

    _render() {
      if (!this._config || !this.shadowRoot) return;
      const c = this._config, b = this._beanObj();
      const best = b.bester || {}, nx = b.naechster || null, hb = hasBest(b);
      if (!this._mode) this._mode = nx ? 'naechster' : 'bester';
      if (this._mode === 'naechster' && !nx) this._mode = 'bester';
      const r = this._recipe(b), Z = b.ziele || {};
      const h = this._hass;
      const mOn = h && c.maschine && h.states[c.maschine] ? h.states[c.maschine].state === 'on' : null;
      const mToday = h && c.maschine_heute && h.states[c.maschine_heute] ? parseFloat(h.states[c.maschine_heute].state) : null;
      const mLabel = mOn === null ? 'Maschine: keine Daten' : (mOn ? 'Maschine an' : 'Maschine aus') + (isFinite(mToday) && mToday !== null ? ` · heute ${Math.round(mToday * 60)} min` : '');

      const d = daysSince(b.roestdatum), [fState, fText] = freshOf(d);
      const maxD = 240, pos = d === null ? 0 : Math.min(d, maxD) / maxD * 100;
      const ratio = num(r.tasse) !== null && num(r.dosis) ? num(r.tasse) / num(r.dosis) : null;
      const zRatio = isMilk(r.typ) ? Z.verhaeltnis_milch : Z.verhaeltnis;

      const changed = k => this._mode === 'naechster' && nx && nx[k] !== undefined && nx[k] !== best[k];
      const tile = (k, v, unit, n, key, hl, zone, wide) =>
        `<button class="tile${hl ? ' hl' : ''}${wide ? ' wide' : ''}" data-info="${key}"><div class="k">${k}</div><div class="v">${v}${unit && v !== '–' ? `<small>${unit}</small>` : ''}</div>${n ? `<div class="n">${n}</div>` : ''}${zone || ''}</button>`;

      const modeBtns = `${nx ? `<button data-mode="naechster" aria-pressed="${this._mode === 'naechster'}">${hb ? 'Nächster Shot' : 'Startrezept'} #${esc(nx.nr)}</button>` : ''}${hb ? `<button data-mode="bester" aria-pressed="${this._mode === 'bester'}">Bester Bezug #${esc(best.nr)}</button>` : ''}`;
      const n = c.bohnen.length;
      const head = `
        <div class="panel">
          <div class="head">${CUP}
            <div>
              <div class="eyebrow">${esc(b.roesterei || '')}${b.koffein === 'decaf' ? ' · entkoffeiniert' : ''}</div>
              <div class="title">${esc(b.name)}</div>
              <div class="sub">${esc(b.sorte || '')}</div>
            </div>
          </div>
          <div class="chips">
            <button class="chip pick" data-pick="1">${BEANICON}Bohne wechseln <span class="cnt">· ${n}</span></button>
            <button class="chip machine${mOn ? ' on' : ''}" data-more="${esc(c.maschine || '')}"><span class="dot"></span>${esc(mLabel)}</button>
          </div>
          ${modeBtns ? `<div class="seg" role="group" aria-label="Rezept">${modeBtns}</div>` : ''}
          ${this._mode === 'naechster' && nx && nx.aenderung ? `<div class="change"><b>${hb ? 'Einzige Änderung:' : 'Start:'}</b> ${esc(nx.aenderung)}</div>` : ''}
          ${!hb && !nx ? '<div class="hint">Für diese Bohne gibt es noch kein Rezept.</div>' : ''}
          ${!hb && nx ? '<div class="hint">Noch kein guter Bezug. Nach dem ersten Shot Ergebnis und Geschmack nachtragen.</div>' : ''}
          <div class="tiles">
            ${tile('Dosis', fmt(r.dosis), 'g', esc(r.sieb || best.sieb || ''), 'dosis', changed('dosis'), this._zone(Z.dosis, r.dosis))}
            ${tile('Varia VS3', fmt(r.mahlgrad, num(r.mahlgrad) !== null && Math.round(num(r.mahlgrad) * 10) !== num(r.mahlgrad) * 10 ? 2 : 1), '', 'Mahlgrad', 'mahlgrad', changed('mahlgrad'), this._zone(Z.mahlgrad, r.mahlgrad))}
            ${tile('Temperatur', fmt(r.temp, 0), '°C', 'Oracle Touch', 'temp', changed('temp'), this._zone(Z.temp, r.temp))}
            ${tile('Stopp auf Waage', fmt(r.stopp, 0), 'g', num(r.nachtropfen) !== null ? `Nachtropfen ~${fmt(r.nachtropfen, 0)} g` : 'Nachtropfen nicht gemessen', 'stopp', changed('stopp'))}
            ${tile('In der Tasse', fmt(r.tasse, this._mode === 'naechster' ? 0 : 1), 'g', esc(r.ratio || (ratio ? '1 : ' + fmt(ratio, 1) : '')), 'tasse', changed('tasse'), this._zone(zRatio, ratio))}
            ${tile('Pumpenzeit', esc(r.zeit || '–'), 's', r.tropfen ? `erste Tropfen ~${esc(r.tropfen)} s` : '', 'zeit', changed('zeit'), this._zone(Z.zeit, zeitMid(r)))}
            ${tile('Modus', esc(r.modus || 'Manuell'), '', 'einmal starten', 'modus', false, '', true)}
          </div>
          <div class="line"><span>Wasser: <b>${esc(r.wasser || b.wasser || '–')}</b></span></div>
          <div class="steps"><div class="eyebrow">Ablauf</div><ol>
            <li><span>Maschine vorheizen${num(r.temp) !== null ? `, <b>${fmt(r.temp, 0)} °C</b> einstellen` : ''}</span></li>
            <li><span><b>${fmt(r.dosis)} g</b> Bohnen wiegen, danach ein Sprühstoß Wasser</span></li>
            <li><span>Varia auf <b>${fmt(r.mahlgrad, 2).replace(/0$/, '')}</b>, mahlen</span></li>
            <li><span>WDT bis zum Boden, Oberfläche glatt ziehen</span></li>
            <li><span>Auf der Arbeitsplatte gerade tampen</span></li>
            <li><span>Leerbezug ca. 15 s, Tasse auf die Waage, tarieren</span></li>
            <li><span>„${esc(r.modus || 'Manuell')}“ einmal starten</span></li>
            <li><span>${num(r.stopp) !== null ? `Bei <b>${fmt(r.stopp, 0)} g</b> stoppen – ergibt ca. <b>${fmt(r.tasse, 0)} g</b>` : `Kurz vor <b>${fmt(r.tasse, 0)} g</b> in der Tasse stoppen`}</span></li>
          </ol></div>
        </div>`;

      const right = `
        <div class="stack">
          ${this._shots(b)}
          ${this._curve(b)}
          <div class="panel fresh state-${fState}" data-info="frische" style="cursor:pointer">
            <div class="eyebrow">Frische</div>
            <div class="big">${d === null ? '–' : d}<span class="muted" style="font-size:15px;font-weight:500"> Tage seit Röstung</span></div>
            <div class="sub">${esc(fText)}${b.roestdatum ? ` · Röstung ${esc(dateDe(b.roestdatum))}` : ' · steht auf dem Beutel'}${b.mhd ? ` · MHD ${esc(dateDe(b.mhd))}` : ''}</div>
            ${d === null ? '' : `<div class="bar">
              <span style="width:${7 / maxD * 100}%;background:rgba(224,166,64,.35)"></span>
              <span style="width:${35 / maxD * 100}%;background:rgba(143,179,122,.55)"></span>
              <span style="width:${48 / maxD * 100}%;background:rgba(224,166,64,.45)"></span>
              <span style="flex:1;background:rgba(224,106,79,.35)"></span>
              <i class="mk" style="left:calc(${pos}% - 1px)"></i>
            </div>
            <div class="scale"><span>0</span><span>6 Wo.</span><span>3 Mon.</span><span>8 Mon.</span></div>`}
          </div>
          <div class="panel" data-info="bohne" style="cursor:pointer">
            <div class="eyebrow">Im Glas</div>
            ${(b.aromen || []).length ? `<div class="notes">${b.aromen.map(a => `<span class="note">${esc(a)}</span>`).join('')}</div>` : ''}
            <div class="taste">${esc(best.geschmack || (hb ? '' : 'Noch nicht probiert.'))}</div>
            ${(b.herkunft || []).length ? `<dl>${b.herkunft.map(x => `<dt>${esc(x.land)}</dt><dd>${esc(x.text)}</dd>`).join('')}</dl>` : ''}
          </div>
        </div>`;

      const wrap = this.shadowRoot.querySelector('.wrap');
      wrap.innerHTML = `<div class="grid">${head}${right}</div>`;
      this._layout();
    }

    _shotRow(b, s) {
      const t = tasteOf(s.geschmack), rat = num(s.tasse) !== null && num(s.dosis) ? num(s.tasse) / num(s.dosis) : null;
      const parts = [s.typ || 'Bezug', num(s.mahlgrad) !== null ? 'Varia ' + fmt(s.mahlgrad, 1) : null, num(s.temp) !== null ? fmt(s.temp, 0) + ' °C' : null].filter(Boolean).join(' · ');
      const res = `${fmt(s.dosis)} → ${fmt(s.tasse)} g${rat ? ' (1:' + fmt(rat, 1) + ')' : ''}${num(s.zeit) !== null ? ' · ' + fmt(s.zeit, num(s.zeit) % 1 ? 1 : 0) + ' s' : ''}`;
      return `<button class="shot${s.bester ? ' best' : ''}" data-shot="${esc(s.nr)}"><span class="nr">#${esc(s.nr)}</span>
        <span class="t">${esc(parts)}<span class="s2">${esc(res)}</span></span>
        <span class="r">${esc(s.datum ? dateShort(s.datum) : '')}<i class="dotv" style="background:${t.c}" title="${esc(t.t)}"></i></span></button>`;
    }

    _shots(b) {
      const L = (b.bezuege || []).slice().reverse();
      if (!L.length) return `<div class="panel"><div class="eyebrow">Bezüge</div><div class="empty">Noch keine Bezüge erfasst. ${b.naechster ? `Erster Versuch: Startrezept #${esc(b.naechster.nr)} links.` : ''}</div></div>`;
      const show = L.slice(0, 4);
      return `<div class="panel"><div class="eyebrow">Bezüge · ${L.length}</div>
        ${this._path(b)}
        <div class="shots">${show.map(s => this._shotRow(b, s)).join('')}</div>
        ${L.length > show.length ? `<button class="more" data-allshots="1">Alle ${L.length} Bezüge</button>` : ''}
      </div>`;
    }

    // Verlauf: Pumpenzeit (x) gegen Verhältnis (y), grünes Zielfeld aus den Zielzonen
    _path(b) {
      const Z = b.ziele || {}, zt = Z.zeit, zr = Z.verhaeltnis;
      const P = (b.bezuege || []).map(s => ({ s, x: num(s.zeit), y: num(s.tasse) !== null && num(s.dosis) ? num(s.tasse) / num(s.dosis) : null })).filter(p => p.x !== null && p.y !== null);
      if (P.length < 2 || !zt || !zr) return '';
      const W = this._cw(), H = this._nar ? 170 : 190, L = 40, R = 12, T = 12, B = 30;
      const x0 = Math.min(zt.skala[0], ...P.map(p => p.x)) - 1, x1 = Math.max(zt.skala[1], ...P.map(p => p.x)) + 1;
      const yCap = Math.max(zr.skala[1], 3.2), y0 = Math.min(zr.skala[0], ...P.map(p => p.y)) - .1, y1 = Math.min(Math.max(zr.skala[1], ...P.map(p => p.y)) + .1, yCap);
      const X = x => L + (x - x0) / (x1 - x0) * (W - L - R), Y = y => H - B - (Math.min(y, y1) - y0) / (y1 - y0) * (H - T - B);
      let g = `<rect x="${X(zt.zonen[0])}" y="${Y(zr.zonen[3])}" width="${X(zt.zonen[3]) - X(zt.zonen[0])}" height="${Y(zr.zonen[0]) - Y(zr.zonen[3])}" fill="rgba(224,166,64,.10)"/>`;
      g += `<rect x="${X(zt.zonen[1])}" y="${Y(zr.zonen[2])}" width="${X(zt.zonen[2]) - X(zt.zonen[1])}" height="${Y(zr.zonen[1]) - Y(zr.zonen[2])}" fill="rgba(143,179,122,.22)" stroke="rgba(143,179,122,.7)" stroke-dasharray="4 3" rx="4"/>`;
      for (let t = Math.ceil(x0 / 5) * 5; t <= x1; t += 5) g += `<text x="${X(t)}" y="${H - 10}" text-anchor="middle" font-size="11" fill="#8a7862">${t}</text>`;
      for (let v = Math.ceil(y0 * 2) / 2; v <= y1 + 1e-9; v += .5) g += `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="rgba(217,179,106,.08)"/><text x="${L - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="#8a7862">1:${fmt(v, 1)}</text>`;
      const line = P.map((p, i) => `${i ? 'L' : 'M'}${X(p.x).toFixed(1)} ${Y(p.y).toFixed(1)}`).join(' ');
      g += `<path d="${line}" fill="none" stroke="rgba(212,173,98,.45)" stroke-width="1.5" stroke-dasharray="3 4"/>`;
      P.forEach((p, i) => {
        const t = tasteOf(p.s.geschmack), last = i === P.length - 1, cx = X(p.x).toFixed(1), cy = Y(p.y).toFixed(1);
        g += `<circle cx="${cx}" cy="${cy}" r="${p.s.bester ? 7 : 5}" fill="${t.c}" stroke="${p.s.bester ? '#d4ad62' : '#120d0a'}" stroke-width="${p.s.bester ? 2.5 : 1.5}"/>`;
        if (last || p.s.bester || P.length <= 6) g += `<text x="${(+cx + 9).toFixed(1)}" y="${(+cy - 7).toFixed(1)}" font-size="11" fill="#efe4d0" font-weight="600">#${esc(p.s.nr)}</text>`;
        if (p.y > y1) g += `<text x="${cx}" y="${T + 10}" text-anchor="middle" font-size="11" fill="#e06a4f">↑</text>`;
      });
      return `<div class="path" data-info="verlauf" style="cursor:pointer;margin-top:6px"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Bezüge: Pumpenzeit gegen Verhältnis">${g}
        <text x="${W - R}" y="${H - 0.5}" text-anchor="end" font-size="11" fill="#8a7862">Sekunden</text></svg>
        <div class="legend"><span><i style="background:rgba(143,179,122,.7);height:8px"></i>Zielfeld Zeit × Verhältnis</span><span><i style="background:var(--k-ok);height:8px;width:8px;border-radius:50%"></i>ausgewogen</span><span><i style="background:var(--k-warn);height:8px;width:8px;border-radius:50%"></i>eher sauer/bitter</span></div></div>`;
    }

    _curve(b) {
      const pts = (b.bester && b.bester.kurve) || [];
      if (pts.length < 2) return '';
      const W = this._cw(), H = this._nar ? 180 : 210, L = 40, R = 14, T = 14, B = 34;
      const nx = b.naechster || {};
      const tMax = Math.max(32, ...pts.map(p => p[0]), (num(nx.zeit_bis) || 0) + 2);
      const gMax = Math.max(40, ...pts.map(p => p[1]), (num(nx.tasse) || 0) + 4);
      const X = t => L + t / tMax * (W - L - R), Y = g => H - B - g / gMax * (H - T - B);
      const path = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join(' ');
      const area = `${path} L${X(pts[pts.length - 1][0]).toFixed(1)} ${Y(0)} L${X(pts[0][0]).toFixed(1)} ${Y(0)} Z`;
      let grid = '';
      for (let g = 0; g <= gMax; g += 10) grid += `<line x1="${L}" x2="${W - R}" y1="${Y(g)}" y2="${Y(g)}" stroke="rgba(217,179,106,.10)"/><text x="${L - 8}" y="${Y(g) + 4}" text-anchor="end" font-size="11" fill="#8a7862">${g}</text>`;
      for (let t = 0; t <= tMax; t += 5) grid += `<text x="${X(t)}" y="${H - 12}" text-anchor="middle" font-size="11" fill="#8a7862">${t}</text>`;
      let target = '';
      if (nx.tasse && nx.zeit_von && nx.zeit_bis) {
        const x1 = X(num(nx.zeit_von)), x2 = X(num(nx.zeit_bis)), y = Y(nx.tasse);
        target = `<rect x="${x1}" y="${y - 6}" width="${Math.max(x2 - x1, 10)}" height="12" rx="6" fill="rgba(212,173,98,.18)" stroke="#d4ad62" stroke-dasharray="4 3"/>
          <text x="${(x1 + x2) / 2}" y="${y - 12}" text-anchor="middle" font-size="11" fill="#d4ad62" font-weight="600">Ziel #${esc(nx.nr)}: ${fmt(nx.tasse, 0)} g</text>`;
      }
      const last = pts[pts.length - 1];
      return `<div class="panel curve" data-info="kurve" style="cursor:pointer">
        <div class="eyebrow">Durchlauf Bezug #${esc(b.bester.nr)} · ${esc(dateDe(b.bester.datum))}</div>
        <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Gewicht über Pumpenzeit">
          <defs><linearGradient id="kk-area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c98d4a" stop-opacity=".45"/><stop offset="1" stop-color="#c98d4a" stop-opacity="0"/></linearGradient></defs>
          ${grid}
          <path d="${area}" fill="url(#kk-area)"/>
          <path d="${path}" fill="none" stroke="#d4ad62" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
          <circle cx="${X(last[0])}" cy="${Y(last[1])}" r="4" fill="#efe4d0"/>
          <text x="${X(last[0]) + 8}" y="${Y(last[1]) + 18}" text-anchor="start" font-size="12" fill="#efe4d0" font-weight="600">${fmt(last[1])} g</text>
          ${target}
          <text x="${W - R}" y="${H - 1}" text-anchor="end" font-size="11" fill="#8a7862">Sekunden</text>
        </svg>
        <div class="legend"><span><i style="background:#d4ad62"></i>Gramm in der Tasse über Pumpenzeit</span>${target ? '<span><i style="background:rgba(212,173,98,.4);height:8px"></i>Zielfenster nächster Shot</span>' : ''}</div>
      </div>`;
    }

    _picker() {
      const c = this._config, cur = this._beanObj();
      const row = b => {
        const d = daysSince(b.roestdatum), hb = hasBest(b), n = (b.bezuege || []).length, bs = b.bester || {};
        const tags = [b.id === c.aktiv ? '<span class="tag open">offen</span>' : '', b.koffein === 'decaf' ? '<span class="tag decaf">decaf</span>' : '', !n ? '<span class="tag new">neu</span>' : ''].join('');
        const st = hb ? `Bester <b>#${esc(bs.nr)}</b>${bs.ratio ? ' · ' + esc(bs.ratio) : ''}${bs.zeit ? ' · ' + esc(bs.zeit) + ' s' : ''}${num(bs.temp) !== null ? ' · ' + fmt(bs.temp, 0) + ' °C' : ''}` : (b.naechster ? `Startrezept: <b>${fmt(b.naechster.dosis)} g · Varia ${fmt(b.naechster.mahlgrad)} · ${fmt(b.naechster.temp, 0)} °C</b>` : 'noch kein Rezept');
        return `<button class="bean" data-bean="${esc(b.id)}" aria-pressed="${b.id === cur.id}">
          <span><span class="bn">${esc(b.name)}</span><br><span class="muted" style="font-size:12px">${esc(b.roesterei || '')}</span></span>
          <span class="bt">${tags}</span>
          <span class="bs">${st} · ${n} ${n === 1 ? 'Bezug' : 'Bezüge'} · ${esc(ageTxt(d))}${(b.aromen || []).length ? '<br>' + esc(b.aromen.slice(0, 3).join(' · ')) : ''}</span>
        </button>`;
      };
      const groups = [['Mit Koffein', c.bohnen.filter(b => b.koffein !== 'decaf')], ['Entkoffeiniert', c.bohnen.filter(b => b.koffein === 'decaf')]];
      return `<div class="eyebrow">Kaffee</div><h3>Bohne wählen</h3>
        ${groups.filter(g => g[1].length).map(g => `<div class="grp">${g[0]} · ${g[1].length}</div>${g[1].map(row).join('')}`).join('')}
        <p class="muted" style="font-size:12px;margin-top:12px">„offen“ ist die laut Konfiguration angebrochene Tüte. Die Auswahl merkt sich dieses Gerät.</p>
        <button class="close">Schließen</button>`;
    }

    _shotInfo(b, nr) {
      const s = (b.bezuege || []).find(x => String(x.nr) === String(nr)); if (!s) return null;
      const Z = b.ziele || {}, rat = num(s.tasse) !== null && num(s.dosis) ? num(s.tasse) / num(s.dosis) : null, t = tasteOf(s.geschmack);
      const zr = isMilk(s.typ) ? Z.verhaeltnis_milch : Z.verhaeltnis;
      const kv = [['Datum', s.datum ? dateDe(s.datum) : 'unbekannt'], ['Getränk', s.typ || '–'], ['Varia', fmt(s.mahlgrad)], ['Dosis', fmt(s.dosis) + ' g'], ['Temperatur', num(s.temp) !== null ? fmt(s.temp, 0) + ' °C' : 'nicht notiert'],
        ['In der Tasse', fmt(s.tasse) + ' g' + (rat ? ` (1:${fmt(rat, 1)}, ${this._zoneWord(zr, rat)})` : '')], ['Pumpenzeit', num(s.zeit) !== null ? `${fmt(s.zeit, 1)} s (${this._zoneWord(Z.zeit, s.zeit)})` : '–'],
        ['Erste Tropfen', num(s.tropfen) !== null ? fmt(s.tropfen, 1) + ' s' : '–'], ['Fluss', num(s.fluss) !== null ? fmt(s.fluss, 1) + ' g/s' : '–'], ['Geschmack', t.t + (s.kratzig ? ', kratzig' : '')]];
      return `<div class="eyebrow">${esc(b.name)}</div><h3>Bezug #${esc(s.nr)}${s.bester ? ' · bester' : ''}</h3>
        <div class="kv">${kv.map(([k, v]) => `<span>${esc(k)}</span><span>${esc(v)}</span>`).join('')}</div>
        ${s.notiz ? `<p>${esc(s.notiz)}</p>` : ''}<button class="close">Schließen</button>`;
    }

    _info(key) {
      const b = this._beanObj(), best = b.bester || {}, nx = b.naechster || {}, r = this._recipe(b), Z = b.ziele || {};
      const tips = (b.hinweise || {});
      const zw = (z, v, unit) => { const w = this._zoneWord(z, v); return w && z.zonen ? ` Dieser Wert liegt ${w} (grün ${fmt(z.zonen[1], 1)}–${fmt(z.zonen[2], 1)}${unit}).` : ''; };
      const ratio = num(r.tasse) !== null && num(r.dosis) ? num(r.tasse) / num(r.dosis) : null;
      const T = {
        dosis: ['Dosis', `Bohnen vor dem Mahlen exakt wiegen, danach ein Sprühstoß Wasser gegen statische Aufladung. ${best.sieb ? `Sieb: ${best.sieb}.` : ''}${zw(Z.dosis, r.dosis, ' g')}`],
        mahlgrad: ['Mahlgrad Varia VS3', `Anschlag der Mahlscheiben liegt bei etwa 0,3–0,4 – nie darunter einschalten. Feiner = langsamer und mehr Extraktion. ${tips.mahlgrad || ''}${zw(Z.mahlgrad, r.mahlgrad, '')}`],
        temp: ['Brühtemperatur', `Änderung um 1 °C ist an der Oracle in 30–60 s erreicht. ${tips.temp || ''}${zw(Z.temp, r.temp, ' °C')}`],
        stopp: ['Stopp auf der Waage', num(best.nachtropfen) !== null ? `Pumpe so stoppen, dass mit dem Nachtropfen das Ziel in der Tasse erreicht wird. Bei dieser Bohne tropfen etwa ${fmt(best.nachtropfen, 0)} g nach.` : 'Nachtropfen für diese Bohne noch nicht gemessen: beim ersten Bezug Stoppwert und Endgewicht notieren.'],
        tasse: ['In der Tasse', `Verhältnis = Gramm in der Tasse geteilt durch Dosis. ${tips.verhaeltnis || ''}${ratio ? zw(isMilk(r.typ) ? Z.verhaeltnis_milch : Z.verhaeltnis, ratio, '') : ''}`],
        zeit: ['Pumpenzeit', `Zeit ab Pumpenstart, nicht ab erstem Tropfen. Läuft der Shot deutlich schneller, eine Stufe feiner; deutlich langsamer, eine Stufe gröber.${zw(Z.zeit, zeitMid(r), ' s')}`],
        modus: ['Modus', 'An der Oracle Touch immer „Manuell“ und nur einmal starten. Ein Doppelstart nässt den Puck vor und lässt ihn reißen.'],
        frische: ['Frische', b.roestdatum ? `Röstung am ${dateDe(b.roestdatum)}. Espresso ist meist 1–6 Wochen nach der Röstung am besten. Danach braucht die Bohne einen feineren Mahlgrad, die Crema wird dünner, Süße und Aroma lassen nach. ${tips.frische || ''}` : `Röstdatum nicht erfasst – es steht auf dem Beutel. ${tips.frische || ''}`],
        kurve: ['Durchlauf', `Gemessen per Video: Waage über Pumpenzeit. Flacher Anfang = Vorbrühen, danach gleichmäßige Steigung ohne Knick = gleichmäßiger Puck. ${nx.nr ? `Gestrichelt: Zielfenster für Shot #${nx.nr}.` : ''}`],
        verlauf: ['Weg zum Ziel', 'Jeder Punkt ist ein Bezug: rechts = längere Pumpenzeit, oben = mehr in der Tasse je Gramm Kaffee. Das grüne Feld ist der Zielbereich dieser Bohne, Farbe des Punkts = Geschmack (grün ausgewogen, gelb/rot sauer oder bitter), goldener Rand = bester Bezug. Pfeil nach oben: Wert liegt über dem Diagramm.'],
        bohne: ['Über die Bohne', `${b.beschreibung || ''}`],
      };
      const i = T[key]; if (!i) return null;
      return `<div class="eyebrow">${esc(b.name)}</div><h3>${esc(i[0])}</h3><p>${esc(i[1])}</p><button class="close">Schließen</button>`;
    }

    _open(html) { if (!html) return; const ov = this.shadowRoot.querySelector('.ov'); this.shadowRoot.querySelector('.dlg').innerHTML = html; ov.hidden = false; }

    _click(e) {
      const ov = this.shadowRoot.querySelector('.ov');
      const t = e.target.closest('[data-bean],[data-pick],[data-mode],[data-info],[data-more],[data-shot],[data-allshots],.close,.ov');
      if (!t) return;
      if (t.classList.contains('close') || (t === ov && e.target === ov)) { ov.hidden = true; return; }
      if (t.dataset.bean) { this._bean = t.dataset.bean; this._mode = null; try { localStorage.setItem('kaffee-karte:bohne', this._bean); } catch (x) {} ov.hidden = true; this._render(); return; }
      if (t.dataset.pick) { this._open(this._picker()); return; }
      if (t.dataset.mode) { this._mode = t.dataset.mode; this._render(); return; }
      if (t.dataset.more) { this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId: t.dataset.more }, bubbles: true, composed: true })); return; }
      if (t.dataset.shot) { this._open(this._shotInfo(this._beanObj(), t.dataset.shot)); return; }
      if (t.dataset.allshots) { const b = this._beanObj(); this._open(`<div class="eyebrow">${esc(b.name)}</div><h3>Alle Bezüge</h3><div class="shots">${(b.bezuege || []).slice().reverse().map(s => this._shotRow(b, s)).join('')}</div><button class="close">Schließen</button>`); return; }
      if (t.dataset.info) this._open(this._info(t.dataset.info));
    }
  }

  customElements.define(TAG, KaffeeKarteV2);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: TAG, name: 'Kaffee – Bohnen & Rezepte v2', description: 'Bohnenwahl, Zielzonen, Bezüge mit Verlauf, Frische' });
})();

/* ha-kaffee-karten.js – Eingabe neuer Espresso-Bezüge für Home Assistant (Marketplace-Karte)
 * v1.1.0 02.12.2026: „Rezept übernehmen“ nimmt bei Spannen (z. B. 24–27 s) die Mitte.
 * v1.0.0 02.12.2026: erste Fassung.
 * Bedient nur Helfer input_*.kaffee_* (setzt Werte auf Tippen/Schieben) und startet
 * script.kaffee_bezug_speichern (schreibt den Bezug nach todo.kaffee_bezuge).
 * Keine Hintergrund-Logik: Es wird nur geschrieben, wenn jemand bedient.
 * Zielbereiche (Ampel) liest die Karte aus der Kaffee-Karte im selben Stapel
 * (Konfiguration bohnen[].ziele / bester / naechster) – keine zweite Datenquelle.
 * Rückweg: Karte aus dem Dashboard entfernen, Paket im Marketplace deinstallieren.
 */
(() => {
  const TAG = 'kaffee-eingabe';
  if (customElements.get(TAG)) return;

  const E = {
    bohne: 'input_select.kaffee_bohne', getraenk: 'input_select.kaffee_getrank', modus: 'input_select.kaffee_bruhmodus',
    sieb: 'input_select.kaffee_sieb', notiz: 'input_text.kaffee_notiz', script: 'script.kaffee_bezug_speichern',
    liste: 'todo.kaffee_bezuge',
  };
  const N = id => 'input_number.kaffee_' + id;
  const MILCH = ['Cappuccino', 'Flat White', 'Caffè Latte', 'Cortado'];

  // Zubereitung: [helper-id, Beschriftung, Einheit, Nachkommastellen, Zonen-Schlüssel, Wort tief, Wort hoch]
  const PREP = [
    ['dosis', 'Dosis', 'g', 1, 'dosis', 'zu wenig', 'zu viel'],
    ['spruhstosse', 'Sprühstöße', '', 0, null, '', ''],
    ['mahlgrad', 'Mahlgrad Varia', '', 1, 'mahlgrad', 'zu fein', 'zu grob'],
    ['temperatur', 'Temperatur', '°C', 0, 'temp', 'zu kalt', 'zu heiß'],
    ['gramm_tasse', 'In der Tasse', 'g', 1, 'tasse', 'zu kurz', 'zu lang'],
    ['pumpenzeit', 'Pumpenzeit', 's', 0, 'zeit', 'zu schnell', 'zu langsam'],
    ['erste_tropfen', 'Erste Tropfen', 's', 1, 'tropfen', 'zu früh', 'zu spät'],
    ['volumen', 'Volumen (Oracle)', 'ml', 0, null, '', ''],
    ['milchtemperatur', 'Milchtemperatur', '°C', 0, 'milch', 'zu kühl', 'zu heiß'],
  ];
  // Geschmack: feste Zonen auf der Skala 0–5 bzw. 1–10 (einseitig, wo sinnvoll)
  const TASTE = [
    ['saure', 'Säure', 'saeure', [-1, -0.5, 2.5, 3.5], 'zu sauer'],
    ['bitterkeit', 'Bitterkeit', 'bitter', [-1, -0.5, 2.5, 3.5], 'zu bitter'],
    ['susse', 'Süße', 'suesse', [1.5, 2.5, 6, 7], 'zu wenig süß'],
    ['korper', 'Körper', 'koerper', [0.5, 1.5, 4.5, 5.5], 'zu dünn'],
    ['adstringenz', 'Kratzig im Hals', 'adstr', [-1, -0.5, 0.5, 2.5], 'kratzig'],
    ['gesamturteil', 'Gesamturteil', 'gesamt', [4.5, 6.5, 11, 12], 'mäßig'],
  ];
  const ZONE_MILCH = { zonen: [52, 55, 62, 66] };

  const CSS = `
  :host{display:block;--k-bg:#120d0a;--k-panel:#1c1511;--k-panel2:#241b15;--k-line:rgba(217,179,106,.18);
    --k-gold:#d4ad62;--k-gold2:#b8893f;--k-cream:#efe4d0;--k-mute:#a8957b;--k-dim:#7d6c58;
    --k-ok:#8fb37a;--k-warn:#e0a640;--k-bad:#e06a4f;
    --k-serif:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;
    --k-sans:var(--sans,"Inter",system-ui,sans-serif);font-family:var(--k-sans);color:var(--k-cream)}
  *{box-sizing:border-box}
  .wrap{background:radial-gradient(900px 400px at 85% -10%,rgba(212,173,98,.08),transparent 60%),var(--k-bg);
    border-radius:20px;border:1px solid var(--k-line);padding:20px;max-width:1480px;margin:16px auto 0}
  .wrap.narrow{padding:8px;border-radius:16px;margin-top:10px}
  .top{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:14px}
  .narrow .top{padding:6px 6px 0}
  .eyebrow{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:var(--k-gold);font-weight:600}
  h2{font-family:var(--k-serif);font-weight:500;font-size:28px;margin:4px 0 0}
  .narrow h2{font-size:24px}
  .muted{color:var(--k-mute)} .sub{font-size:13px;color:var(--k-mute)}
  .grid{display:grid;gap:16px;grid-template-columns:repeat(3,minmax(0,1fr))}
  .narrow .grid{grid-template-columns:1fr;gap:10px}
  .panel{background:linear-gradient(180deg,var(--k-panel2),var(--k-panel));border:1px solid var(--k-line);border-radius:16px;padding:16px}
  .narrow .panel{padding:14px}
  .sel{display:grid;gap:10px}
  .f-l{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--k-mute);margin-bottom:6px}
  label.f{display:grid;gap:6px;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--k-mute)}
  select,input[type=text]{min-height:44px;width:100%;border-radius:12px;border:1px solid var(--k-line);background:rgba(0,0,0,.25);
    color:var(--k-cream);font:500 15px var(--k-sans);padding:0 12px;letter-spacing:0;text-transform:none}
  select:focus,input[type=text]:focus{outline:2px solid var(--k-gold);outline-offset:1px}
  .chips{display:flex;flex-wrap:wrap;gap:8px}
  .chip{min-height:44px;padding:0 14px;border-radius:22px;border:1px solid var(--k-line);background:rgba(255,255,255,.02);
    color:var(--k-cream);font:600 14px var(--k-sans);cursor:pointer}
  .chip[aria-pressed="true"]{background:linear-gradient(135deg,var(--k-gold),var(--k-gold2));color:#1a120c;border-color:transparent}
  .btn{min-height:44px;padding:0 16px;border-radius:12px;border:1px solid var(--k-gold);background:transparent;color:var(--k-gold);
    font:600 14px var(--k-sans);cursor:pointer}
  .btn.primary{background:linear-gradient(135deg,var(--k-gold),var(--k-gold2));color:#1a120c;border-color:transparent;font-size:16px;min-height:52px;width:100%}
  .btn:disabled{opacity:.5;cursor:default}
  .row{padding:10px 0;border-bottom:1px solid rgba(217,179,106,.08)}
  .row:last-child{border-bottom:0}
  .rh{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
  .rl{font-size:13px;color:var(--k-mute)}
  .rv{font-size:22px;font-weight:650;font-variant-numeric:tabular-nums}
  .rv small{font-size:13px;color:var(--k-mute);font-weight:500;margin-left:3px}
  .rv .x{font-size:12px;color:var(--k-gold);font-weight:600;margin-left:8px}
  .rc{display:grid;grid-template-columns:44px minmax(0,1fr) 44px;gap:8px;align-items:center;margin-top:6px}
  .pm{width:44px;height:44px;border-radius:12px;border:1px solid var(--k-line);background:rgba(0,0,0,.25);color:var(--k-gold);
    font:600 20px/1 var(--k-sans);cursor:pointer}
  .rw{font-size:12px;margin-top:4px;min-height:16px;color:var(--k-dim)}
  .rw.y{color:var(--k-warn);font-weight:600} .rw.r{color:var(--k-bad);font-weight:700} .rw.g{color:var(--k-ok)}
  input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:44px;background:transparent;margin:0;cursor:pointer}
  input[type=range]::-webkit-slider-runnable-track{height:10px;border-radius:6px;background:var(--trk,rgba(255,255,255,.12))}
  input[type=range]::-moz-range-track{height:10px;border-radius:6px;background:var(--trk,rgba(255,255,255,.12))}
  input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:26px;height:26px;margin-top:-8px;border-radius:50%;
    background:#fff;border:3px solid #120d0a;box-shadow:0 0 0 2px var(--k-gold),0 2px 8px rgba(0,0,0,.5)}
  input[type=range]::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:#fff;border:3px solid #120d0a;box-shadow:0 0 0 2px var(--k-gold)}
  input[type=range]:focus-visible{outline:2px solid var(--k-gold);outline-offset:2px;border-radius:8px}
  .diag{margin-top:12px;padding:12px;border-radius:12px;background:rgba(212,173,98,.08);border-left:3px solid var(--k-gold);font-size:14px;line-height:1.45}
  .diag.ok{border-left-color:var(--k-ok);background:rgba(143,179,122,.08)}
  .diag b{color:var(--k-gold)}
  .save{display:grid;gap:10px;margin-top:16px}
  .msg{font-size:13px;color:var(--k-ok);min-height:18px;text-align:center}
  .msg.err{color:var(--k-bad)}
  .last{margin-top:16px}
  .li{display:flex;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid rgba(217,179,106,.08);font-size:13px}
  .li:last-child{border-bottom:0}
  .dot{width:10px;height:10px;border-radius:50%;flex:none;background:var(--k-dim)}
  .dot.g{background:var(--k-ok)} .dot.y{background:var(--k-warn)} .dot.r{background:var(--k-bad)}
  .li span{flex:1;font-variant-numeric:tabular-nums}
  .hint{font-size:12px;color:var(--k-dim);margin-top:8px;line-height:1.4}
  `;

  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = (n, d) => (n === null || n === undefined || isNaN(n)) ? '–' : Number(n).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
  const rate = (v, z) => {
    if (v === null || v === undefined || isNaN(v) || !z) return 'na';
    if (v < z[0] || v > z[3]) return 'r';
    if (v < z[1] || v > z[2]) return 'y';
    return 'g';
  };
  const RANK = { na: 0, g: 1, y: 2, r: 3 };

  class KaffeeEingabe extends HTMLElement {
    setConfig(config) {
      this._config = config || {};
      if (!this.shadowRoot) {
        this.attachShadow({ mode: 'open' });
        this.shadowRoot.innerHTML = `<style>${CSS}</style><div class="wrap"></div>`;
        this.shadowRoot.addEventListener('click', e => this._click(e));
        this.shadowRoot.addEventListener('input', e => this._input(e));
        this.shadowRoot.addEventListener('change', e => this._change(e));
        this._ro = new ResizeObserver(() => this._layout());
        this._ro.observe(this);
      }
      this._render();
    }
    getCardSize() { return 14; }
    getGridOptions() { return { columns: 'full', rows: 'auto' }; }

    set hass(h) {
      this._hass = h;
      const ids = [E.bohne, E.getraenk, E.modus, E.sieb, E.notiz, E.liste, E.script,
        ...PREP.map(p => N(p[0])), ...TASTE.map(t => N(t[0]))];
      const key = ids.map(i => h.states[i] ? h.states[i].state : '').join('|');
      if (key === this._key) return;
      this._key = key;
      if (h.states[E.liste] && h.states[E.liste].state !== this._listState) { this._listState = h.states[E.liste].state; this._loadList(); }
      if (this._busy) { this._dirty = true; return; } // nicht neu zeichnen, während ein Regler gezogen wird
      this._render();
    }

    _layout() {
      const w = this.getBoundingClientRect().width;
      const wrap = this.shadowRoot && this.shadowRoot.querySelector('.wrap');
      if (wrap) wrap.classList.toggle('narrow', w < 900);
    }
    _st(id) { const s = this._hass && this._hass.states[id]; return s ? s.state : null; }
    _num(id) { const v = parseFloat(this._st(N(id))); return isNaN(v) ? null : v; }
    _attr(id, a) { const s = this._hass && this._hass.states[id]; return s ? s.attributes[a] : undefined; }

    // Bohnen-Daten aus der Kaffee-Karte im selben Stapel (eine Quelle)
    _beans() {
      try {
        const root = this.getRootNode();
        const cands = root && root.querySelectorAll ? root.querySelectorAll('*') : [];
        for (const el of cands) {
          if (el !== this && el._config && Array.isArray(el._config.bohnen)) return el._config.bohnen;
        }
      } catch (e) {}
      return [];
    }
    _bean() { const n = this._st(E.bohne); return this._beans().find(b => b.name === n) || null; }
    _zone(key) {
      const b = this._bean(); const z = (b && b.ziele) || {};
      if (key === 'milch') return { zo: ZONE_MILCH.zonen, sk: [45, 70] };
      if (key === 'tasse') {
        const milk = MILCH.includes(this._st(E.getraenk));
        const zr = (milk && z.verhaeltnis_milch) ? z.verhaeltnis_milch : z.verhaeltnis;
        const d = this._num('dosis');
        if (!(zr && zr.zonen && d)) return null;
        return { zo: zr.zonen.map(x => x * d), sk: zr.skala ? zr.skala.map(x => x * d) : null };
      }
      return z[key] && z[key].zonen ? { zo: z[key].zonen, sk: z[key].skala || null } : null;
    }
    _track(zo, min, max) {
      if (!zo) return 'rgba(255,255,255,.12)';
      const p = x => Math.max(0, Math.min(100, (x - min) / (max - min) * 100)).toFixed(2) + '%';
      const R = 'rgba(224,106,79,.6)', Y = 'rgba(224,166,64,.6)', G = 'rgba(143,179,122,.85)';
      return `linear-gradient(90deg,${R} 0,${R} ${p(zo[0])},${Y} ${p(zo[0])},${Y} ${p(zo[1])},${G} ${p(zo[1])},${G} ${p(zo[2])},${Y} ${p(zo[2])},${Y} ${p(zo[3])},${R} ${p(zo[3])},${R} 100%)`;
    }

    _slider(id, label, unit, dec, zo, lo, hi, extra) {
      const ent = N(id), s = this._hass && this._hass.states[ent];
      if (!s) return `<div class="row"><div class="rl">${esc(label)}: Helfer fehlt</div></div>`;
      const zobj = Array.isArray(zo) ? { zo, sk: null } : zo;
      zo = zobj ? zobj.zo : null;
      const v = parseFloat(s.state), step = s.attributes.step;
      let min = s.attributes.min, max = s.attributes.max;
      if (zobj && zobj.sk) { // Regler auf den Bereich der Bohne zoomen, Wert bleibt sichtbar
        min = Math.max(min, Math.min(zobj.sk[0], v)); max = Math.min(max, Math.max(zobj.sk[1], v));
        const st = step || 1; min = Math.floor(min / st) * st; max = Math.ceil(max / st) * st;
      }
      const c = rate(v, zo);
      const word = c === 'na' ? '' : c === 'g' ? 'im Ziel' : (v < zo[1] ? lo : hi);
      return `<div class="row" data-row="${id}">
        <div class="rh"><span class="rl">${esc(label)}</span><span class="rv" data-val="${id}">${fmt(v, dec)}${unit ? `<small>${unit}</small>` : ''}${extra || ''}</span></div>
        <div class="rc"><button class="pm" data-step="${id}" data-dir="-1" aria-label="${esc(label)} verringern">−</button>
          <input type="range" data-ent="${id}" data-dec="${dec}" data-unit="${unit}" min="${min}" max="${max}" step="${step}" value="${v}" style="--trk:${this._track(zo, min, max)}" aria-label="${esc(label)}">
          <button class="pm" data-step="${id}" data-dir="1" aria-label="${esc(label)} erhöhen">+</button></div>
        <div class="rw ${c}">${esc(word)}</div></div>`;
    }

    _diagnose() {
      const t = k => this._num(k);
      const sa = t('saure'), bi = t('bitterkeit'), su = t('susse'), ad = t('adstringenz');
      const out = [];
      if (sa >= 3 && bi >= 3) out.push('<b>Sauer und bitter zugleich</b> → ungleichmäßige Extraktion: WDT bis zum Boden, gerade tampen, nur einmal starten.');
      else if (sa >= 3) out.push('<b>Sauer</b> → unterextrahiert: eine Stufe feiner mahlen oder 1 °C heißer; bei säurebetonten Bohnen etwas länger ziehen.');
      else if (bi >= 3) out.push('<b>Bitter</b> → überextrahiert: 1 °C kühler oder früher stoppen (kürzeres Verhältnis).');
      if (ad >= 3) out.push('<b>Kratzig</b> → Feinanteil oder helles Ende: etwas kürzer ziehen, Puckvorbereitung prüfen, ggf. Papierfilter unten ins Sieb.');
      if (su !== null && su <= 1 && sa < 3 && bi < 3) out.push('<b>Wenig Süße bei sauberer Balance</b> → Verhältnis in kleinen Schritten variieren; bei alten Bohnen ist die Süße begrenzt.');
      return out;
    }

    _render() {
      if (!this.shadowRoot) return;
      const wrap = this.shadowRoot.querySelector('.wrap');
      const h = this._hass;
      if (!h) { wrap.innerHTML = '<div class="sub">Lade …</div>'; return; }
      if (!h.states[E.bohne] || !h.states[E.script]) { wrap.innerHTML = '<div class="sub">Kaffee-Helfer oder Skript „Bezug speichern“ fehlen.</div>'; return; }
      const b = this._bean();
      const opts = id => (this._attr(id, 'options') || []);
      const sel = (id, label) => `<label class="f">${esc(label)}<select data-sel="${id}">${opts(id).map(o => `<option${o === this._st(id) ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`;
      const drink = this._st(E.getraenk), mode = this._st(E.modus) || '';
      const milk = MILCH.includes(drink);
      const d = this._num('dosis'), tas = this._num('gramm_tasse');
      const ratio = d && tas ? ` <span class="x">1 : ${fmt(tas / d, 1)}</span>` : '';

      const prep = PREP.filter(p => (p[0] !== 'volumen' || /Volumen/.test(mode)) && (p[0] !== 'milchtemperatur' || milk))
        .map(p => this._slider(p[0], p[1], p[2], p[3], p[4] ? this._zone(p[4]) : null, p[5], p[6], p[0] === 'gramm_tasse' ? ratio : '')).join('');
      const taste = TASTE.map(t => this._slider(t[0], t[1], '', 0, t[3], t[4], t[4])).join('');
      const diag = this._diagnose();
      const rec = b ? { ...(b.bester || {}), ...(b.naechster || {}) } : null;

      wrap.innerHTML = `
        <div class="top"><div><div class="eyebrow">Neuer Bezug</div><h2>Bezug eintragen</h2>
          <div class="sub">${b ? `Ampel = Zielbereich für ${esc(b.name)}` : 'Für diese Bohne sind noch keine Zielbereiche hinterlegt – Regler ohne Ampel.'}</div></div>
          ${rec ? `<button class="btn" data-recipe="1">Rezept #${esc(rec.nr || '')} übernehmen</button>` : ''}</div>
        <div class="grid">
          <div class="panel"><div class="eyebrow">Bohne &amp; Getränk</div>
            <div class="sel" style="margin-top:10px">
              ${sel(E.bohne, 'Bohne')}
              <div><div class="f-l">Getränk</div><div class="chips">${opts(E.getraenk).map(o => `<button class="chip" data-opt="${esc(o)}" data-for="${E.getraenk}" aria-pressed="${o === drink}">${esc(o)}</button>`).join('')}</div></div>
              ${sel(E.modus, 'Brühmodus Oracle')}
              ${sel(E.sieb, 'Sieb')}
              <label class="f">Notiz<input type="text" data-text="${E.notiz}" maxlength="255" value="${esc(this._st(E.notiz) === 'unknown' ? '' : this._st(E.notiz))}" placeholder="z. B. Crema hell ab 20 s, Puck nass"></label>
            </div>
            <div class="hint">Werte werden sofort in Home Assistant gespeichert und bleiben für den nächsten Bezug stehen.</div>
          </div>
          <div class="panel"><div class="eyebrow">Zubereitung</div>${prep}</div>
          <div class="panel"><div class="eyebrow">Geschmack</div>${taste}
            ${diag.length ? `<div class="diag">${diag.join('<br>')}</div>` : '<div class="diag ok">Kein Geschmacksfehler eingestellt.</div>'}
            <div class="save"><button class="btn primary" data-save="1">Bezug speichern</button><div class="msg" aria-live="polite">${esc(this._msg || '')}</div></div>
          </div>
        </div>
        ${this._listHtml()}`;
      this._layout();
    }

    _listHtml() {
      const items = (this._items || []).slice(0, 5);
      if (!items.length) return '';
      return `<div class="panel last"><div class="eyebrow">Zuletzt gespeichert</div>${items.map(it => {
        let d = {}; try { d = JSON.parse(it.description || '{}'); } catch (e) {}
        const worst = ['saeure', 'bitterkeit', 'adstringenz'].reduce((w, k) => {
          const zo = k === 'adstringenz' ? [-1, -0.5, 0.5, 2.5] : [-1, -0.5, 2.5, 3.5];
          const c = rate(d[k], zo); return RANK[c] > RANK[w] ? c : w; }, 'na');
        return `<div class="li"><i class="dot ${worst}"></i><span>${esc(it.summary)}</span>${d.gesamt ? `<b>${esc(d.gesamt)}/10</b>` : ''}</div>`;
      }).join('')}</div>`;
    }

    async _loadList() {
      try {
        const r = await this._hass.callWS({ type: 'todo/item/list', entity_id: E.liste });
        this._items = (r.items || []).slice().reverse();
        if (!this._busy) this._render();
      } catch (e) { /* Liste nicht lesbar: Bereich bleibt leer */ }
    }

    _setNum(id, v) {
      const ent = N(id), s = this._hass.states[ent]; if (!s) return;
      const a = s.attributes, st = a.step || 1;
      v = Math.min(a.max, Math.max(a.min, Math.round(v / st) * st));
      v = parseFloat(v.toFixed(3));
      return this._hass.callService('input_number', 'set_value', { entity_id: ent, value: v });
    }

    _input(e) {
      const r = e.target.closest('input[type=range]');
      if (!r) return;
      this._busy = true;
      const id = r.dataset.ent, v = parseFloat(r.value), dec = parseInt(r.dataset.dec, 10), unit = r.dataset.unit;
      const out = this.shadowRoot.querySelector(`[data-val="${id}"]`);
      if (out) out.innerHTML = `${fmt(v, dec)}${unit ? `<small>${unit}</small>` : ''}`;
    }
    async _change(e) {
      const t = e.target;
      if (t.matches('input[type=range]')) {
        this._busy = false;
        await this._setNum(t.dataset.ent, parseFloat(t.value));
        return;
      }
      if (t.dataset.sel) { await this._hass.callService('input_select', 'select_option', { entity_id: t.dataset.sel, option: t.value }); return; }
      if (t.dataset.text) { await this._hass.callService('input_text', 'set_value', { entity_id: t.dataset.text, value: t.value.slice(0, 255) }); return; }
    }

    async _click(e) {
      const t = e.target.closest('[data-step],[data-opt],[data-recipe],[data-save]');
      if (!t) return;
      if (t.dataset.step) {
        const id = t.dataset.step, s = this._hass.states[N(id)]; if (!s) return;
        await this._setNum(id, parseFloat(s.state) + parseInt(t.dataset.dir, 10) * (s.attributes.step || 1));
        return;
      }
      if (t.dataset.opt) { await this._hass.callService('input_select', 'select_option', { entity_id: t.dataset.for, option: t.dataset.opt }); return; }
      if (t.dataset.recipe) {
        const b = this._bean(); if (!b) return;
        const r = { ...(b.bester || {}), ...(b.naechster || {}) };
        const first = x => { const m = String(x ?? '').match(/[\d.,]+/g); if (!m) return null; const v = m.map(t => parseFloat(t.replace(',', '.'))).filter(n => !isNaN(n)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
        const set = [['dosis', r.dosis], ['mahlgrad', r.mahlgrad], ['temperatur', r.temp], ['gramm_tasse', r.tasse], ['pumpenzeit', first(r.zeit)], ['erste_tropfen', first(r.tropfen)]];
        for (const [k, v] of set) if (v !== null && v !== undefined && !isNaN(v)) await this._setNum(k, Number(v));
        const sieb = (this._attr(E.sieb, 'options') || []).find(o => o === r.sieb);
        if (sieb) await this._hass.callService('input_select', 'select_option', { entity_id: E.sieb, option: sieb });
        this._msg = `Rezept #${r.nr || ''} übernommen – nach dem Bezug die echten Werte einstellen.`; this._render();
        return;
      }
      if (t.dataset.save) {
        t.disabled = true;
        try {
          await this._hass.callService('script', 'turn_on', { entity_id: E.script });
          const now = new Date();
          this._msg = `Gespeichert um ${now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' })}.`;
        } catch (err) { this._msg = 'Speichern fehlgeschlagen.'; }
        this._render();
      }
    }
  }

  customElements.define(TAG, KaffeeEingabe);
  window.customCards = window.customCards || [];
  window.customCards.push({ type: TAG, name: 'Kaffee – Bezug eintragen', description: 'Eingabe neuer Bezüge mit Ampel-Reglern, speichert nach todo.kaffee_bezuge' });
})();
