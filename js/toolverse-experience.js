import { createProjectEvent } from './nimo-core/federation/project-events.js';

const STORAGE_PREFIX='toolverse:';
const CHAIN_KEY='toolverse:chain:v1';
const CHAIN_TTL_MS=10*60*1000;
const read=(key,fallback)=>{try{const raw=localStorage.getItem(STORAGE_PREFIX+key);return raw==null?fallback:JSON.parse(raw)}catch{return fallback}};
const write=(key,value)=>{try{localStorage.setItem(STORAGE_PREFIX+key,JSON.stringify(value))}catch{}};
const toolCards=()=>[...document.querySelectorAll('.arcade-tool-card')];
const toolMeta=card=>({href:card.getAttribute('href'),name:card.querySelector('h3')?.textContent?.trim()||'Tool',category:card.dataset.category||'utility',description:card.querySelector('p')?.textContent?.trim()||''});
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]));
const pageBasePrefix=()=>(location.pathname.includes('/tools/')||location.pathname.includes('/pages/'))?'../':'';
const currentToolSlug=()=>{const match=location.pathname.match(/\/tools\/([^/]+?)(?:\.html)?$/);return match?match[1]:'';};

const TEXT_CHAIN_TOOLS={
  'json-formatter':{name:'JSON Formatter',input:'#json-input',output:'#json-output',run:'#format-json-btn',targets:['base64-encode','url-encode-decode','hash-generator','case-converter','word-counter','remove-duplicate-lines']},
  'xml-formatter':{name:'XML Formatter',input:'#xml-input',output:'#xml-output',run:'#format-xml-btn',targets:['base64-encode','url-encode-decode','hash-generator','word-counter']},
  'html-formatter':{name:'HTML Formatter',input:'#html-input',output:'#html-output',run:'#format-html-btn',targets:['html-minifier','base64-encode','url-encode-decode','word-counter']},
  'css-formatter':{name:'CSS Formatter',input:'#css-input',output:'#css-output',run:'#format-css-btn',targets:['css-minifier','base64-encode','word-counter']},
  'javascript-formatter':{name:'JavaScript Formatter',input:'#js-input',output:'#js-output',run:'#format-js-btn',targets:['javascript-minifier','base64-encode','word-counter']},
  'css-minifier':{name:'CSS Minifier',input:'#min-css-input',output:'#min-css-output',run:'#minify-css-btn',targets:['css-formatter','base64-encode','character-counter']},
  'javascript-minifier':{name:'JavaScript Minifier',input:'#min-js-input',output:'#min-js-output',run:'#minify-js-btn',targets:['javascript-formatter','base64-encode','character-counter']},
  'html-minifier':{name:'HTML Minifier',input:'#min-html-input',output:'#min-html-output',run:'#minify-html-btn',targets:['html-formatter','base64-encode','character-counter']},
  'sql-formatter':{name:'SQL Formatter',input:'#sql-input',output:'#sql-output',run:'#format-sql-btn',targets:['base64-encode','url-encode-decode','word-counter']},
  'base64-encode':{name:'Base64 Encode',input:'#b64enc-input',output:'#b64enc-output',targets:['base64-decode','url-encode-decode','hash-generator','qr-code-generator','character-counter']},
  'base64-decode':{name:'Base64 Decode',input:'#b64dec-input',output:'#b64dec-output',targets:['json-formatter','base64-encode','url-encode-decode','case-converter','word-counter','hash-generator']},
  'url-encode-decode':{name:'URL Encode / Decode',input:'#url-input',output:'#url-output',targets:['base64-encode','base64-decode','json-formatter','case-converter','word-counter']},
  'hash-generator':{name:'Hash Generator',input:'#hash-input',output:'#hash-sha256,#hash-md5,#hash-sha1,#hash-sha512',targets:['base64-encode','url-encode-decode','case-converter','qr-code-generator','character-counter']},
  'jwt-decoder':{name:'JWT Decoder',input:'#jwt-input',output:'#jwt-payload,#jwt-header',targets:['json-formatter','base64-encode','url-encode-decode','word-counter']},
  'case-converter':{name:'Case Converter',input:'#case-input',output:'#case-output',targets:['remove-duplicate-lines','word-counter','character-counter','base64-encode','url-encode-decode','hash-generator']},
  'remove-duplicate-lines':{name:'Remove Duplicate Lines',input:'#rd-input',output:'#rd-output',run:'#rd-process',targets:['case-converter','word-counter','character-counter','base64-encode','hash-generator']},
  'uuid-generator':{name:'UUID Generator',output:'#uuid-output',targets:['case-converter','remove-duplicate-lines','base64-encode','hash-generator','qr-code-generator']},
  'word-counter':{name:'Word Counter',input:'#wc-input',output:'#wc-input',targets:['case-converter','remove-duplicate-lines','base64-encode','url-encode-decode','hash-generator']},
  'character-counter':{name:'Character Counter',input:'#cc-input',output:'#cc-input',targets:['case-converter','word-counter','base64-encode','hash-generator']},
  'regex-tester':{name:'Regex Tester',input:'#regex-input'},
  'qr-code-generator':{name:'QR Code Generator',input:'#qr-input'},
  'barcode-generator':{name:'Barcode Generator',input:'#barcode-input'}
};

const IMAGE_CHAIN_TOOLS={
  'compress-image':{name:'Compress Image',fileInput:'#fileInput_compress_image',imgOut:'#imgAfter_compress_image',watch:'#actions_compress_image',outMime:'image/jpeg',outExt:'jpg',targets:['resize-image','webp-converter','crop-image','rotate-image','flip-image','blur-image','image-watermark','jpg-to-png']},
  'resize-image':{name:'Image Resizer',fileInput:'#img-input',imgOut:'#img-preview',watch:'#img-workspace',resizeTarget:true,outMime:'image/png',outExt:'png',targets:['compress-image','webp-converter','png-to-jpg','crop-image','rotate-image','flip-image','image-watermark']},
  'webp-converter':{name:'WebP Converter',fileInput:'#fileInput_webp_converter',imgOut:'#imgAfter_webp_converter',watch:'#actions_webp_converter',outMime:'image/webp',outExt:'webp',targets:['compress-image','resize-image','png-to-jpg','crop-image','rotate-image','flip-image']},
  'png-to-jpg':{name:'PNG to JPG Converter',fileInput:'#fileInput_png_to_jpg',imgOut:'#imgAfter_png_to_jpg',watch:'#actions_png_to_jpg',outMime:'image/jpeg',outExt:'jpg',targets:['compress-image','resize-image','webp-converter','jpg-to-png','crop-image','rotate-image']},
  'jpg-to-png':{name:'JPG to PNG Converter',fileInput:'#jp-input',imgOut:'#jp-preview',watch:'#jp-workspace',outMime:'image/png',outExt:'png',requireMime:'image/jpeg',targets:['compress-image','resize-image','webp-converter','png-to-jpg','bg-color-changer','image-watermark']},
  'crop-image':{name:'Crop Image',fileInput:'#fileInput_crop_image',imgOut:'#imgAfter_crop_image',watch:'#actions_crop_image',outMime:'image/png',outExt:'png',targets:['compress-image','resize-image','webp-converter','png-to-jpg','rotate-image']},
  'rotate-image':{name:'Rotate Image',fileInput:'#fileInput_rotate_image',imgOut:'#imgAfter_rotate_image',watch:'#actions_rotate_image',outMime:'image/png',outExt:'png',targets:['compress-image','resize-image','webp-converter','png-to-jpg','flip-image','crop-image']},
  'flip-image':{name:'Flip Image',fileInput:'#fileInput_flip_image',imgOut:'#imgAfter_flip_image',watch:'#actions_flip_image',outMime:'image/png',outExt:'png',targets:['compress-image','resize-image','webp-converter','png-to-jpg','rotate-image']},
  'blur-image':{name:'Blur Image',fileInput:'#fileInput_blur_image',imgOut:'#imgAfter_blur_image',watch:'#actions_blur_image',outMime:'image/png',outExt:'png',targets:['compress-image','resize-image','webp-converter','png-to-jpg','image-watermark']},
  'bg-color-changer':{name:'Background Color Changer',fileInput:'#fileInput_bg_color_changer',imgOut:'#imgAfter_bg_color_changer',watch:'#actions_bg_color_changer',outMime:'image/jpeg',outExt:'jpg',targets:['compress-image','resize-image','webp-converter','jpg-to-png']},
  'image-watermark':{name:'Image Watermark',fileInput:'#fileInput_image_watermark',imgOut:'#imgAfter_image_watermark',watch:'#actions_image_watermark',outMime:'image/png',outExt:'png',targets:['compress-image','resize-image','webp-converter','png-to-jpg']},
  'ico-generator':{name:'ICO Generator',fileInput:'#fileInput_ico_generator',imgOut:'#imgAfter_ico_generator',watch:'#actions_ico_generator',outMime:'image/png',outExt:'png',targets:['compress-image','resize-image','webp-converter']}
};

export const ToolVerseChain={
  TTL_MS:CHAIN_TTL_MS,
  save(entry){
    try{
      const now=Date.now();
      const record={
        type:entry.type,
        payload:entry.payload,
        mimeType:entry.mimeType||'',
        fileName:entry.fileName||'',
        sourceSlug:entry.sourceSlug||'',
        sourceName:entry.sourceName||'Previous Tool',
        targetSlug:entry.targetSlug||'',
        createdAt:now,
        expiresAt:now+CHAIN_TTL_MS
      };
      sessionStorage.setItem(CHAIN_KEY,JSON.stringify(record));
      return true;
    }catch{
      return false;
    }
  },
  peek(targetSlug=''){
    try{
      const raw=sessionStorage.getItem(CHAIN_KEY);
      if(!raw)return null;
      const parsed=JSON.parse(raw);
      if(!parsed||typeof parsed.expiresAt!=='number'||Date.now()>parsed.expiresAt){
        sessionStorage.removeItem(CHAIN_KEY);
        return null;
      }
      if(targetSlug&&parsed.targetSlug&&parsed.targetSlug!==targetSlug)return null;
      return parsed;
    }catch{
      return null;
    }
  },
  consume(targetSlug=''){
    const entry=this.peek(targetSlug);
    if(entry)this.clear();
    return entry;
  },
  clear(){
    try{sessionStorage.removeItem(CHAIN_KEY);}catch{}
  }
};

export function initToolVerseExperience(){
  if(window.ToolVerseExperience)return window.ToolVerseExperience;
  ensureStyles();
  const state={favorites:new Set(read('favorites',[])),recent:read('recent',[]),density:read('density','comfortable'),lastFilter:read('filter','all')};
  const api={state,chain:ToolVerseChain,refresh:()=>refreshAll(state),clearPreferences:()=>clearPreferences(state),openCommandPalette:()=>openCommandPalette(state)};
  window.ToolVerseExperience=api;
  window.ToolVerseChain=ToolVerseChain;

  document.documentElement.dataset.toolDensity=state.density;
  trackCurrentTool(state);
  enhanceHomepage(state);
  initUtilityRepair();
  initToolChaining();
  installGlobalShortcuts(state);
  installNetworkStatus();
  return api;
}

function ensureStyles(){
  if(document.querySelector('link[data-toolverse-experience]'))return;
  const link=document.createElement('link');
  link.rel='stylesheet';
  link.href=pageBasePrefix()+'css/toolverse-experience.css';
  link.dataset.toolverseExperience='';
  document.head.appendChild(link);
}

function getAllTools(){
  const prefix=pageBasePrefix();
  if(Array.isArray(window.TOOLVERSE_TOOLS)&&window.TOOLVERSE_TOOLS.length){
    return window.TOOLVERSE_TOOLS.map(t=>({
      slug:t.slug,
      href:`${prefix}tools/${t.slug}.html`,
      name:t.name||'Tool',
      category:t.category||'Utility',
      description:t.desc||'',
      keywords:Array.isArray(t.keywords)?t.keywords.join(' '):String(t.keywords||'')
    }));
  }
  return toolCards().map(card=>{
    const m=toolMeta(card);
    return{slug:m.href?.match(/\/([^/]+)\.html$/)?.[1]||'',href:m.href,name:m.name,category:m.category,description:m.description,keywords:''};
  });
}

function enhanceHomepage(state){
  const grid=document.getElementById('tools-arcade-grid');
  if(!grid)return;
  const container=grid.closest('.container');
  const heading=container?.querySelector('.arcade-heading');
  const toolbar=document.createElement('section');
  toolbar.className='tv-productivity-bar';
  toolbar.setAttribute('aria-label','ToolVerse productivity controls');
  toolbar.innerHTML=`<div class="tv-productivity-copy"><span>PERSONAL TOOLKIT</span><strong>Pick up where you left off.</strong></div><div class="tv-productivity-actions"><button type="button" data-tv-command>⌘ Search</button><button type="button" data-tv-favorites>★ Favorites <b data-tv-favorite-count>0</b></button><button type="button" data-tv-density>${state.density==='compact'?'Comfortable':'Compact'} view</button><button type="button" data-tv-reset>Reset</button></div>`;
  heading?.insertAdjacentElement('afterend',toolbar);

  const recent=document.createElement('section');
  recent.className='tv-recent-section';
  recent.dataset.tvRecent='';
  recent.setAttribute('aria-label','Recent and pinned tools');
  toolbar.insertAdjacentElement('afterend',recent);

  const empty=document.createElement('div');
  empty.className='tv-empty-state';
  empty.hidden=true;
  empty.innerHTML='<strong>No tools match this view.</strong><span>Clear the filter or open command search.</span><button type="button" data-tv-clear-filter>Show all tools</button>';
  grid.insertAdjacentElement('afterend',empty);

  toolCards().forEach(card=>decorateCard(card,state));
  syncFilterCounts();
  restoreFilter(state);
  renderRecent(state);
  refreshAll(state);

  document.addEventListener('click',event=>{
    const favorite=event.target.closest('[data-tv-favorite-tool]');
    if(favorite){event.preventDefault();event.stopPropagation();toggleFavorite(favorite.dataset.tvFavoriteTool,state);return}
    if(event.target.closest('[data-tv-command]'))openCommandPalette(state);
    if(event.target.closest('[data-tv-favorites]'))applyFavoritesView(state);
    if(event.target.closest('[data-tv-density]'))toggleDensity(state);
    if(event.target.closest('[data-tv-reset]'))clearPreferences(state);
    if(event.target.closest('[data-tv-clear-filter]'))showAll(state);
    const card=event.target.closest('.arcade-tool-card');
    if(card)rememberRecent(toolMeta(card),state);
  });

  document.querySelectorAll('.arcade-filter').forEach(button=>button.addEventListener('click',()=>{
    state.lastFilter=button.dataset.filter||'all';write('filter',state.lastFilter);queueMicrotask(()=>updateEmptyState());
  }));

  const search=document.getElementById('hero-search');
  if(search){
    const params=new URLSearchParams(location.search);const initial=params.get('q');
    if(initial){search.value=initial;search.dispatchEvent(new Event('input',{bubbles:true}));search.scrollIntoView({block:'center'});}
    search.addEventListener('input',()=>updateEmptyState());
  }
}

function decorateCard(card,state){
  const meta=toolMeta(card);
  card.dataset.toolName=meta.name.toLowerCase();
  card.dataset.toolSearch=`${meta.name} ${meta.category} ${meta.description}`.toLowerCase();
  card.querySelector('.tool-favorite')?.remove();
  if(card.querySelector('[data-tv-favorite-tool]'))return;
  const button=document.createElement('button');
  button.type='button';button.className='tv-favorite-button';button.dataset.tvFavoriteTool=meta.href;
  button.setAttribute('aria-label',`Favorite ${meta.name}`);
  card.appendChild(button);
}

function toggleFavorite(href,state){
  state.favorites.has(href)?state.favorites.delete(href):state.favorites.add(href);
  write('favorites',[...state.favorites]);refreshAll(state);
}
function refreshAll(state){
  toolCards().forEach(card=>{const href=card.getAttribute('href');const active=state.favorites.has(href);card.classList.toggle('is-favorite',active);const button=card.querySelector('[data-tv-favorite-tool]');if(button){button.textContent=active?'★':'☆';button.setAttribute('aria-pressed',String(active));}});
  const count=document.querySelector('[data-tv-favorite-count]');if(count)count.textContent=String(state.favorites.size);
  renderRecent(state);updateEmptyState();
}
function renderRecent(state){
  const host=document.querySelector('[data-tv-recent]');if(!host)return;
  const catalogByHref=new Map(toolCards().map(card=>[card.getAttribute('href'),toolMeta(card)]));
  const pinnedItems=[...state.favorites].map(href=>catalogByHref.get(href)).filter(Boolean).map(item=>({...item,badge:'★ Pinned',isPinned:true}));
  const pinnedHrefs=new Set(pinnedItems.map(item=>item.href));
  const recentItems=state.recent.filter(item=>item&&item.href&&!pinnedHrefs.has(item.href)).slice(0,5).map(item=>({...item,badge:item.category||'Recent',isPinned:false}));
  const items=[...pinnedItems,...recentItems];
  host.hidden=!items.length;
  host.innerHTML=items.length?`<div class="tv-section-heading"><span>RECENT &amp; PINNED</span>${state.recent.length?'<button type="button" data-tv-clear-recent>Clear recent</button>':''}</div><div class="tv-recent-grid">${items.map(item=>`<a class="${item.isPinned?'is-pinned':''}" href="${escapeHtml(item.href)}"><span>${escapeHtml(item.badge)}</span><strong>${escapeHtml(item.name)}</strong><small>Open tool →</small></a>`).join('')}</div>`:'';
  host.querySelector('[data-tv-clear-recent]')?.addEventListener('click',()=>{state.recent=[];write('recent',[]);renderRecent(state)});
}
function rememberRecent(meta,state){
  if(!meta?.href)return;
  state.recent=[meta,...state.recent.filter(item=>item.href!==meta.href)].slice(0,5);write('recent',state.recent);
}
function trackCurrentTool(state){
  const slug=currentToolSlug();if(!slug)return;
  const name=document.querySelector('h1')?.textContent?.trim()||slug.replace(/-/g,' ');
  const category=document.querySelector('.tool-category-badge')?.textContent?.trim()||'Tool';
  rememberRecent({href:`tools/${slug}.html`,name,category,description:''},state);
}
function applyFavoritesView(state){
  const cards=toolCards();cards.forEach(card=>card.hidden=!state.favorites.has(card.getAttribute('href')));
  document.querySelectorAll('.arcade-filter').forEach(button=>{button.classList.remove('active');button.setAttribute('aria-pressed','false')});
  const status=document.getElementById('arcade-filter-status');if(status)status.textContent=`Showing ${state.favorites.size} favorite tool${state.favorites.size===1?'':'s'}`;
  updateEmptyState();
}
function toggleDensity(state){
  state.density=state.density==='compact'?'comfortable':'compact';write('density',state.density);document.documentElement.dataset.toolDensity=state.density;
  const button=document.querySelector('[data-tv-density]');if(button)button.textContent=state.density==='compact'?'Comfortable view':'Compact view';
}
function clearPreferences(state){
  ['favorites','recent','density','filter'].forEach(key=>localStorage.removeItem(STORAGE_PREFIX+key));state.favorites.clear();state.recent=[];state.density='comfortable';state.lastFilter='all';document.documentElement.dataset.toolDensity='comfortable';showAll(state);refreshAll(state);window.showToast?.('ToolVerse preferences reset','success');
}
function showAll(state){
  const all=document.querySelector('.arcade-filter[data-filter="all"]');all?.click();state.lastFilter='all';write('filter','all');
}
function restoreFilter(state){
  const button=document.querySelector(`.arcade-filter[data-filter="${CSS.escape(state.lastFilter)}"]`);if(button&&state.lastFilter!=='all')setTimeout(()=>button.click(),0);
}
function syncFilterCounts(){
  document.querySelectorAll('.arcade-filter').forEach(button=>{const filter=button.dataset.filter;const count=filter==='all'?toolCards().length:toolCards().filter(card=>card.dataset.category===filter).length;const node=button.querySelector('.arcade-filter-count');if(node)node.textContent=String(count)});
}
function updateEmptyState(){
  const empty=document.querySelector('.tv-empty-state');if(!empty)return;empty.hidden=toolCards().some(card=>!card.hidden);
}

function initToolChaining(){
  const slug=currentToolSlug();
  if(!slug)return;
  const textCfg=TEXT_CHAIN_TOOLS[slug];
  const imgCfg=IMAGE_CHAIN_TOOLS[slug];
  if(!textCfg&&!imgCfg)return;

  const workspace=document.querySelector('.tool-interface-body')||document.querySelector('.tool-workspace');
  if(!workspace)return;

  const pending=ToolVerseChain.consume(slug);
  if(pending){
    applyIncomingChain(pending,textCfg,imgCfg,workspace);
  }

  if(textCfg&&textCfg.targets?.length){
    renderChainBar({
      kind:'text',
      slug,
      cfg:textCfg,
      workspace,
      targetCatalog:TEXT_CHAIN_TOOLS
    });
  }else if(imgCfg&&imgCfg.targets?.length){
    renderChainBar({
      kind:'image',
      slug,
      cfg:imgCfg,
      workspace,
      targetCatalog:IMAGE_CHAIN_TOOLS
    });
  }
}

function showChainBanner(workspace,sourceName){
  workspace.querySelector('[data-tv-chain-banner]')?.remove();
  const banner=document.createElement('div');
  banner.className='tv-chain-banner';
  banner.dataset.tvChainBanner='';
  banner.setAttribute('role','status');
  banner.innerHTML=`<span>Loaded from <strong>${escapeHtml(sourceName||'Previous Tool')}</strong></span><button type="button" class="tv-chain-banner__close" data-tv-chain-dismiss aria-label="Dismiss loaded banner">×</button>`;
  banner.querySelector('[data-tv-chain-dismiss]')?.addEventListener('click',()=>banner.remove());
  const anchor=workspace.querySelector('.forge-workspace-state');
  if(anchor)anchor.insertAdjacentElement('afterend',banner);
  else workspace.prepend(banner);
}

function dataUrlToBlob(dataUrl){
  const parts=String(dataUrl||'').split(',');
  const mimeMatch=parts[0]?.match(/:(.*?);/);
  const mime=mimeMatch?mimeMatch[1]:'image/png';
  const binary=atob(parts[1]||'');
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return new Blob([bytes],{type:mime});
}

async function ensureImageMime(dataUrl,targetMime){
  const blob=dataUrlToBlob(dataUrl);
  if(!targetMime||blob.type===targetMime)return blob;
  const img=new Image();
  img.src=dataUrl;
  await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;});
  const canvas=document.createElement('canvas');
  canvas.width=img.naturalWidth||img.width;
  canvas.height=img.naturalHeight||img.height;
  const ctx=canvas.getContext('2d');
  if(targetMime==='image/jpeg'){
    ctx.fillStyle='#ffffff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
  }
  ctx.drawImage(img,0,0);
  return await new Promise(resolve=>canvas.toBlob(resolve,targetMime,0.92));
}

function applyIncomingChain(pending,textCfg,imgCfg,workspace){
  if(pending.type==='text'&&textCfg?.input){
    const inputEl=document.querySelector(textCfg.input);
    if(inputEl){
      inputEl.value=pending.payload;
      inputEl.dispatchEvent(new Event('input',{bubbles:true}));
      if(textCfg.run){
        setTimeout(()=>document.querySelector(textCfg.run)?.click(),0);
      }
      showChainBanner(workspace,pending.sourceName);
    }
    return;
  }
  if(pending.type==='image'&&imgCfg?.fileInput){
    const fileInput=document.querySelector(imgCfg.fileInput);
    if(!fileInput)return;
    ensureImageMime(pending.payload,imgCfg.requireMime).then(blob=>{
      const ext=(blob.type.split('/')[1]||'png').replace('jpeg','jpg');
      const name=pending.fileName?pending.fileName.replace(/\.[^.]+$/,`.${ext}`):`chained.${ext}`;
      const file=new File([blob],name,{type:blob.type||'image/png'});
      const dt=new DataTransfer();
      dt.items.add(file);
      fileInput.files=dt.files;
      fileInput.dispatchEvent(new Event('change',{bubbles:true}));
      showChainBanner(workspace,pending.sourceName);
    }).catch(()=>{});
  }
}

function exportImageElementToDataUrl(imgEl,cfg){
  if(!imgEl||!imgEl.src||!imgEl.naturalWidth)return '';
  const canvas=document.createElement('canvas');
  if(cfg.resizeTarget){
    const w=parseInt(document.getElementById('img-w')?.value,10)||imgEl.naturalWidth;
    const h=parseInt(document.getElementById('img-h')?.value,10)||imgEl.naturalHeight;
    canvas.width=Math.max(1,w);
    canvas.height=Math.max(1,h);
  }else{
    canvas.width=imgEl.naturalWidth;
    canvas.height=imgEl.naturalHeight;
  }
  const ctx=canvas.getContext('2d');
  if(cfg.outMime==='image/jpeg'){
    ctx.fillStyle='#ffffff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
  }
  ctx.drawImage(imgEl,0,0,canvas.width,canvas.height);
  return canvas.toDataURL(cfg.outMime||'image/png',0.92);
}

function renderChainBar({kind,slug,cfg,workspace,targetCatalog}){
  if(workspace.querySelector('[data-tv-chain-bar]'))return;
  const bar=document.createElement('div');
  bar.className='tv-chain-bar';
  bar.dataset.tvChainBar='';
  const selectId=`tv-chain-target-${slug}`;
  const options=cfg.targets.map(targetSlug=>{
    const targetName=targetCatalog[targetSlug]?.name||targetSlug.replace(/-/g,' ');
    return `<option value="${escapeHtml(targetSlug)}">${escapeHtml(targetName)}</option>`;
  }).join('');
  bar.innerHTML=`<label class="tv-chain-bar__label" for="${selectId}">Send Output To</label><div class="tv-chain-bar__controls"><select id="${selectId}" class="tv-chain-bar__select" aria-label="Send output to another tool">${options}</select><button type="button" class="btn btn-secondary btn-sm tv-chain-bar__btn" data-tv-chain-send>Chain →</button></div>`;

  const utilityActions=workspace.querySelector('.tool-actions, .tool-utility-actions, .tool-footer');
  if(utilityActions)utilityActions.insertAdjacentElement('beforebegin',bar);
  else workspace.appendChild(bar);

  const select=bar.querySelector('select');
  const sendBtn=bar.querySelector('[data-tv-chain-send]');

  const syncImageReady=()=>{
    if(kind!=='image')return;
    const watchEl=cfg.watch?document.querySelector(cfg.watch):null;
    const imgEl=document.querySelector(cfg.imgOut);
    const ready=Boolean(imgEl?.src&&(!watchEl||getComputedStyle(watchEl).display!=='none'));
    bar.classList.toggle('is-disabled',!ready);
    sendBtn.disabled=!ready;
  };

  if(kind==='image'){
    syncImageReady();
    const observer=new MutationObserver(syncImageReady);
    observer.observe(workspace,{subtree:true,attributes:true,attributeFilter:['style','src','hidden','class']});
    document.querySelector(cfg.imgOut)?.addEventListener('load',syncImageReady);
  }

  sendBtn.addEventListener('click',()=>{
    const targetSlug=select.value;
    if(!targetSlug)return;
    if(kind==='text'){
      const outNodes=[...document.querySelectorAll(cfg.output)];
      const value=outNodes.map(n=>('value' in n?n.value:n.textContent)||'').find(v=>v.trim().length>0)||'';
      if(!value.trim()){
        window.showToast?.('Generate or enter output text before chaining.','error');
        return;
      }
      const saved=ToolVerseChain.save({
        type:'text',
        payload:value,
        sourceSlug:slug,
        sourceName:cfg.name,
        targetSlug
      });
      if(!saved){
        window.showToast?.('Unable to store chained output in browser session.','error');
        return;
      }
      location.href=`${targetSlug}.html`;
      return;
    }

    const imgEl=document.querySelector(cfg.imgOut);
    const dataUrl=exportImageElementToDataUrl(imgEl,cfg);
    if(!dataUrl){
      window.showToast?.('Upload or process an image before chaining.','error');
      return;
    }
    const saved=ToolVerseChain.save({
      type:'image',
      payload:dataUrl,
      mimeType:cfg.outMime||'image/png',
      fileName:`${slug}_result.${cfg.outExt||'png'}`,
      sourceSlug:slug,
      sourceName:cfg.name,
      targetSlug
    });
    if(!saved){
      window.showToast?.('Processed image exceeds browser session storage quota for chaining.','error');
      return;
    }
    location.href=`${targetSlug}.html`;
  });
}

function fuzzyScore(tool,query){
  if(!query)return 1;
  const q=query.toLowerCase().trim();
  const name=(tool.name||'').toLowerCase();
  const cat=(tool.category||'').toLowerCase();
  const kw=(tool.keywords||'').toLowerCase();
  const desc=(tool.description||'').toLowerCase();

  if(name===q)return 1000;
  if(name.startsWith(q))return 800-name.length;
  const nameIdx=name.indexOf(q);
  if(nameIdx!==-1)return 650-nameIdx;
  if(cat.includes(q)||kw.includes(q))return 450;
  if(desc.includes(q))return 250;

  const compact=q.replace(/\s+/g,'');
  const target=`${name} ${cat} ${kw}`;
  let ti=0,qi=0,gaps=0;
  while(ti<target.length&&qi<compact.length){
    if(target[ti]===compact[qi]){qi++;}
    else if(qi>0){gaps++;}
    ti++;
  }
  if(qi===compact.length)return Math.max(10,180-gaps);
  return 0;
}

function installGlobalShortcuts(state){
  document.querySelectorAll('[data-command-trigger]').forEach(button=>{
    button.addEventListener('click',()=>openCommandPalette(state));
  });
  document.addEventListener('keydown',event=>{
    const typing=/input|textarea|select/i.test(event.target.tagName)||event.target.isContentEditable;
    if((event.ctrlKey&&event.key.toLowerCase()==='k')||(event.metaKey&&event.key.toLowerCase()==='k')){
      event.preventDefault();
      openCommandPalette(state);
      return;
    }
    if(event.key==='/'&&!typing){
      event.preventDefault();
      const search=document.getElementById('hero-search');
      search?search.focus():openCommandPalette(state);
      return;
    }
    if(event.key==='Escape')closeCommandPalette();
  });
}

let lastPaletteFocus=null;
function closeCommandPalette(){
  const dialog=document.querySelector('[data-tv-command-dialog]');
  if(!dialog)return;
  dialog.remove();
  lastPaletteFocus?.focus?.();
  lastPaletteFocus=null;
}

function openCommandPalette(state){
  document.querySelector('[data-tv-command-dialog]')?.remove();
  lastPaletteFocus=document.activeElement;
  const allTools=getAllTools();
  const prefix=pageBasePrefix();
  const recentSlugs=new Set((state?.recent||[]).map(item=>item.href?.match(/\/([^/]+)\.html$/)?.[1]).filter(Boolean));

  const dialog=document.createElement('div');
  dialog.className='tv-command-backdrop';
  dialog.dataset.tvCommandDialog='';
  dialog.innerHTML=`<section class="tv-command" role="dialog" aria-modal="true" aria-label="Tool command search"><div class="tv-command-head"><strong>Find any ToolVerse utility</strong><button type="button" data-tv-command-close aria-label="Close command search">×</button></div><input type="search" data-tv-command-input aria-label="Search tools by name, category, or keyword" placeholder="Search 70 tools by name, category, or keyword…" autocomplete="off"><div class="tv-command-results" role="listbox" data-tv-command-results></div><footer><span>↑↓ Navigate</span><span>Enter Open</span><span>Esc Close</span></footer></section>`;
  document.body.appendChild(dialog);

  const input=dialog.querySelector('[data-tv-command-input]');
  const results=dialog.querySelector('[data-tv-command-results]');
  let active=0;

  const getMatches=()=>{
    const query=input.value.trim();
    if(!query){
      const sorted=[...allTools].sort((a,b)=>(recentSlugs.has(b.slug)?1:0)-(recentSlugs.has(a.slug)?1:0));
      return sorted.slice(0,10);
    }
    return allTools
      .map(tool=>({tool,score:fuzzyScore(tool,query)}))
      .filter(entry=>entry.score>0)
      .sort((a,b)=>b.score-a.score)
      .slice(0,10)
      .map(entry=>entry.tool);
  };

  const updateActiveClass=()=>{
    const links=[...results.querySelectorAll('a')];
    links.forEach((link,idx)=>{
      const isAct=idx===active;
      link.classList.toggle('active',isAct);
      link.setAttribute('aria-selected',String(isAct));
      if(isAct)link.scrollIntoView({block:'nearest'});
    });
  };

  const render=()=>{
    const matches=getMatches();
    if(active>=matches.length)active=0;
    results.innerHTML=matches.length?matches.map((tool,index)=>`<a class="${index===active?'active':''}" role="option" aria-selected="${index===active}" href="${escapeHtml(tool.href||`${prefix}tools/${tool.slug}.html`)}"><span>${escapeHtml(tool.category)}</span><strong>${escapeHtml(tool.name)}</strong><small>${escapeHtml(tool.description)}</small></a>`).join(''):'<p class="tv-command-empty">No matching tool found.</p>';
  };

  input.addEventListener('input',()=>{active=0;render()});
  input.addEventListener('keydown',event=>{
    const links=[...results.querySelectorAll('a')];
    if(event.key==='ArrowDown'){event.preventDefault();if(links.length){active=(active+1)%links.length;updateActiveClass();}}
    if(event.key==='ArrowUp'){event.preventDefault();if(links.length){active=(active-1+links.length)%links.length;updateActiveClass();}}
    if(event.key==='Enter'&&links[active]){event.preventDefault();links[active].click();}
    if(event.key==='Escape'){event.preventDefault();closeCommandPalette();}
  });
  dialog.addEventListener('click',event=>{
    if(event.target===dialog||event.target.closest('[data-tv-command-close]'))closeCommandPalette();
  });
  render();
  input.focus();
}

function installNetworkStatus(){
  let node=document.querySelector('[data-tv-network]');if(!node){node=document.createElement('div');node.className='tv-network-status';node.dataset.tvNetwork='';document.body.appendChild(node)}
  const update=()=>{node.textContent=navigator.onLine?'ONLINE · LOCAL TOOLS READY':'OFFLINE · BROWSER TOOLS STILL AVAILABLE';node.classList.toggle('is-offline',!navigator.onLine)};window.addEventListener('online',update);window.addEventListener('offline',update);update();
}

function initUtilityRepair(){
  const card=document.querySelector('[data-repair-utility="compress-image"]');
  if(!card||card.dataset.repairBound==='true')return;
  card.dataset.repairBound='true';
  card.dataset.repairState='unstable';

  const EVENT_NAME='nimo:project-event';
  const emit=(type,detail={})=>{
    window.dispatchEvent(new CustomEvent(EVENT_NAME,{
      detail:createProjectEvent(type,{moduleId:'toolverse',projectId:'compress-image',detail})
    }));
  };

  const cloneApprovedWrench=()=>{
    const source=document.querySelector('.premium-wrench-svg');
    if(!source)return null;
    const clone=source.cloneNode(true);
    clone.removeAttribute('role');
    clone.removeAttribute('aria-labelledby');
    clone.setAttribute('aria-hidden','true');
    clone.querySelectorAll('title, desc').forEach(node=>node.remove());
    const idMap=new Map();
    clone.querySelectorAll('[id]').forEach(node=>{
      const previous=node.id;
      const next=`repair-${previous}`;
      idMap.set(previous,next);
      node.id=next;
    });
    clone.querySelectorAll('*').forEach(node=>{
      for(const attribute of [...node.attributes]){
        let value=attribute.value;
        idMap.forEach((next,previous)=>{value=value.replaceAll(`url(#${previous})`,`url(#${next})`);});
        if(value!==attribute.value)node.setAttribute(attribute.name,value);
      }
    });
    return clone;
  };

  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer=window.matchMedia('(hover: hover) and (pointer: fine)');
  const controller=new AbortController();
  const status=document.createElement('span');
  status.className='utility-repair-status';
  status.setAttribute('aria-hidden','true');
  status.textContent='NIMO · Utility drift detected';
  card.appendChild(status);
  const live=document.createElement('p');
  live.className='visually-hidden utility-repair-live';
  live.setAttribute('aria-live','polite');
  live.setAttribute('aria-atomic','true');
  document.body.appendChild(live);

  let dodgeCount=0;
  let dodgeFrame=0;
  let lastDodge=0;
  let repairing=false;
  let repaired=false;
  let pendingPoint=null;
  let repairAnimation=null;

  const resetOffset=()=>{
    card.style.setProperty('--repair-x','0px');
    card.style.setProperty('--repair-y','0px');
  };

  const finishRepair=()=>{
    repaired=true;
    repairing=false;
    resetOffset();
    card.dataset.repairState='stable';
    status.textContent='NIMO · Utility stabilized';
    live.textContent='Compress Image utility stabilized and ready.';
    emit('repairEventCompleted',{dodges:dodgeCount,status:'stable'});
    controller.abort();
    if(dodgeFrame)cancelAnimationFrame(dodgeFrame);
  };

  const startRepair=(source)=>{
    if(repairing||repaired)return;
    repairing=true;
    resetOffset();
    card.dataset.repairState='repairing';
    live.textContent='NIMO is stabilizing the Compress Image utility.';
    emit('repairEventStarted',{source,dodges:dodgeCount});

    const wrenchShell=document.createElement('span');
    wrenchShell.className='utility-repair-wrench';
    const wrench=cloneApprovedWrench();
    if(wrench)wrenchShell.appendChild(wrench);
    card.appendChild(wrenchShell);

    const stages=[
      ['NIMO · Tracking module',0],
      ['NIMO · Wrench aligned',180],
      ['NIMO · Utility stabilized',440]
    ];
    stages.forEach(([text,delay])=>setTimeout(()=>{if(card.isConnected)status.textContent=text;},delay));
    if(wrenchShell.animate){
      const frames=reducedMotion.matches
        ?[{opacity:0},{opacity:1},{opacity:0}]
        :[
          {opacity:0,transform:'translate3d(12px,-8px,0) rotate(-3deg)'},
          {opacity:1,transform:'translate3d(0,0,0) rotate(1.5deg)',offset:.55},
          {opacity:0,transform:'translate3d(0,0,0) rotate(0deg)'}
        ];
      repairAnimation=wrenchShell.animate(frames,{duration:reducedMotion.matches?260:640,easing:'cubic-bezier(.2,.75,.25,1)',fill:'forwards'});
    }
    setTimeout(()=>{wrenchShell.remove();finishRepair();},reducedMotion.matches?300:680);
  };

  const renderDodge=()=>{
    dodgeFrame=0;
    if(!pendingPoint||repaired||repairing||reducedMotion.matches||!finePointer.matches||document.hidden)return;
    const now=performance.now();
    if(dodgeCount>=2||now-lastDodge<150)return;
    const rect=card.getBoundingClientRect();
    const direction=pendingPoint.x<rect.left+rect.width/2?1:-1;
    const x=direction*(dodgeCount===0?7:5);
    const y=dodgeCount===0?-3:3;
    card.style.setProperty('--repair-x',`${x}px`);
    card.style.setProperty('--repair-y',`${y}px`);
    dodgeCount+=1;
    lastDodge=now;
    if(dodgeCount>=2)setTimeout(()=>startRepair('pointer'),170);
  };
  const queueDodge=event=>{
    pendingPoint={x:event.clientX,y:event.clientY};
    if(!dodgeFrame)dodgeFrame=requestAnimationFrame(renderDodge);
  };

  card.addEventListener('pointerenter',queueDodge,{signal:controller.signal});
  card.addEventListener('pointermove',queueDodge,{signal:controller.signal});
  card.addEventListener('focus',resetOffset,{signal:controller.signal});
  card.addEventListener('keydown',event=>{
    if(!repaired&&!event.target.closest('[data-tv-favorite-tool]')&&(event.key==='Enter'||event.key===' ')){
      event.preventDefault();
      startRepair('keyboard');
    }
  },{signal:controller.signal});
  card.addEventListener('click',event=>{
    if(!repaired&&!event.target.closest('[data-tv-favorite-tool]')){
      event.preventDefault();
      startRepair('click');
    }
  },{signal:controller.signal});
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&dodgeFrame){cancelAnimationFrame(dodgeFrame);dodgeFrame=0;}
    if(document.hidden)repairAnimation?.pause();
    else repairAnimation?.play();
  },{signal:controller.signal});
}
