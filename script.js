/* ==========================================================================
   CORE CONSOLE REGISTRY & SETTINGS
   ========================================================================== */
const ADMIN_U = 'admin';
const ADMIN_P = 'photo123';

// Set image quality ceiling for processing raw uploads (0.0 to 1.0)
const COMPRESSION_QUALITY = 0.75; 
const MAX_BOUNDING_DIMENSION = 1920; 

/* ==========================================================================
   APPLICATION LAYER STATE ARRAYS
   ========================================================================== */
let photos     = JSON.parse(localStorage.getItem('lens_photos') || '[]');
let isAdmin    = false;
let filter     = 'all';
let view       = 'masonry';
let sortMode   = 'newest';
let query      = '';
let lbIdx      = 0;
let delTarget  = null;
let pending    = [];

/* ==========================================================================
   SYSTEM CORE INITIALIZATION BOOTSTRAP
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  render(); 
  updateHero(); 
  buildMosaic();
  setupEventListeners();
});

function setupEventListeners() {
  const dz = document.getElementById('dropZone');
  const fileInput = document.getElementById('fileInput');
  const catScroll = document.getElementById('catScroll');
  const sortSel = document.getElementById('sortSel');
  const searchInput = document.getElementById('searchInput');
  const ham = document.getElementById('navHam');

  if (fileInput) {
    fileInput.addEventListener('change', e => addFiles(Array.from(e.target.files)));
  }
  if (dz) {
    dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('over'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('over'));
    dz.addEventListener('drop', e => { e.preventDefault(); dz.classList.remove('over'); addFiles(Array.from(e.dataTransfer.files)); });
  }
  if (catScroll) {
    catScroll.addEventListener('click', e => {
      if (!e.target.classList.contains('cat-chip')) return;
      document.querySelectorAll('.cat-chip').forEach(c => c.classList.remove('active'));
      e.target.classList.add('active');
      filter = e.target.dataset.cat;
      render();
    });
  }
  if (sortSel) {
    sortSel.addEventListener('change', e => { sortMode = e.target.value; render(); });
  }
  if (searchInput) {
    searchInput.addEventListener('input', e => { query = e.target.value; render(); });
  }
  if (ham) {
    ham.addEventListener('click', () => {
      ham.classList.toggle('open');
      document.getElementById('navDrawer').classList.toggle('open');
    });
  }
  
  // Matrix View Selectors Binding Execution
  document.querySelectorAll('.vbtn').forEach(b => {
    b.addEventListener('click', function() {
      document.querySelectorAll('.vbtn').forEach(x => x.classList.remove('active'));
      this.classList.add('active'); 
      view = this.dataset.v; 
      render();
    });
  });

  // Global Context Controllers
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    document.getElementById('nav').classList.toggle('scrolled', y > 40);
    document.getElementById('s2t').classList.toggle('show', y > 600);
  }, { passive: true });
}

/* ==========================================================================
   AUTHENTICATION INTERFACE CONTROLLERS
   ========================================================================== */
function openLogin() { 
  document.getElementById('loginBack').classList.add('open'); 
  setTimeout(() => document.getElementById('lusr').focus(), 150); 
}
function closeLogin() { 
  document.getElementById('loginBack').classList.remove('open'); 
  document.getElementById('loginErr').classList.remove('show'); 
}
function doLogin() {
  const u = document.getElementById('lusr').value.trim();
  const p = document.getElementById('lpwd').value;
  if (u === ADMIN_U && p === ADMIN_P) {
    isAdmin = true; 
    closeLogin();
    
    // Core Layout Changes for Sticky Top Offsets
    document.body.classList.add('admin-mode-active');
    document.getElementById('adminBanner').classList.add('show');
    
    document.getElementById('loginBtn').style.display = 'none';
    document.getElementById('heroLoginBtn').style.display = 'none';
    document.getElementById('uploadBtn').style.display = '';
    render(); 
    buildMosaic();
    toast('Security Cleared. Session Active.', 'ok');
  } else { 
    document.getElementById('loginErr').classList.add('show'); 
  }
}
function doLogout() {
  isAdmin = false;
  
  // Safe UI architecture teardown
  document.body.classList.remove('admin-mode-active');
  document.getElementById('adminBanner').classList.remove('show');
  
  document.getElementById('loginBtn').style.display = '';
  document.getElementById('heroLoginBtn').style.display = '';
  document.getElementById('uploadBtn').style.display = 'none';
  render(); 
  buildMosaic();
  toast('Session Terminated Safely.', '');
}

/* ==========================================================================
   PRODUCTION DOWN-SAMPLING ENGINE BLOCK (CAMERA RESOLUTION CONTROL)
   ========================================================================== */
function compressImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = event => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        // Bounding Box Math Normalization
        if (width > height) {
          if (width > MAX_BOUNDING_DIMENSION) {
            height *= MAX_BOUNDING_DIMENSION / width;
            width = MAX_BOUNDING_DIMENSION;
          }
        } else {
          if (height > MAX_BOUNDING_DIMENSION) {
            width *= MAX_BOUNDING_DIMENSION / height;
            height = MAX_BOUNDING_DIMENSION;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        // Compress file matrix down to target layout spec
        const dataUrl = canvas.toDataURL('image/jpeg', COMPRESSION_QUALITY);
        resolve(dataUrl);
      };
      img.onerror = err => reject(err);
    };
    reader.onerror = err => reject(err);
  });
}

/* ==========================================================================
   MEDIA PIPELINE DEPLOYMENT MECHANICS
   ========================================================================== */
function openUpload() {
  if (!isAdmin) { openLogin(); return; }
  document.getElementById('uploadBack').classList.add('open');
}
function closeUpload() {
  document.getElementById('uploadBack').classList.remove('open');
  pending = [];
  document.getElementById('prevStrip').innerHTML = '';
  document.getElementById('fileInput').value = '';
  document.getElementById('pTitle').value = '';
  document.getElementById('pDesc').value = '';
  document.getElementById('progWrap').classList.remove('show');
  document.getElementById('progFill').style.width = '0%';
}
function addFiles(files) {
  const filtered = files.filter(f => f.type.startsWith('image/'));
  pending = [...pending, ...filtered];
  renderPreviews();
}
function renderPreviews() {
  const strip = document.getElementById('prevStrip');
  strip.innerHTML = '';
  pending.forEach((f, i) => {
    const url = URL.createObjectURL(f);
    const d = document.createElement('div'); 
    d.className = 'prev-thumb';
    d.innerHTML = `<img src="${url}" alt="Preview Element"/><button class="prev-rm" onclick="removePrev(${i})">✕</button>`;
    strip.appendChild(d);
  });
}
function removePrev(i) { 
  pending.splice(i, 1); 
  renderPreviews(); 
}

async function doUpload() {
  if (!pending.length) { toast('Operational Failure: Queue Empty.', 'err'); return; }
  
  const titleInput = document.getElementById('pTitle').value.trim();
  const cat = document.getElementById('pCat').value;
  const desc = document.getElementById('pDesc').value.trim();
  
  const prog = document.getElementById('progWrap'); 
  prog.classList.add('show');
  const fill = document.getElementById('progFill');
  const pct = document.getElementById('progPct');
  const label = document.getElementById('progLabel');

  let processedCount = 0;

  for (let i = 0; i < pending.length; i++) {
    const file = pending[i];
    label.textContent = `Processing Array Element ${i + 1}/${pending.length}...`;
    
    try {
      const optimizedDataUrl = await compressImage(file);
      
      photos.unshift({
        id: Date.now() + i,
        src: optimizedDataUrl,
        title: titleInput || file.name.replace(/\.[^.]+$/, ''),
        cat, 
        desc,
        date: new Date().toISOString(),
        size: ((optimizedDataUrl.length * 3) / 4 / 1024 / 1024).toFixed(2) + ' MB Matrix'
      });
    } catch (err) {
      console.error("Compression Module fault:", err);
    }

    processedCount++;
    const progressPercent = Math.round((processedCount / pending.length) * 100);
    fill.style.width = progressPercent + '%'; 
    pct.textContent = progressPercent + '%';
  }

  savePhotos();
  setTimeout(() => {
    closeUpload();
    render();
    updateHero();
    buildMosaic();
    toast(`Ingested ${processedCount} Managed Core Blocks successfully.`, 'ok');
  }, 500);
}

/* ==========================================================================
   ARCHIVE FILTRATION & DISPLAY CORE
   ========================================================================== */
function filteredList() {
  let list = [...photos];
  if (filter !== 'all') list = list.filter(p => p.cat === filter);
  if (query) {
    const normalizedQuery = query.toLowerCase();
    list = list.filter(p => (p.title + p.desc + p.cat).toLowerCase().includes(normalizedQuery));
  }
  if (sortMode === 'newest') list.sort((a, b) => new Date(b.date) - new Date(a.date));
  else if (sortMode === 'oldest') list.sort((a, b) => new Date(a.date) - new Date(b.date));
  else list.sort((a, b) => a.title.localeCompare(b.title));
  return list;
}

function render() {
  const list = filteredList();
  const grid = document.getElementById('gGrid');
  const cnt = document.getElementById('galleryCount');
  
  if (!grid || !cnt) return;
  
  grid.innerHTML = '';
  grid.className = 'g-grid';
  
  if (view === 'v2') grid.classList.add('v2');
  else if (view === 'v3') grid.classList.add('v3');
  else if (view === 'vl') grid.classList.add('vl');

  cnt.innerHTML = `Discovered <span>${list.length}</span> index array blocks matching operational filters.`;

  if (!list.length) {
    grid.innerHTML = `
      <div class="empty">
        <svg viewBox="0 0 24 24" stroke-width="1.5"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
        <h3>No Registered Elements Available</h3>
        <p>${isAdmin ? 'System armed. Direct image pipeline ingest execution required.' : 'Secure connection standby mode.'}</p>
      </div>`;
    return;
  }

  list.forEach((p, i) => {
    const d = document.createElement('div'); 
    d.className = 'p-card'; 
    
    const dateStr = new Date(p.date).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
    const adminActionLayout = isAdmin ? `<button class="p-action p-del" onclick="event.stopPropagation();askDel(${p.id})" title="Purge Record"><svg viewBox="0 0 24 24" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg></button>` : '';
    const listAdminActionLayout = isAdmin ? `<button class="l-act del" onclick="askDel(${p.id})" title="Purge Record"><svg viewBox="0 0 24 24" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg></button>` : '';

    if (view === 'vl') {
      d.innerHTML = `
        <img src="${p.src}" alt="${p.title}" loading="lazy"/>
        <div class="list-info">
          <div>
            <div class="list-title">${p.title}</div>
            <div class="list-sub">${p.cat.toUpperCase()} System Layer · ${dateStr} · ${p.size || ''}</div>
          </div>
          <div class="list-actions">
            <button class="l-act" onclick="openLb(${p.id})" title="Maximize View"><svg viewBox="0 0 24 24" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg></button>
            <button class="l-act" onclick="dlPhoto('${p.src}','${p.title}')" title="Export File"><svg viewBox="0 0 24 24" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></button>
            ${listAdminActionLayout}
          </div>
        </div>`;
    } else {
      d.innerHTML = `
        <img src="${p.src}" alt="${p.title}" loading="lazy" onclick="openLb(${p.id})"/>
        <div class="p-overlay">
          <div class="p-actions">
            <button class="p-action" onclick="event.stopPropagation();dlPhoto('${p.src}','${p.title}')" title="Export Matrix Element"><svg viewBox="0 0 24 24" stroke-width="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></button>
            ${adminActionLayout}
          </div>
          <div class="p-info" onclick="openLb(${p.id})">
            <div class="p-title">${p.title}</div>
            <div class="p-meta">${dateStr}</div>
            <span class="p-tag">${p.cat}</span>
          </div>
        </div>`;
    }
    grid.appendChild(d);
  });
}

/* ==========================================================================
   CINEMATIC LIGHTBOX CONTROLS ENGINE
   ========================================================================== */
function openLb(id) {
  const list = filteredList();
  lbIdx = list.findIndex(p => p.id === id);
  if (lbIdx < 0) return;
  showLb(list);
  document.getElementById('lb').classList.add('open');
  document.body.style.overflow = 'hidden';
}
function showLb(list) {
  const p = list[lbIdx];
  const targetImg = document.getElementById('lbImg');
  if (!p || !targetImg) return;
  
  targetImg.src = p.src;
  document.getElementById('lbName').textContent = p.title;
  document.getElementById('lbSub').textContent = `${p.cat.toUpperCase()} Registry Frame · ` + new Date(p.date).toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' }) + (p.desc ? ` — ${p.desc}` : '');
  
  const dotsEl = document.getElementById('lbDots');
  dotsEl.innerHTML = list.map((_, i) => `<div class="lb-dot${i === lbIdx ? ' active' : ''}" onclick="globalLbJump(${i})"></div>`).join('');
}
function globalLbJump(index) {
  lbIdx = index;
  showLb(filteredList());
}
function closeLb() { 
  document.getElementById('lb').classList.remove('open'); 
  document.body.style.overflow = ''; 
}
function lbNav(direction) { 
  const list = filteredList(); 
  if(!list.length) return;
  lbIdx = (lbIdx + direction + list.length) % list.length; 
  showLb(list); 
}
function lbDownload() { 
  const list = filteredList(); 
  const p = list[lbIdx]; 
  if (p) dlPhoto(p.src, p.title); 
}

// Global Keyboard Matrix Event Listeners
document.addEventListener('keydown', e => {
  if (!document.getElementById('lb').classList.contains('open')) return;
  if (e.key === 'ArrowRight') lbNav(1);
  if (e.key === 'ArrowLeft')  lbNav(-1);
  if (e.key === 'Escape')     closeLb();
});

/* ==========================================================================
   DATA DESTRUCTION PURGE ROUTINES
   ========================================================================== */
function askDel(id) { 
  delTarget = id; 
  document.getElementById('confirmBack').classList.add('open'); 
}
function closeConfirm() { 
  document.getElementById('confirmBack').classList.remove('open'); 
  delTarget = null; 
}
function doDelete() { 
  if (!delTarget) return; 
  photos = photos.filter(p => p.id !== delTarget); 
  savePhotos(); 
  closeConfirm(); 
  render(); 
  updateHero(); 
  buildMosaic(); 
  toast('Item Object Memory Block Purged.', ''); 
}

/* ==========================================================================
   UI DISPLAY REGEN CORES (MOSAIC & HERO STATS)
   ========================================================================== */
function buildMosaic() {
  const wrap = document.getElementById('heroMosaic');
  if (!wrap) return;
  const sample = photos.slice(0, 7);
  const gridDefs = [
    { cls: 'span2r' }, { cls: '' }, { cls: '' },
    { cls: 'span2c' }, { cls: 'span2r' },
    { cls: '' }, { cls: '' }
  ];
  wrap.innerHTML = '';
  gridDefs.forEach((def, i) => {
    const cell = document.createElement('div');
    cell.className = 'mosaic-cell ' + (def.cls || '');
    if (sample[i]) {
      cell.innerHTML = `<img src="${sample[i].src}" alt="${sample[i].title}" loading="lazy"/>`;
      cell.addEventListener('click', () => openLb(sample[i].id));
    } else if (isAdmin && i === gridDefs.length - 1) {
      cell.classList.add('add-cell');
      cell.innerHTML = `<svg viewBox="0 0 24 24" stroke-width="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>`;
      cell.addEventListener('click', openUpload);
    } else {
      cell.classList.add('placeholder-svg');
      cell.innerHTML = `<svg viewBox="0 0 24 24" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`;
    }
    wrap.appendChild(cell);
  });
}

function updateHero() {
  const totalEl = document.getElementById('heroTotal');
  const yearEl = document.getElementById('heroYear');
  if(!totalEl || !yearEl) return;

  totalEl.textContent = photos.length;
  if (photos.length) {
    const timestamps = photos.map(p => new Date(p.date).getTime());
    const latestYear = new Date(Math.max(...timestamps)).getFullYear();
    yearEl.textContent = latestYear;
  } else { 
    yearEl.textContent = '—'; 
  }
}

function closeDrawer() {
  document.getElementById('navHam').classList.remove('open');
  document.getElementById('navDrawer').classList.remove('open');
}

/* ==========================================================================
   UTILITY INFRASTRUCTURE ARRAYS
   ========================================================================== */
function dlPhoto(src, title) {
  const a = document.createElement('a'); 
  a.href = src; 
  a.download = title.replace(/[^a-z0-9]/gi, '_').toLowerCase() + '.jpg'; 
  a.click();
}
function savePhotos() {
  try { 
    localStorage.setItem('lens_photos', JSON.stringify(photos)); 
  } catch (e) { 
    toast('Data Registry Engine Overflow: Browser Storage Maxed Out.', 'err'); 
  }
}
let _tTimer;
function toast(msg, type) {
  const t = document.getElementById('toast');
  if(!t) return;
  t.textContent = msg; 
  t.className = 'toast' + (type ? ' ' + type : '');
  t.classList.add('show');
  clearTimeout(_tTimer); 
  _tTimer = setTimeout(() => t.classList.remove('show'), 3500);
}