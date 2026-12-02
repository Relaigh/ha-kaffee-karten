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
