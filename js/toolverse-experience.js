import { createProjectEvent } from './nimo-core/federation/project-events.js';

const STORAGE_PREFIX='toolverse:';
const HOME_INTRO_SESSION_KEY='tv_home_intro_seen';
const CHAIN_KEY='toolverse:chain:v1';
const CHAIN_TTL_MS=10*60*1000;
const VAULT_DB_NAME='toolverse-vault';
const VAULT_STORE='files';
const VAULT_MAX_FILES=15;
const VAULT_MAX_BYTES=25*1024*1024;
const read=(key,fallback)=>{try{const raw=localStorage.getItem(STORAGE_PREFIX+key);return raw==null?fallback:JSON.parse(raw)}catch{return fallback}};
const write=(key,value)=>{try{localStorage.setItem(STORAGE_PREFIX+key,JSON.stringify(value))}catch{}};
const toolCards=()=>[...document.querySelectorAll('.arcade-tool-card')];
const toolMeta=card=>({href:card.getAttribute('href'),name:card.querySelector('h3')?.textContent?.trim()||'Tool',category:card.dataset.category||'utility',description:card.querySelector('p')?.textContent?.trim()||''});
const escapeHtml=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[char]));
const pageBasePrefix=()=>(location.pathname.includes('/tools/')||location.pathname.includes('/pages/'))?'../':'';
const siteRootPrefix=()=>location.pathname.startsWith('/ToolVerse/')?'/ToolVerse/':'/';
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

function formatVaultBytes(bytes){
  if(!Number.isFinite(bytes)||bytes<1)return '0 B';
  const units=['B','KB','MB','GB'];
  const i=Math.min(Math.floor(Math.log(bytes)/Math.log(1024)),units.length-1);
  const val=bytes/(1024**i);
  return `${i===0?val:val.toFixed(val>=10?1:2)} ${units[i]}`;
}

let vaultDbPromise=null;
const memoryVault=[];
const recentVaultDedupe=new Map();

function openVaultDb(){
  if(vaultDbPromise)return vaultDbPromise;
  if(typeof indexedDB==='undefined')return Promise.resolve(null);
  vaultDbPromise=new Promise(resolve=>{
    try{
      const req=indexedDB.open(VAULT_DB_NAME,1);
      req.onupgradeneeded=()=>{
        const db=req.result;
        if(!db.objectStoreNames.contains(VAULT_STORE)){
          const store=db.createObjectStore(VAULT_STORE,{keyPath:'id'});
          store.createIndex('folder','folder',{unique:false});
          store.createIndex('createdAt','createdAt',{unique:false});
        }
      };
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>resolve(null);
    }catch{
      resolve(null);
    }
  });
  return vaultDbPromise;
}

async function deleteVaultRecordRaw(id){
  if(!id)return false;
  const db=await openVaultDb();
  if(db){
    await new Promise(resolve=>{
      try{
        const tx=db.transaction(VAULT_STORE,'readwrite');
        tx.objectStore(VAULT_STORE).delete(id);
        tx.oncomplete=()=>resolve(true);
        tx.onerror=()=>resolve(false);
      }catch{resolve(false);}
    });
  }else{
    const idx=memoryVault.findIndex(item=>item.id===id);
    if(idx!==-1)memoryVault.splice(idx,1);
  }
  return true;
}

async function enforceVaultLimits(keepId=''){
  const items=await ToolVerseVault.list();
  let keptCount=0;
  let keptBytes=0;
  const toEvict=[];
  for(const item of items){
    const itemSize=Number(item.size)||0;
    const isKeep=keepId&&item.id===keepId;
    if(isKeep){
      keptCount++;
      keptBytes+=itemSize;
      continue;
    }
    if(keptCount+1>VAULT_MAX_FILES||keptBytes+itemSize>VAULT_MAX_BYTES){
      toEvict.push(item.id);
    }else{
      keptCount++;
      keptBytes+=itemSize;
    }
  }
  for(const evictId of toEvict){
    await deleteVaultRecordRaw(evictId);
  }
}

export const ToolVerseVault={
  MAX_FILES:VAULT_MAX_FILES,
  MAX_BYTES:VAULT_MAX_BYTES,
  async saveFile(fileOrBlob,{folder='uploaded',name,type,sourceTool}={}){
    if(!fileOrBlob||!fileOrBlob.size)return null;
    if(fileOrBlob.size>VAULT_MAX_BYTES){
      window.showToast?.('File exceeds the 25 MB local My Files limit and was not saved to the library.','info');
      return null;
    }
    const cleanFolder=folder==='final'?'final':'uploaded';
    const fileName=name||fileOrBlob.name||(cleanFolder==='final'?'output.bin':'uploaded-file');
    const fileType=type||fileOrBlob.type||'application/octet-stream';
    const tool=sourceTool||currentToolSlug()||'ToolVerse';
    const dedupeKey=`${cleanFolder}|${fileName}|${fileOrBlob.size}|${tool}`;
    const last=recentVaultDedupe.get(dedupeKey)||0;
    if(Date.now()-last<1500)return null;
    recentVaultDedupe.set(dedupeKey,Date.now());

    const id=(typeof crypto!=='undefined'&&crypto.randomUUID)?crypto.randomUUID():`tv-${Date.now()}-${Math.random().toString(36).slice(2,8)}`;
    const record={
      id,
      name:fileName,
      type:fileType,
      size:fileOrBlob.size,
      folder:cleanFolder,
      sourceTool:tool,
      createdAt:Date.now(),
      blob:fileOrBlob
    };

    const db=await openVaultDb();
    if(db){
      await new Promise(resolve=>{
        try{
          const tx=db.transaction(VAULT_STORE,'readwrite');
          tx.objectStore(VAULT_STORE).put(record);
          tx.oncomplete=()=>resolve(true);
          tx.onerror=()=>resolve(false);
        }catch{resolve(false);}
      });
    }else{
      memoryVault.unshift(record);
    }
    await enforceVaultLimits(id);
    if(cleanFolder==='final'){
      latestFinalOutputs.set(tool,{blob:fileOrBlob,fileName,type:fileType});
    }
    syncVaultUi();
    return id;
  },
  async list(folder=''){
    const db=await openVaultDb();
    let items=[];
    if(db){
      items=await new Promise(resolve=>{
        try{
          const tx=db.transaction(VAULT_STORE,'readonly');
          const req=tx.objectStore(VAULT_STORE).getAll();
          req.onsuccess=()=>resolve(Array.isArray(req.result)?req.result:[]);
          req.onerror=()=>resolve([]);
        }catch{resolve([]);}
      });
    }else{
      items=[...memoryVault];
    }
    if(folder)items=items.filter(item=>item.folder===folder);
    return items.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  },
  async get(id){
    if(!id)return null;
    const db=await openVaultDb();
    if(db){
      return await new Promise(resolve=>{
        try{
          const tx=db.transaction(VAULT_STORE,'readonly');
          const req=tx.objectStore(VAULT_STORE).get(id);
          req.onsuccess=()=>resolve(req.result||null);
          req.onerror=()=>resolve(null);
        }catch{resolve(null);}
      });
    }
    return memoryVault.find(item=>item.id===id)||null;
  },
  async remove(id){
    if(!id)return false;
    await deleteVaultRecordRaw(id);
    syncVaultUi();
    return true;
  },
  async clear(folder=''){
    const items=await this.list(folder);
    for(const item of items)await deleteVaultRecordRaw(item.id);
    syncVaultUi();
  },
  async usage(){
    const items=await this.list();
    return {count:items.length,bytes:items.reduce((sum,item)=>sum+(Number(item.size)||0),0)};
  },
  async shareItem(id){
    const record=await this.get(id);
    if(!record||!record.blob)return false;
    return shareOrDownloadFile({blob:record.blob,fileName:record.name||'toolverse-file',title:record.name||'ToolVerse File',skipVault:true});
  },
  async useInCurrentTool(id){
    const record=await this.get(id);
    if(!record||!record.blob)return false;
    const fileInput=document.querySelector('.tool-workspace input[type="file"], .tool-interface-body input[type="file"]');
    if(!fileInput){
      window.showToast?.('Open an upload tool to use this file.','info');
      return false;
    }
    const accept=String(fileInput.getAttribute('accept')||'').toLowerCase();
    const isPdf=/pdf/i.test(record.type)||/\.pdf$/i.test(record.name);
    const isImage=/^image\//i.test(record.type)||/\.(png|jpe?g|webp|gif|bmp|ico|svg)$/i.test(record.name);
    if(accept.includes('pdf')&&!accept.includes('image')&&!isPdf){
      window.showToast?.('Selected file is not a PDF. Choose a PDF file for this tool.','error');
      return false;
    }
    if(accept.includes('image')&&!accept.includes('pdf')&&!isImage){
      window.showToast?.('Selected file is not an image. Choose an image file for this tool.','error');
      return false;
    }

    let blob=record.blob;
    let fileName=record.name||'file';
    let fileType=record.type||blob.type||'application/octet-stream';
    if(fileInput.id==='jp-input'&&fileType!=='image/jpeg'){
      try{
        const url=URL.createObjectURL(blob);
        const img=new Image();
        img.src=url;
        await new Promise((res,rej)=>{img.onload=res;img.onerror=rej;});
        URL.revokeObjectURL(url);
        const cvs=document.createElement('canvas');
        cvs.width=img.naturalWidth||img.width;
        cvs.height=img.naturalHeight||img.height;
        const ctx=cvs.getContext('2d');
        ctx.fillStyle='#ffffff';
        ctx.fillRect(0,0,cvs.width,cvs.height);
        ctx.drawImage(img,0,0);
        blob=await new Promise(res=>cvs.toBlob(res,'image/jpeg',0.92));
        fileType='image/jpeg';
        fileName=fileName.replace(/\.[^.]+$/,'.jpg');
      }catch{}
    }

    const file=new File([blob],fileName,{type:fileType});
    const dt=new DataTransfer();
    dt.items.add(file);
    fileInput.dataset.tvInjecting='true';
    try{
      fileInput.files=dt.files;
      fileInput.dispatchEvent(new Event('change',{bubbles:true}));
    }finally{
      delete fileInput.dataset.tvInjecting;
    }
    closeVaultDrawer();
    window.showToast?.(`Loaded ${fileName} from My Files`,'success');
    return true;
  }
};

export function resolveToolMatch(query,toolsList=getAllTools()){
  const raw=String(query||'').trim();
  if(!raw||!toolsList?.length)return null;
  const cleaned=raw.replace(/\.html$/i,'').replace(/^\/?tools\//i,'').replace(/[-_/]+/g,' ').trim();
  if(!cleaned)return null;
  const exactSlug=raw.toLowerCase().replace(/\.html$/i,'').replace(/^\/?tools\//i,'').replace(/^\/+|\/+$/g,'');
  const direct=toolsList.find(t=>String(t.slug||'').toLowerCase()===exactSlug);
  if(direct)return{tool:direct,score:2000};

  const stopwords=new Set(['a','an','the','to','for','of','in','on','and','or','with','online','free','tool','tools','page','html','htm','index','app','file','files','non','existent']);
  const aliasMap={
    compressor:'compress',compression:'compress',compressing:'compress',
    converter:'convert',convertor:'convert',converting:'convert',
    resizer:'resize',resizing:'resize',
    cropper:'crop',cropping:'crop',
    rotator:'rotate',rotating:'rotate',
    formatter:'format',beautifier:'format',prettier:'format',pretty:'format',
    minifier:'minify',minifying:'minify',
    generator:'generate',creator:'generate',maker:'generate',
    calculator:'calculate',calc:'calculate',
    counter:'count',decoder:'decode',encoder:'encode',
    merger:'merge',splitter:'split',optimizer:'optimize',
    remover:'remove',extractor:'extract',tester:'test'
  };
  const stem=w=>{
    const clean=w.toLowerCase().replace(/[^a-z0-9]/g,'');
    if(!clean)return '';
    if(aliasMap[clean])return aliasMap[clean];
    return clean.replace(/(?:ing|ers?|or|ies|s)$/,m=>m==='ies'?'y':'');
  };

  const queryTokens=cleaned.toLowerCase().split(/\s+/).filter(Boolean);
  const meaningfulTokens=queryTokens.filter(t=>!stopwords.has(t)).map(stem).filter(Boolean);
  if(!meaningfulTokens.length)return null;

  let best=null;
  for(const tool of toolsList){
    const slugText=String(tool.slug||'').replace(/-/g,' ').toLowerCase();
    const nameText=String(tool.name||'').toLowerCase();
    const kwText=Array.isArray(tool.keywords)?tool.keywords.join(' ').toLowerCase():String(tool.keywords||'').toLowerCase();
    const catText=String(tool.category||'').toLowerCase();
    const descText=String(tool.description||tool.desc||'').toLowerCase();
    const allStems=new Set(`${slugText} ${nameText} ${kwText} ${catText} ${descText}`.split(/[^a-z0-9]+/).map(stem).filter(Boolean));
    const titleStems=new Set(`${slugText} ${nameText} ${kwText}`.split(/[^a-z0-9]+/).map(stem).filter(Boolean));

    let matched=0;
    let titleMatches=0;
    for(const tok of meaningfulTokens){
      if(titleStems.has(tok)){matched++;titleMatches++;}
      else if(allStems.has(tok)){matched++;}
    }
    if(matched===0)continue;
    const coverage=matched/meaningfulTokens.length;
    if(coverage<0.5||(meaningfulTokens.length>=2&&matched<2&&titleMatches===0))continue;

    let score=matched*120+titleMatches*90+coverage*100;
    const firstSlugToken=stem(slugText.split(/\s+/)[0]||'');
    if(meaningfulTokens[0]&&firstSlugToken===meaningfulTokens[0])score+=60;
    if(nameText.includes(cleaned.toLowerCase()))score+=150;
    if(!best||score>best.score)best={tool,score};
  }
  return(best&&best.score>=180)?best:null;
}

function handleSmartQueryAnd404(){
  const tools=getAllTools();
  if(!tools.length)return;
  const params=new URLSearchParams(location.search);
  const explicitTool=params.get('tool');
  const query=params.get('q');
  const path=location.pathname;
  const is404=/\/404(?:\.html)?$/i.test(path)||Boolean(document.querySelector('h1')?.textContent?.trim()==='404');

  if(explicitTool){
    const match=resolveToolMatch(explicitTool,tools);
    if(match&&match.tool.slug!==currentToolSlug()){
      location.replace(`${siteRootPrefix()}tools/${match.tool.slug}.html`);
      return;
    }
  }
  if(query&&(is404||path==='/'||path.endsWith('/index.html'))){
    const match=resolveToolMatch(query,tools);
    if(match){
      location.replace(`${siteRootPrefix()}tools/${match.tool.slug}.html`);
      return;
    }
  }
  if(is404&&!/^\/404(?:\.html)?$/i.test(path)){
    const match=resolveToolMatch(path,tools);
    if(match){
      location.replace(`${siteRootPrefix()}tools/${match.tool.slug}.html`);
    }
  }
}

export function initToolVerseExperience(){
  if(window.ToolVerseExperience)return window.ToolVerseExperience;
  ensureStyles();
  const state={favorites:new Set(read('favorites',[])),recent:read('recent',[]),density:read('density','comfortable'),lastFilter:read('filter','all')};
  const api={state,chain:ToolVerseChain,vault:ToolVerseVault,resolveToolMatch,shareOrDownloadFile,refresh:()=>refreshAll(state),clearPreferences:()=>clearPreferences(state),openCommandPalette:()=>openCommandPalette(state),openFilesDrawer:tab=>openVaultDrawer(tab)};
  window.ToolVerseExperience=api;
  window.ToolVerseChain=ToolVerseChain;
  window.ToolVerseVault=ToolVerseVault;
  window.ToolVerseResolveTool=resolveToolMatch;

  handleSmartQueryAnd404();
  document.documentElement.dataset.toolDensity=state.density;
  trackCurrentTool(state);
  initHomepageEntrance();
  initWorkflowShowcase(api);
  enhanceHomepage(state);
  initUtilityRepair();
  initToolChaining();
  initVaultCaptureAndUi();
  focusActiveToolWorkspace();
  installGlobalShortcuts(state);
  installNetworkStatus();
  return api;
}

function focusActiveToolWorkspace(){
  if(!currentToolSlug()||location.hash)return;
  requestAnimationFrame(()=>{
    const ws=document.querySelector('.tool-workspace');
    const active=document.activeElement;
    if(!ws||window.scrollY>0||(active&&active!==document.body&&active!==document.documentElement))return;
    const rect=ws.getBoundingClientRect();
    if(rect.top>window.innerHeight*0.45){
      ws.scrollIntoView({block:'start',behavior:'auto'});
    }
  });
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

function initHomepageEntrance(){
  if(currentToolSlug()||!document.body?.classList?.contains('homepage')||!document.getElementById('hero-section'))return;
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
  try{
    if(sessionStorage.getItem(HOME_INTRO_SESSION_KEY))return;
    sessionStorage.setItem(HOME_INTRO_SESSION_KEY,'1');
  }catch{
    return;
  }
  const root=document.documentElement;
  root.dataset.tvHomeIntroPlayed='once';
  root.classList.add('tv-home-intro');
  window.setTimeout(()=>root.classList.remove('tv-home-intro'),660);
}

function initWorkflowShowcase(api){
  const root=document.querySelector('[data-tv-showcase-slides]');
  if(!root||root.dataset.tvBound==='true')return;
  root.dataset.tvBound='true';
  const track=root.querySelector('[data-tv-showcase-track]');
  const slides=[...root.querySelectorAll('[data-tv-slide]')];
  const pills=[...root.querySelectorAll('[data-tv-slide-pill]')];
  const prevBtn=root.querySelector('[data-tv-slide-prev]');
  const nextBtn=root.querySelector('[data-tv-slide-next]');
  if(!track||!slides.length)return;

  const reducedMotion=window.matchMedia?.('(prefers-reduced-motion: reduce)');
  let index=0;
  let paused=false;
  let timer=0;

  const goTo=(nextIndex)=>{
    index=((nextIndex%slides.length)+slides.length)%slides.length;
    track.style.transform=`translateX(-${index*100}%)`;
    root.dataset.activeSlide=String(index);
    pills.forEach((pill,i)=>{
      const active=i===index;
      pill.classList.toggle('is-active',active);
      pill.setAttribute('aria-selected',String(active));
      pill.setAttribute('tabindex',active?'0':'-1');
    });
    slides.forEach((slide,i)=>{
      slide.setAttribute('aria-hidden',String(i!==index));
    });
  };

  const stopAuto=()=>{if(timer){clearInterval(timer);timer=0;}};
  const startAuto=()=>{
    stopAuto();
    if(paused||reducedMotion?.matches)return;
    timer=window.setInterval(()=>{
      if(!paused&&!document.hidden&&!reducedMotion?.matches)goTo(index+1);
    },5200);
  };

  const setPaused=(state)=>{
    paused=Boolean(state);
    root.dataset.paused=String(paused);
    paused?stopAuto():startAuto();
  };

  pills.forEach(pill=>{
    pill.addEventListener('click',()=>{
      goTo(Number(pill.dataset.tvSlidePill)||0);
      startAuto();
    });
    pill.addEventListener('keydown',event=>{
      if(event.key==='ArrowRight'){event.preventDefault();const next=(index+1)%slides.length;goTo(next);pills[next]?.focus();}
      if(event.key==='ArrowLeft'){event.preventDefault();const prev=(index-1+slides.length)%slides.length;goTo(prev);pills[prev]?.focus();}
    });
  });

  prevBtn?.addEventListener('click',()=>{goTo(index-1);startAuto();});
  nextBtn?.addEventListener('click',()=>{goTo(index+1);startAuto();});

  root.addEventListener('mouseenter',()=>setPaused(true));
  root.addEventListener('mouseleave',()=>setPaused(false));
  root.addEventListener('focusin',()=>setPaused(true));
  root.addEventListener('focusout',event=>{
    if(!root.contains(event.relatedTarget))setPaused(false);
  });

  let startX=0,startY=0,tracking=false;
  root.addEventListener('touchstart',event=>{
    const t=event.touches?.[0];
    if(!t)return;
    startX=t.clientX;startY=t.clientY;tracking=true;
  },{passive:true});
  root.addEventListener('touchend',event=>{
    if(!tracking)return;
    tracking=false;
    const t=event.changedTouches?.[0];
    if(!t)return;
    const dx=t.clientX-startX;
    const dy=t.clientY-startY;
    if(Math.abs(dx)>36&&Math.abs(dx)>Math.abs(dy)*1.2){
      dx<0?goTo(index+1):goTo(index-1);
      startAuto();
    }
  },{passive:true});

  reducedMotion?.addEventListener?.('change',startAuto);
  if(api)api.setShowcaseSlide=goTo;
  goTo(0);
  startAuto();
}

function enhanceHomepage(state){
  const grid=document.getElementById('tools-arcade-grid');
  if(!grid)return;
  const container=grid.closest('.container');
  const filterShell=container?.querySelector('.arcade-filter-shell');
  const heading=container?.querySelector('.arcade-heading');
  const toolbar=document.createElement('div');
  toolbar.className='tv-productivity-bar';
  toolbar.setAttribute('role','region');
  toolbar.setAttribute('aria-label','ToolVerse productivity controls');
  toolbar.innerHTML=`<div class="tv-productivity-copy"><span>PERSONAL TOOLKIT</span></div><div class="tv-productivity-actions"><button type="button" data-tv-command title="Open Command Palette (Ctrl+K)">⌘K Search</button><button type="button" data-tv-favorites>★ Favorites <b data-tv-favorite-count>0</b></button><button type="button" data-tv-density>${state.density==='compact'?'Comfortable':'Compact'} view</button><button type="button" data-tv-reset>Reset</button></div>`;
  if(filterShell)filterShell.appendChild(toolbar);
  else heading?.insertAdjacentElement('afterend',toolbar);

  const recent=document.createElement('section');
  recent.className='tv-recent-section';
  recent.dataset.tvRecent='';
  recent.hidden=true;
  recent.setAttribute('aria-label','Recent and pinned tools');
  (filterShell||toolbar).insertAdjacentElement('afterend',recent);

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
  const host=card.closest('.arcade-tool-card-wrap')||card;
  if(host.querySelector('[data-tv-favorite-tool]'))return;
  const button=document.createElement('button');
  button.type='button';button.className='tv-favorite-button';button.dataset.tvFavoriteTool=meta.href;
  button.setAttribute('aria-label',`Favorite ${meta.name}`);
  host.appendChild(button);
}

function toggleFavorite(href,state){
  state.favorites.has(href)?state.favorites.delete(href):state.favorites.add(href);
  write('favorites',[...state.favorites]);refreshAll(state);
}
function refreshAll(state){
  toolCards().forEach(card=>{const href=card.getAttribute('href');const active=state.favorites.has(href);const host=card.closest('.arcade-tool-card-wrap')||card;card.classList.toggle('is-favorite',active);host.classList.toggle('is-favorite',active);const button=host.querySelector('[data-tv-favorite-tool]');if(button){button.textContent=active?'★':'☆';button.setAttribute('aria-pressed',String(active));}});
  const count=document.querySelector('[data-tv-favorite-count]');if(count)count.textContent=String(state.favorites.size);
  renderRecent(state);updateEmptyState();
}
function renderRecent(state){
  const host=document.querySelector('[data-tv-recent]');if(!host)return;
  const catalogByHref=new Map(toolCards().map(card=>[card.getAttribute('href'),toolMeta(card)]));
  const pinnedItems=[...state.favorites].map(href=>catalogByHref.get(href)).filter(Boolean).map(item=>({...item,badge:'★',isPinned:true}));
  const pinnedHrefs=new Set(pinnedItems.map(item=>item.href));
  const recentItems=state.recent.filter(item=>item&&item.href&&!pinnedHrefs.has(item.href)).slice(0,5).map(item=>({...item,badge:'↺',isPinned:false}));
  const items=[...pinnedItems,...recentItems];
  host.hidden=!items.length;
  host.innerHTML=items.length?`<div class="tv-recent-strip"><div class="tv-section-heading"><span>RECENT &amp; PINNED</span></div><div class="tv-recent-grid">${items.map(item=>`<a class="tv-recent-chip${item.isPinned?' is-pinned':''}" href="${escapeHtml(item.href)}"><span class="tv-chip-icon" aria-hidden="true">${escapeHtml(item.badge)}</span><strong>${escapeHtml(item.name)}</strong></a>`).join('')}</div>${state.recent.length?'<button type="button" class="tv-recent-clear" data-tv-clear-recent>Clear</button>':''}</div>`:'';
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
  const cards=toolCards();cards.forEach(card=>{const hide=!state.favorites.has(card.getAttribute('href'));card.hidden=hide;const wrap=card.closest('.arcade-tool-card-wrap');if(wrap)wrap.hidden=hide;});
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
  const hashFilter=window.location.hash?window.location.hash.slice(1):'';
  if(hashFilter&&document.querySelector(`.arcade-filter[data-filter="${CSS.escape(hashFilter)}"]`))return;
  const button=document.querySelector(`.arcade-filter[data-filter="${CSS.escape(state.lastFilter)}"]`);if(button&&state.lastFilter!=='all')setTimeout(()=>button.click(),0);
}
function syncFilterCounts(){
  document.querySelectorAll('.arcade-filter').forEach(button=>{const filter=button.dataset.filter;const count=filter==='all'?toolCards().length:toolCards().filter(card=>card.dataset.category===filter).length;const node=button.querySelector('.arcade-filter-count');if(node)node.textContent=String(count)});
}
function updateEmptyState(){
  const empty=document.querySelector('.tv-empty-state');if(!empty)return;empty.hidden=toolCards().some(card=>!card.hidden);
}

const trackedBlobUrls=new Map();
const downloadedBlobUrls=new Set();
const latestFinalOutputs=new Map();
let activeVaultTab='uploaded';
let lastVaultFocus=null;

async function shareOrDownloadFile({blob,fileName='toolverse-output',title='ToolVerse File',skipVault=false}={}){
  if(!blob)return false;
  const mime=blob.type||'application/octet-stream';
  try{
    if(typeof navigator!=='undefined'&&typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&typeof File==='function'){
      const file=blob instanceof File?blob:new File([blob],fileName,{type:mime});
      if(navigator.canShare({files:[file]})){
        await navigator.share({files:[file],title});
        window.showToast?.(`Shared ${fileName}`,'success');
        return true;
      }
    }
  }catch(err){
    if(err&&err.name==='AbortError')return false;
  }
  if(typeof window.toolverseDownload==='function'){
    window.toolverseDownload(blob,fileName,{skipVault});
  }else{
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;
    a.download=fileName;
    a.rel='noopener';
    a.style.display='none';
    if(skipVault)a.dataset.tvSkipVault='true';
    document.body.appendChild(a);
    a.click();
    setTimeout(()=>a.remove(),250);
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  window.showToast?.(`Saved ${fileName}`,'success');
  return true;
}

async function resolveCurrentToolOutputBlob(){
  const slug=currentToolSlug();
  if(!slug)return null;
  const imgCfg=IMAGE_CHAIN_TOOLS[slug];
  if(imgCfg){
    const imgEl=document.querySelector(imgCfg.imgOut);
    if(imgEl?.src&&imgEl.naturalWidth>0){
      const tracked=trackedBlobUrls.get(imgEl.src);
      if(tracked&&tracked.size>0&&!imgCfg.resizeTarget){
        return {blob:tracked,fileName:`${slug}_result.${imgCfg.outExt||'png'}`,title:imgCfg.name};
      }
      const dataUrl=exportImageElementToDataUrl(imgEl,imgCfg);
      if(dataUrl){
        return {blob:dataUrlToBlob(dataUrl),fileName:`${slug}_result.${imgCfg.outExt||'png'}`,title:imgCfg.name};
      }
    }
  }
  if(slug==='qr-code-generator'){
    const qrCanvas=document.querySelector('#qrcode-container canvas');
    if(qrCanvas){
      const blob=await new Promise(res=>qrCanvas.toBlob(res,'image/png'));
      if(blob)return {blob,fileName:'qrcode.png',title:'QR Code'};
    }
    const qrImg=document.querySelector('#qrcode-container img');
    if(qrImg?.src?.startsWith('data:')){
      return {blob:dataUrlToBlob(qrImg.src),fileName:'qrcode.png',title:'QR Code'};
    }
  }
  if(slug==='barcode-generator'){
    const bcCanvas=document.querySelector('#barcode-canvas');
    if(bcCanvas&&bcCanvas.width>0){
      const blob=await new Promise(res=>bcCanvas.toBlob(res,'image/png'));
      if(blob)return {blob,fileName:'barcode.png',title:'Barcode'};
    }
  }
  if(slug==='salary-calculator'){
    const rows=[...document.querySelectorAll('#salary-result-section tbody tr')];
    if(rows.length){
      const csv=['Period,Gross Income',...rows.map(r=>[...r.children].map(td=>`"${(td.textContent||'').replace(/"/g,'""')}"`).join(','))].join('\n');
      return {blob:new Blob([csv],{type:'text/csv;charset=utf-8'}),fileName:'salary-breakdown.csv',title:'Salary Breakdown'};
    }
  }
  const latest=latestFinalOutputs.get(slug);
  if(latest?.blob)return {blob:latest.blob,fileName:latest.fileName||`${slug}_output`,title:document.querySelector('h1')?.textContent?.trim()||slug};
  const vaultFinals=await ToolVerseVault.list('final');
  const match=vaultFinals.find(item=>item.sourceTool===slug&&item.blob);
  if(match)return {blob:match.blob,fileName:match.name,title:match.name};
  return null;
}

function injectToolShareButtons(workspace){
  if(!workspace)return;
  const selectors='button[id^="btnDownload_"], #img-download, #jp-convert, #download-btn, #qr-download-btn, #barcode-download-btn, #download-salary-btn';
  workspace.querySelectorAll(selectors).forEach(dlBtn=>{
    if(dlBtn.dataset.tvShareAttached==='true')return;
    dlBtn.dataset.tvShareAttached='true';
    const shareBtn=document.createElement('button');
    shareBtn.type='button';
    shareBtn.className=`btn btn-secondary${dlBtn.classList.contains('btn-sm')?' btn-sm':''} tv-share-btn`;
    shareBtn.dataset.tvToolShare='';
    shareBtn.textContent='Share / Save';
    const syncVisibility=()=>{
      shareBtn.style.display=dlBtn.style.display==='none'?'none':'';
    };
    syncVisibility();
    const obs=new MutationObserver(syncVisibility);
    obs.observe(dlBtn,{attributes:true,attributeFilter:['style','hidden']});
    shareBtn.addEventListener('click',async()=>{
      const output=await resolveCurrentToolOutputBlob();
      if(!output){
        window.showToast?.('Generate an output first before sharing.','info');
        return;
      }
      await shareOrDownloadFile(output);
    });
    dlBtn.insertAdjacentElement('afterend',shareBtn);
  });
}

function initVaultCaptureAndUi(){
  if(!window.__tvVaultHooksInstalled){
    window.__tvVaultHooksInstalled=true;
    const origCreateObjectURL=URL.createObjectURL.bind(URL);
    const origRevokeObjectURL=URL.revokeObjectURL.bind(URL);
    URL.createObjectURL=function(obj){
      const url=origCreateObjectURL(obj);
      if(obj instanceof Blob){
        if(trackedBlobUrls.size>30){
          const oldest=trackedBlobUrls.keys().next().value;
          trackedBlobUrls.delete(oldest);
        }
        trackedBlobUrls.set(url,obj);
      }
      return url;
    };
    URL.revokeObjectURL=function(url){
      setTimeout(()=>trackedBlobUrls.delete(url),4000);
      if(downloadedBlobUrls.has(url)){
        setTimeout(()=>{
          downloadedBlobUrls.delete(url);
          try{origRevokeObjectURL(url);}catch{}
        },60000);
        return;
      }
      return origRevokeObjectURL(url);
    };

    const captureDownloadAnchor=anchor=>{
      try{
        if(!anchor||!anchor.hasAttribute('download')||!anchor.href)return;
        if(anchor.href.startsWith('blob:'))downloadedBlobUrls.add(anchor.href);
        if(anchor.dataset.tvSkipVault==='true')return;
        const name=anchor.getAttribute('download')||'output';
        const tracked=trackedBlobUrls.get(anchor.href);
        if(tracked&&tracked.size>0){
          ToolVerseVault.saveFile(tracked,{folder:'final',name,sourceTool:currentToolSlug()||'ToolVerse'});
        }else if(anchor.href.startsWith('data:')){
          const blob=dataUrlToBlob(anchor.href);
          if(blob.size>0)ToolVerseVault.saveFile(blob,{folder:'final',name,sourceTool:currentToolSlug()||'ToolVerse'});
        }
      }catch{}
    };

    const origAnchorClick=HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click=function(){
      captureDownloadAnchor(this);
      const isDetachedDownload=this.hasAttribute('download')&&!this.isConnected&&document.body;
      if(isDetachedDownload){
        this.style.display='none';
        document.body.appendChild(this);
      }
      const result=origAnchorClick.apply(this,arguments);
      if(isDetachedDownload){
        const node=this;
        setTimeout(()=>{try{node.remove();}catch{}},250);
      }
      return result;
    };

    document.addEventListener('click',event=>{
      const anchor=event.target?.closest?.('a[download]');
      if(anchor)captureDownloadAnchor(anchor);
    },true);

    document.addEventListener('change',event=>{
      const input=event.target;
      if(!input?.matches?.('input[type="file"]')||input.dataset.tvInjecting==='true')return;
      if(!input.files?.length)return;
      const slug=currentToolSlug()||'ToolVerse';
      for(const file of input.files){
        if(file&&file.size>0){
          ToolVerseVault.saveFile(file,{folder:'uploaded',name:file.name,type:file.type,sourceTool:slug});
        }
      }
    });

    document.addEventListener('drop',event=>{
      const zone=event.target?.closest?.('.drop-zone, [data-pdf-tool], [data-image-tool]');
      if(!zone||!event.dataTransfer?.files?.length)return;
      const slug=currentToolSlug()||'ToolVerse';
      for(const file of event.dataTransfer.files){
        if(file&&file.size>0){
          ToolVerseVault.saveFile(file,{folder:'uploaded',name:file.name,type:file.type,sourceTool:slug});
        }
      }
    },true);

    document.addEventListener('load',event=>{
      const img=event.target;
      if(!(img instanceof HTMLImageElement)||!img.id?.startsWith('imgAfter_')||!img.src||!img.naturalWidth)return;
      const slug=currentToolSlug()||'image-tool';
      const cfg=IMAGE_CHAIN_TOOLS[slug]||{};
      const tracked=trackedBlobUrls.get(img.src);
      if(tracked&&tracked.size>0){
        ToolVerseVault.saveFile(tracked,{folder:'final',name:`${slug}_result.${cfg.outExt||'png'}`,type:tracked.type||cfg.outMime||'image/png',sourceTool:slug});
        return;
      }
      try{
        const dataUrl=exportImageElementToDataUrl(img,cfg);
        if(dataUrl){
          const blob=dataUrlToBlob(dataUrl);
          ToolVerseVault.saveFile(blob,{folder:'final',name:`${slug}_result.${cfg.outExt||'png'}`,type:blob.type,sourceTool:slug});
        }
      }catch{}
    },true);
  }

  document.querySelectorAll('[data-tv-files-trigger]').forEach(btn=>{
    if(btn.dataset.tvBound==='true')return;
    btn.dataset.tvBound='true';
    btn.addEventListener('click',()=>openVaultDrawer(activeVaultTab));
  });

  const workspace=document.querySelector('.tool-workspace, .tool-interface-body');
  if(workspace){
    workspace.querySelectorAll('.drop-zone').forEach(zone=>{
      if(!zone.querySelector('svg')&&!zone.querySelector('.tv-dropzone-glyph')){
        const glyph=document.createElement('span');
        glyph.className='tv-dropzone-glyph';
        glyph.setAttribute('aria-hidden','true');
        glyph.innerHTML='<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>';
        zone.prepend(glyph);
      }
      const next=zone.nextElementSibling;
      if(next?.classList?.contains('tv-pick-files-wrap')||zone.parentElement?.querySelector('.tv-pick-files-wrap'))return;
      const wrap=document.createElement('div');
      wrap.className='tv-pick-files-wrap';
      wrap.innerHTML='<button type="button" class="tv-pick-files-btn" data-tv-pick-files><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg><span>Pick from My Files</span></button>';
      wrap.querySelector('[data-tv-pick-files]').addEventListener('click',()=>openVaultDrawer('uploaded'));
      zone.insertAdjacentElement('afterend',wrap);
    });
    injectToolShareButtons(workspace);
  }

  syncVaultUi();
}

function syncBodyScrollLock(){
  const vaultOpen=Boolean(document.querySelector('[data-tv-vault-drawer]:not([hidden])'));
  const paletteOpen=Boolean(document.querySelector('[data-tv-command-dialog]'));
  const mobileNavOpen=Boolean(document.querySelector('#mobile-nav.active:not([hidden])'));
  document.body.style.overflow=(vaultOpen||paletteOpen||mobileNavOpen)?'hidden':'';
}
window.__tvSyncScrollLock=syncBodyScrollLock;

function ensureVaultDrawer(){
  let backdrop=document.querySelector('[data-tv-vault-drawer]');
  if(backdrop)return backdrop;
  backdrop=document.createElement('div');
  backdrop.className='tv-vault-backdrop';
  backdrop.dataset.tvVaultDrawer='';
  backdrop.hidden=true;
  backdrop.innerHTML=`<aside class="tv-vault-drawer" role="dialog" aria-modal="true" aria-labelledby="tv-vault-title"><div class="tv-vault-head"><div><h2 id="tv-vault-title">My Files</h2><p class="tv-vault-usage" data-tv-vault-usage>0 files · 0 B</p></div><div class="tv-vault-head-actions"><button type="button" class="btn btn-ghost btn-sm tv-vault-clear" data-tv-vault-clear-all disabled>Clear All</button><button type="button" class="tv-vault-close" data-tv-vault-close aria-label="Close My Files">×</button></div></div><div class="tv-vault-tabs" role="tablist" aria-label="File folders"><button type="button" class="tv-vault-tab" role="tab" data-tv-vault-tab="uploaded" aria-selected="true">Uploaded Files</button><button type="button" class="tv-vault-tab" role="tab" data-tv-vault-tab="final" aria-selected="false">Final Outputs</button></div><div class="tv-vault-list" data-tv-vault-list></div></aside>`;
  document.body.appendChild(backdrop);

  backdrop.addEventListener('click',event=>{
    if(event.target===backdrop||event.target.closest('[data-tv-vault-close]')){closeVaultDrawer();return;}
    if(event.target.closest('[data-tv-vault-clear-all]')){
      ToolVerseVault.clear().then(()=>window.showToast?.('Cleared all saved files','info'));
      return;
    }
    const tabBtn=event.target.closest('[data-tv-vault-tab]');
    if(tabBtn){
      activeVaultTab=tabBtn.dataset.tvVaultTab==='final'?'final':'uploaded';
      renderVaultDrawer();
      return;
    }
    const useBtn=event.target.closest('[data-tv-vault-use]');
    if(useBtn){ToolVerseVault.useInCurrentTool(useBtn.dataset.tvVaultUse);return;}
    const shareBtn=event.target.closest('[data-tv-vault-share]');
    if(shareBtn){ToolVerseVault.shareItem(shareBtn.dataset.tvVaultShare);return;}
    const dlBtn=event.target.closest('[data-tv-vault-download]');
    if(dlBtn){downloadVaultItem(dlBtn.dataset.tvVaultDownload);return;}
    const delBtn=event.target.closest('[data-tv-vault-delete]');
    if(delBtn){ToolVerseVault.remove(delBtn.dataset.tvVaultDelete);}
  });

  backdrop.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();closeVaultDrawer();}
  });
  return backdrop;
}

async function downloadVaultItem(id){
  const record=await ToolVerseVault.get(id);
  if(!record||!record.blob)return;
  const name=record.name||'toolverse-file';
  if(typeof window.toolverseDownload==='function'){
    window.toolverseDownload(record.blob,name,{skipVault:true});
    return;
  }
  const url=URL.createObjectURL(record.blob);
  const a=document.createElement('a');
  a.href=url;
  a.download=name;
  a.rel='noopener';
  a.style.display='none';
  a.dataset.tvSkipVault='true';
  document.body.appendChild(a);
  a.click();
  setTimeout(()=>a.remove(),250);
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}

function openVaultDrawer(tab='uploaded'){
  activeVaultTab=tab==='final'?'final':'uploaded';
  const backdrop=ensureVaultDrawer();
  lastVaultFocus=document.activeElement;
  backdrop.hidden=false;
  syncBodyScrollLock();
  renderVaultDrawer();
  backdrop.querySelector('[data-tv-vault-close]')?.focus();
}

function closeVaultDrawer(){
  const backdrop=document.querySelector('[data-tv-vault-drawer]');
  if(!backdrop||backdrop.hidden){syncBodyScrollLock();return;}
  backdrop.hidden=true;
  syncBodyScrollLock();
  lastVaultFocus?.focus?.();
  lastVaultFocus=null;
}

async function renderVaultDrawer(){
  const backdrop=document.querySelector('[data-tv-vault-drawer]');
  if(!backdrop||backdrop.hidden)return;
  const usage=await ToolVerseVault.usage();
  const usageEl=backdrop.querySelector('[data-tv-vault-usage]');
  if(usageEl)usageEl.textContent=`${usage.count} file${usage.count===1?'':'s'} (max ${VAULT_MAX_FILES}) · ${formatVaultBytes(usage.bytes)} / 25 MB`;
  const clearBtn=backdrop.querySelector('[data-tv-vault-clear-all]');
  if(clearBtn)clearBtn.disabled=usage.count===0;

  backdrop.querySelectorAll('[data-tv-vault-tab]').forEach(btn=>{
    btn.setAttribute('aria-selected',String(btn.dataset.tvVaultTab===activeVaultTab));
  });

  const items=await ToolVerseVault.list(activeVaultTab);
  const listEl=backdrop.querySelector('[data-tv-vault-list]');
  if(!listEl)return;
  const hasUploadInput=Boolean(document.querySelector('.tool-workspace input[type="file"], .tool-interface-body input[type="file"]'));
  if(!items.length){
    listEl.innerHTML=`<div class="tv-vault-empty">No ${activeVaultTab==='final'?'final outputs':'uploaded files'} saved yet. Files processed in ToolVerse stay stored locally in your browser.</div>`;
    return;
  }
  listEl.innerHTML=items.map(item=>{
    const date=new Date(item.createdAt||Date.now()).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
    const rawExt=(String(item.name||'').split('.').pop()||'').toUpperCase();
    const extLabel=/^[A-Z0-9]{2,5}$/.test(rawExt)?rawExt:(/pdf/i.test(item.type)?'PDF':/^image\//i.test(item.type)?'IMG':'FILE');
    const extKind=/PDF/.test(extLabel)?'pdf':/^(PNG|JPG|JPEG|WEBP|GIF|SVG|ICO|IMG)$/.test(extLabel)?'image':/^(JSON|XML|JS|CSS|HTML|SQL)$/.test(extLabel)?'code':'file';
    const useButton=hasUploadInput
      ? `<button type="button" class="btn btn-primary btn-sm" data-tv-vault-use="${escapeHtml(item.id)}">Use in Current Tool</button>`
      : `<button type="button" class="btn btn-secondary btn-sm" disabled title="Open a file upload tool to use this file">Use in Current Tool</button>`;
    return `<article class="tv-vault-item" data-tv-vault-item="${escapeHtml(item.id)}"><div class="tv-vault-item__top"><span class="tv-file-badge tv-file-badge--${extKind}">${escapeHtml(extLabel)}</span><div class="tv-vault-item__meta"><strong>${escapeHtml(item.name)}</strong><span>${escapeHtml(formatVaultBytes(item.size))} · ${escapeHtml(item.sourceTool||'ToolVerse')} · ${escapeHtml(date)}</span></div></div><div class="tv-vault-item__actions">${useButton}<button type="button" class="btn btn-secondary btn-sm tv-share-btn" data-tv-vault-share="${escapeHtml(item.id)}">Share / Save</button><button type="button" class="btn btn-secondary btn-sm" data-tv-vault-download="${escapeHtml(item.id)}">Download</button><button type="button" class="btn btn-ghost btn-sm" data-tv-vault-delete="${escapeHtml(item.id)}">Delete</button></div></article>`;
  }).join('');
}

async function syncVaultUi(){
  const usage=await ToolVerseVault.usage();
  document.querySelectorAll('[data-tv-files-count]').forEach(badge=>{
    badge.textContent=String(usage.count);
    badge.hidden=usage.count===0;
  });
  await renderVaultDrawer();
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
      fileInput.dataset.tvInjecting='true';
      try{
        fileInput.files=dt.files;
        fileInput.dispatchEvent(new Event('change',{bubbles:true}));
      }finally{
        delete fileInput.dataset.tvInjecting;
      }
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
    if(event.key==='Escape'){closeCommandPalette();closeVaultDrawer();}
  });
}

let lastPaletteFocus=null;
function closeCommandPalette(){
  const dialog=document.querySelector('[data-tv-command-dialog]');
  if(!dialog){syncBodyScrollLock();return;}
  dialog.remove();
  syncBodyScrollLock();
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
  dialog.innerHTML=`<section class="tv-command" role="dialog" aria-modal="true" aria-label="Tool command search"><div class="tv-command-head"><strong>Command Palette</strong><button type="button" data-tv-command-close aria-label="Close command search">×</button></div><div class="tv-command-search-wrap"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg><input type="search" data-tv-command-input aria-label="Search tools by name, category, or keyword" placeholder="Type a tool name, category, or task…" autocomplete="off"><kbd>ESC</kbd></div><div class="tv-command-results" role="listbox" data-tv-command-results></div><footer><span><kbd>↑↓</kbd> Navigate</span><span><kbd>↵</kbd> Open tool</span><span><kbd>Esc</kbd> Close</span></footer></section>`;
  document.body.appendChild(dialog);
  syncBodyScrollLock();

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
