/* Map Overlay JS - for hautausmaa-kartta
Usage: include this script and call MapOverlay.init(options)
Options: { mode: 'inline'|'modal', container: selector for inline mode (default 'body'), svgPath, imagePath (optional), buttonText }
*/
const MapOverlay = (function(){
  const DEFAULTS = {
    mode: 'inline', // or 'modal'
    container: 'body',
    svgPath: 'hautausmaa-kartta-v1-vectors.svg',
    imagePath: 'hautausmaa-kartta-v1-image.jpg',
    buttonText: 'Avaa kartta'
  };

  let state = {
    svgEl: null,
    highlighted: null,
    selectEl: null,
    opts: {}
  };

  function makeStyles(){
    if(document.getElementById('map-overlay-styles')) return;
    const css = `
    .map-overlay-wrap{position:relative;max-width:100%;height:100%;overflow:hidden;z-index:0}
    .map-overlay-img{display:block;width:100%;height:100%;object-fit:contain}
    .map-overlay-svg{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:auto;z-index:1}
    .map-control{position:absolute;left:10px;top:10px;z-index:50;background:white;padding:8px;border-radius:6px;box-shadow:0 2px 8px rgba(0,0,0,0.2)}
    .map-modal-backdrop{position:fixed;inset:0;background:rgba(0,0,0,0.5);display:flex;align-items:center;justify-content:center;z-index:99999}
    .map-modal{background:white;padding:12px;border-radius:8px;max-width:95%;max-height:90%;overflow:auto}
    .map-select{min-width:220px}
    `;
    const s = document.createElement('style'); s.id='map-overlay-styles'; s.innerHTML=css; document.head.appendChild(s);
  }

  function parseOsastot(svgRoot){
    const nodes = Array.from(svgRoot.querySelectorAll('.osastot'));
    const osastot = nodes.filter(n => n.dataset.osasto).map(n=>({
      id: n.id,
      key: n.dataset.osasto.trim(),
      name: n.dataset.osasto.trim(),
      node: n
    }));
    return osastot;
  }

  function parseAlueet(svgRoot){
    const nodes = Array.from(svgRoot.querySelectorAll('.alueet'));
    const alueet = nodes.map(n=>({
      id: n.id,
      key: n.dataset.alue || n.dataset.nimi || n.id,
      name: n.dataset.nimi || (n.dataset.alue || n.id),
      node: n
    }));
    return alueet;
  }

  function isNumericKey(k){
    return /^\d+$/.test(k);
  }

  function buildSelect(osastot, alueet){
    const sel = document.createElement('select'); sel.className='map-select';
    // Osastot optgroup
    const og1 = document.createElement('optgroup'); og1.label='Osastot';
    // split roman (non-numeric) and numeric
    const roman = osastot.filter(o=>!isNumericKey(o.key)).sort((a,b)=>a.key.localeCompare(b.key, undefined, {sensitivity:'base'}));
    const numeric = osastot.filter(o=>isNumericKey(o.key)).sort((a,b)=>Number(a.key)-Number(b.key));
    // ensure any osasto with key 'M' is shown last
    let mItem = null;
    const romanCopy = roman.slice();
    for(let i=0;i<romanCopy.length;i++){
      const k = (romanCopy[i].key||'').toString().trim().toUpperCase();
      if(k==='M'){ mItem = romanCopy.splice(i,1)[0]; break; }
    }
    const ordered = romanCopy.concat(numeric);
    if(mItem) ordered.push(mItem);
    ordered.forEach(o=>{
      const opt = document.createElement('option'); opt.value = `osasto:${o.key}`; opt.text = o.name; og1.appendChild(opt);
    });
    sel.appendChild(og1);

    // Alueet optgroup
    const og2 = document.createElement('optgroup'); og2.label='Alueet';
    // order: Kappeli first, huoltorakennus, then rest
    const kappeli = alueet.filter(a=>/kappeli/i.test(a.key) || /kappeli/i.test(a.name));
    const huolto = alueet.filter(a=>/huolto/i.test(a.key) || /huolto/i.test(a.name) || /huoltorakennus/i.test(a.key) || /huoltorakennus/i.test(a.name));
    const rest = alueet.filter(a=>!kappeli.includes(a) && !huolto.includes(a)).sort((a,b)=>a.name.localeCompare(b.name, undefined, {sensitivity:'base'}));
    kappeli.concat(huolto).concat(rest).forEach(a=>{
      const opt = document.createElement('option'); opt.value = `alue:${a.key}`; opt.text = a.name; og2.appendChild(opt);
    });
    sel.appendChild(og2);
    return sel;
  }

  function storeOriginalFills(svgRoot){
    Array.from(svgRoot.querySelectorAll('[id]')).forEach(el=>{
      // store current attribute, inline style and computed fill so it can be restored
      const attrFill = el.getAttribute('fill') || '';
      const inlineFill = el.style.fill || '';
      let computedFill = '';
      try { computedFill = window.getComputedStyle(el).fill || ''; } catch(e){}
      el.dataset._origFillAttr = attrFill;
      el.dataset._origFillInline = inlineFill;
      el.dataset._origFillComputed = computedFill;
      el.style.transition = 'fill 200ms, opacity 200ms';
    });
  }

  function clearHighlight(){
    if(state.highlighted){
      const el = state.highlighted;
      // restore inline style first, then attribute, else clear
      if(el.dataset._origFillInline) {
        el.style.fill = el.dataset._origFillInline;
      } else {
        el.style.fill = '';
        if(el.dataset._origFillAttr) {
          el.setAttribute('fill', el.dataset._origFillAttr);
        } else {
          el.removeAttribute('fill');
        }
      }
      el.style.opacity = '';
      el.style.fillOpacity = '';
      state.highlighted = null;
    }
  }

  function highlightBySelector(sel){
    clearHighlight();
    if(!sel) return;
    const [type,value] = sel.split(':');
    let el = null;
    if(type==='osasto') el = Array.from(state.svgEl.querySelectorAll('.osastot')).find(n=>n.dataset.osasto && n.dataset.osasto.trim()===value);
    if(type==='alue') el = Array.from(state.svgEl.querySelectorAll('.alueet')).find(n=>((n.dataset.alue||n.dataset.nimi||'').trim()===value) || (n.id===value));
    if(!el) return;
    // apply visible green tint using inline style (overrides most sources)
    el.style.fill = 'rgba(0,180,0,0.45)';
    el.style.fillOpacity = '1';
    el.style.opacity = '1';
    state.highlighted = el;
  }

  function attachInteractions(sel){
    sel.addEventListener('change', e=>{
      highlightBySelector(e.target.value);
    });
    // allow clicking shapes to select
    state.svgEl.addEventListener('click', e=>{
      const path = e.target.closest('[id]');
      if(!path) return;
      // find if osasto or alue
      if(path.classList.contains('osastot') && path.dataset.osasto){
        const val = `osasto:${path.dataset.osasto.trim()}`;
        sel.value = val; highlightBySelector(val);
      } else if(path.classList.contains('alueet')){
        const key = path.dataset.alue || path.dataset.nimi || path.id;
        const val = `alue:${key}`;
        sel.value = val; highlightBySelector(val);
      }
    });
  }

  async function loadSVGIntoContainer(svgPath, container, imgPath){
    const res = await fetch(svgPath); if(!res.ok) throw new Error('Failed to load svg');
    const txt = await res.text();
    // create wrapper
    const wrap = document.createElement('div'); wrap.className='map-overlay-wrap';
    const img = document.createElement('img'); img.className='map-overlay-img'; img.src = imgPath || '';
    wrap.appendChild(img);
    const parser = new DOMParser(); const doc = parser.parseFromString(txt,'image/svg+xml');
    const svg = doc.documentElement;
    // make svg viewBox responsive: set preserveAspectRatio and width/height 100%
    svg.setAttribute('preserveAspectRatio','xMidYMid meet');
    svg.setAttribute('width','100%'); svg.setAttribute('height','100%');
    svg.classList.add('map-overlay-svg');
    // remove any <defs> that may conflict? keep
    // append svg into wrapper and into DOM
    wrap.appendChild(svg);
    // clear container and append (accept selector string or Element)
    let cEl;
    if (container instanceof Element) {
      cEl = container;
    } else if (container === document.body) {
      cEl = document.body;
    } else {
      cEl = document.querySelector(container);
    }
    if(!cEl) throw new Error('Container not found: '+container);
    cEl.appendChild(wrap);
    // store reference to svg element inside wrapper
    state.svgEl = wrap.querySelector('.map-overlay-svg');
    // ensure image is loaded to size svg overlay
    await new Promise(resolve=>{
      if(img.complete) resolve(); else { img.onload = resolve; img.onerror = resolve; }
    });
    // Try to match SVG coordinate system to the image size so paths overlay correctly
    try {
      const iw = img.naturalWidth || img.width || img.getBoundingClientRect().width;
      const ih = img.naturalHeight || img.height || img.getBoundingClientRect().height;
      if (iw && ih) {
        // set SVG viewport to image pixel dimensions — helps align coordinates when SVG uses image pixel coords
        svg.setAttribute('viewBox', `0 0 ${Math.round(iw)} ${Math.round(ih)}`);
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
        svg.style.width = '100%';
        svg.style.height = '100%';
      }
    } catch(e) {
      console.warn('Failed to adjust SVG viewport', e);
    }
    // create control box
    return {wrap, svg, img};
  }

  function createControlAndWire(svg, img, sel, opts){
    const ctrl = document.createElement('div'); ctrl.className='map-control';
    ctrl.appendChild(sel);
    // append to wrapper
    const wrap = svg.parentElement;
    wrap.appendChild(ctrl);
    state.selectEl = sel;
    attachInteractions(sel);
  }

  function createModalButton(opts){
    // If the page contains a placeholder button (id="dummy-btn"), reuse it instead of creating a second button
    const placeholder = document.getElementById('dummy-btn');
    if(placeholder){
      placeholder.disabled = false;
      placeholder.textContent = opts.buttonText || 'Avaa kartta';
      if(!placeholder.dataset.mapOverlayAttached){
        placeholder.addEventListener('click', ()=>openModal(opts));
        placeholder.dataset.mapOverlayAttached = '1';
      }
      return placeholder;
    }
    const btn = document.createElement('button'); btn.textContent = opts.buttonText || 'Avaa kartta'; btn.addEventListener('click', ()=>openModal(opts)); document.body.appendChild(btn);
    return btn;
  }

  async function openModal(opts){
    makeStyles();
    const backdrop = document.createElement('div'); backdrop.className='map-modal-backdrop';
    const modal = document.createElement('div'); modal.className='map-modal';
    const close = document.createElement('button'); close.textContent='Sulje'; close.style.float='right'; close.addEventListener('click', ()=>{document.body.removeChild(backdrop)});
    modal.appendChild(close);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);
    // load svg into modal
    const container = modal;
    try{
      const {wrap, svg, img} = await loadSVGIntoContainer(opts.svgPath, container, opts.imagePath);
      storeOriginalFills(svg);
      const osastot = parseOsastot(svg);
      const alueet = parseAlueet(svg);
      const sel = buildSelect(osastot, alueet);
      createControlAndWire(svg, img, sel, opts);
    }catch(err){
      modal.appendChild(document.createTextNode('Failed to load map: '+err.message));
    }
  }

  async function initInline(opts){
    makeStyles();
    const container = opts.container || 'body';
    const {wrap, svg, img} = await loadSVGIntoContainer(opts.svgPath, container, opts.imagePath);
    storeOriginalFills(svg);
    const osastot = parseOsastot(svg);
    const alueet = parseAlueet(svg);
    const sel = buildSelect(osastot, alueet);
    createControlAndWire(svg, img, sel, opts);
  }

  async function init(userOptions={}){
    const opts = Object.assign({}, DEFAULTS, userOptions);
    state.opts = opts;
    if(opts.mode==='modal'){
      createModalButton(opts);
    }else{
      await initInline(opts);
    }
  }

  return {init};
})();

// Auto-export for CommonJS/ESM if needed
if(typeof module !== 'undefined' && module.exports) module.exports = MapOverlay;
