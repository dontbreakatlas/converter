'use strict';
/* Convert — runs entirely in the browser. Files are read and written on this computer only. */
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const FRAMED=(()=>{try{return window.top!==window.self}catch(_){return true}})();
let HAS_FS='showDirectoryPicker' in window&&window.isSecureContext&&!FRAMED;

// ---------------- formats ----------------
const NORM={jpeg:'jpg',jpe:'jpg',jfif:'jpg',heif:'heic',htm:'html',tif:'tiff',aif:'aiff',oga:'ogg',markdown:'md',m4v:'mp4',mts:'ts'};
const ext=n=>{const m=/\.([^.\/]+)$/.exec(n);return m?m[1].toLowerCase():''};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const nx=n=>{const e=ext(n);return own(NORM,e)?NORM[e]:e};
const KINDS={
  photo:{label:'Photos & images',icon:'📷',word:['photo','photos'],from:['jpg','heic','png','webp','gif','bmp','avif','svg','ico','tiff'],to:['jpg','png','webp','bmp','tiff','gif','pdf']},
  video:{label:'Videos',icon:'🎬',word:['video','videos'],from:['mp4','mov','mkv','webm','avi','flv','wmv','3gp','mpg','mpeg','ts','ogv'],to:['mp4','mov','mkv','webm','avi','gif','mp3','wav']},
  audio:{label:'Music & audio',icon:'🎵',word:['audio file','audio files'],from:['mp3','wav','flac','ogg','m4a','aac','opus','wma','aiff'],to:['mp3','wav','flac','ogg','m4a','opus','aiff']},
  doc:{label:'Documents',icon:'📄',word:['document','documents'],from:['txt','md','html','csv','tsv','json','docx'],to:['txt','md','html','csv','tsv','json','pdf']}
};
const NOT_SUPPORTED={cr2:'RAW camera photos',cr3:'RAW camera photos',nef:'RAW camera photos',arw:'RAW camera photos',dng:'RAW camera photos',orf:'RAW camera photos',rw2:'RAW camera photos',raf:'RAW camera photos',pdf:'PDF files',doc:'old Word files (.doc)',pages:'Pages files',psd:'Photoshop files'};
const LOSSLESS_AUDIO=['wav','flac','aiff'];
const TABLE=['csv','tsv','json'];
const UP=e=>e.toUpperCase();

const SIZES={photo:[['keep','Keep the size'],['2560','Large (2560 px)'],['1600','Medium (1600 px)'],['1024','Small (1024 px, for email)']],
  video:[['keep','Keep the size'],['1080','1080p (Full HD)'],['720','720p (HD)'],['480','480p (small)']]};
function plan(kind,from,to,o){o=o||{q:'best',sz:'keep'};
  const r={ok:true,risks:[],good:[],minor:[],q:false,sz:false};
  if(from===to)return{ok:false,msg:'The files are already in that format.'};
  if(kind==='photo'){
    const exif=['jpg','heic','png','webp'].includes(from)&&['jpg','png','webp'].includes(to);
    r.sz=true;
    if(o.sz==='keep')r.good.push('Same size in pixels — nothing is made smaller.');
    else r.good.push('Made smaller: at most '+o.sz+' pixels on the longest side. Smaller pictures stay as they are.');
    if(from==='heic')r.minor.push('Live Photo movement and depth info are not kept.');
    if(['jpg','webp'].includes(to)){r.q=true;r.risks.push(UP(to)+' files are compressed, so a tiny bit of fine detail is lost. Converting back later will not bring it back.')}
    if(to==='gif')r.risks.push('GIF can only show 256 colors, so photos lose color detail.');
    if(to==='pdf')r.good.push('Each image becomes its own PDF page, at full size.');
    if(exif)r.good.push('Photo details (camera, date taken, location) are kept.');
    else if(['jpg','heic','png','webp','tiff'].includes(from))r.risks.push(['jpg','png','webp'].includes(to)?'Photo details (camera, date taken, location) in '+UP(from)+' files can\'t be kept.':'Photo details (camera, date taken, location) can\'t be kept in '+UP(to)+'.');
    if(from==='gif')r.risks.push('Moving (animated) GIFs keep only their first picture.');
    if(from==='tiff')r.risks.push('TIFF files with several pages keep only the first page.');
    if(from==='svg')r.risks.push('SVG drawings become normal pictures and can\'t be enlarged sharply anymore.');
    if(['jpg','pdf'].includes(to)&&['png','webp','gif','svg','ico','avif','tiff'].includes(from))r.risks.push('See-through (transparent) areas become white.');
    r.minor.push('Colors are saved in the standard sRGB color space.');
  }else if(kind==='video'){
    if(to==='gif')r.risks.push('GIF has no sound, few colors and is made smaller (max 720 pixels wide). Big quality loss.');
    else if(to==='mp3'||to==='wav')r.risks.push('Only the sound is kept — the picture is left out.');
    else{r.q=true;r.sz=true;
      if(o.q==='best'&&o.sz==='keep'){r.good.push('If possible, the video is moved over untouched: no quality loss, and fast.');r.risks.push('If that isn\'t possible, it is re-made at high quality: a slight quality loss, and it can be slow.')}
      else r.risks.push('Videos are re-made '+(o.sz!=='keep'?'at '+o.sz+'p':'')+(o.sz!=='keep'&&o.q!=='best'?' and ':'')+(o.q!=='best'?'as smaller files':'')+': some quality loss, and it takes a while.')}
    if(to==='mp3')r.q=true;
    r.good.push('Details like recording date and title are kept.');
    r.risks.push('Videos bigger than 1 GB are too big for a browser and are skipped (left untouched).');
  }else if(kind==='audio'){
    const lo=LOSSLESS_AUDIO.includes(to),fl=LOSSLESS_AUDIO.includes(from);
    if(!lo){r.q=true;r.risks.push(fl?UP(to)+' files are compressed: some sound detail is removed for good.':'Changing between compressed formats loses a little quality each time.')}
    else{r.good.push('No further quality loss.');if(!fl)r.risks.push('The files get much bigger, and quality already lost in the '+UP(from)+' does not come back.')}
    if(['wav','aiff'].includes(to))r.risks.push(UP(to)+' can\'t hold album covers, and is saved in standard 16-bit.');
    else r.good.push('Song details (title, artist, album) are kept'+(['mp3','flac','m4a'].includes(to)?', including the album cover.':'.'));
    r.risks.push('Files bigger than 1 GB are skipped (left untouched).');
  }else{
    const t=TABLE.includes(to),fT=TABLE.includes(from);
    if(t&&!fT){if(from==='txt'||from==='md')return{ok:false,msg:'Plain text has no table that could become '+UP(to)+'.'};r.risks.push('Only the first table in each file is kept; everything else is left out. Files without a table are skipped.')}
    if(fT&&t){r.good.push('All data is kept.');if(from==='json')r.risks.push('Only JSON lists of records can become a table; other JSON files are skipped.');if(from==='json'&&to!=='json')r.minor.push('Numbers and true/false become plain text.')}
    if(fT&&!t){if(to==='html'||to==='md')r.good.push('Becomes a table.');else r.risks.push('The table becomes plain text and can\'t reliably be turned back into a table.')}
    if(from==='docx')r.risks.push('Word layout, fonts, colors, headers, footers and comments are lost. Text, headings, lists, links and tables are kept as well as possible.');
    if(from==='html'&&['txt','md','pdf'].includes(to))r.risks.push('Styling and pictures are lost.');
    if(from==='md'&&to==='txt')r.risks.push('Formatting (bold, headings, links) is removed.');
    if(to==='pdf')r.risks.push('The PDF contains only the text, with a simple layout and no pictures. Letters outside Western European alphabets may not show.');
    if(!r.risks.length&&!r.good.length)r.good.push('Nothing is lost.');
    r.minor.push('Document properties (author, edit history) are not kept.');
  }
  r.minor.push('The new files are dated today.');
  return r;
}

// ---------------- choosing files ----------------
// mode: 'folder' (real folder, full features) | 'files' (single files, real handles) | 'zip' (browser can't write folders)
let mode=null,root=null,outRoot=null,entries=[],kind=null,cnt=Object.create(null),rawFiles=null,rootLabel='';
const SKIP_FILE=n=>n.startsWith('.')||n.startsWith('~$')||/^(thumbs\.db|desktop\.ini)$/i.test(n);
const SKIP_DIR=n=>n.startsWith('.')||n==='_originals'||n==='$RECYCLE.BIN'||n==='System Volume Information'||n===cleanFolderName($('mkName').value);
function cleanFolderName(v){return(String(v||'').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'').replace(/^[.\s]+|[.\s]+$/g,'').slice(0,60))||'converted'}

function zipNote(){$('browserNote').classList.remove('hide');
  $('browserNote').innerHTML='<b>Your browser can\'t save into folders.</b> You can still convert: you\'ll get the new files as one download (a ZIP file), and your originals are not touched. To save straight into folders, open this page in <b>Chrome</b> or <b>Edge</b> on a computer.'}
if(!HAS_FS)zipNote();

async function chooseFolder(){
  if(HAS_FS){try{return useDir(await showDirectoryPicker({mode:'readwrite',id:'src'}))}
    catch(e){if(e&&e.name==='AbortError')return;HAS_FS=false;zipNote()}}
  $('inFolder').value='';$('inFolder').click();
}
async function chooseFiles(){
  if(HAS_FS&&window.showOpenFilePicker){try{return useFileHandles(await showOpenFilePicker({multiple:true,id:'srcf'}))}catch(e){if(e&&e.name==='AbortError')return}}
  $('inFiles').value='';$('inFiles').click();
}
$('drop').onclick=chooseFolder;
$('drop').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();chooseFolder()}};
$('pickFiles').onclick=chooseFiles;
$('inFolder').onchange=()=>{const fs=[...$('inFolder').files];if(!fs.length)return;
  const top=(fs[0].webkitRelativePath||'').split('/')[0]||'Folder';
  useFileList(fs.map(f=>({file:f,rel:(f.webkitRelativePath||f.name).split('/').slice(1).join('/')||f.name})),top)};
$('inFiles').onchange=()=>{const fs=[...$('inFiles').files];if(fs.length)useFileList(fs.map(f=>({file:f,rel:f.name})),fs.length+' file'+(fs.length===1?'':'s'))};

// drag and drop (anywhere on the page)
let dragDepth=0;
addEventListener('dragenter',e=>{if(running)return;e.preventDefault();dragDepth++;$('drop').classList.add('over')});
addEventListener('dragleave',()=>{if(--dragDepth<=0){dragDepth=0;$('drop').classList.remove('over')}});
addEventListener('dragover',e=>{e.preventDefault();if(e.dataTransfer)e.dataTransfer.dropEffect=running?'none':'copy'});
addEventListener('drop',async e=>{e.preventDefault();dragDepth=0;$('drop').classList.remove('over');if(running||!e.dataTransfer)return;
  const items=[...e.dataTransfer.items].filter(i=>i.kind==='file');if(!items.length)return;
  if(HAS_FS&&items[0].getAsFileSystemHandle){
    const hs=(await Promise.all(items.map(i=>i.getAsFileSystemHandle()))).filter(Boolean);
    const dirs=hs.filter(h=>h.kind==='directory');
    if(dirs.length===1&&hs.length===1)return useDir(dirs[0]);
    if(dirs.length)return alert('Please drop one folder at a time, or only files.');
    return useFileHandles(hs);
  }
  const ents=items.map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()).filter(Boolean);
  if(ents.length===1&&ents[0].isDirectory){const out=[];await readEntry(ents[0],'',out,true);return useFileList(out,ents[0].name)}
  const out=[];for(const en of ents)await readEntry(en,'',out,false);if(!ents.length)[...e.dataTransfer.files].forEach(f=>out.push({file:f,rel:f.name}));
  useFileList(out,out.length+' files');
});
async function readEntry(en,prefix,out,isRoot){
  if(en.isFile){try{out.push({file:await new Promise((ok,no)=>en.file(ok,no)),rel:prefix+en.name})}catch(_){}return}
  if(!en.isDirectory)return;const rd=en.createReader(),cp=isRoot?'':prefix+en.name+'/';
  for(;;){const batch=await new Promise(ok=>rd.readEntries(ok,()=>ok([])));if(!batch.length)break;for(const c of batch)await readEntry(c,cp,out,false)}
}

async function useDir(h){mode='folder';root=h;rawFiles=null;rootLabel=h.name;await rescan()}
async function useFileHandles(hs){mode='files';root=null;rawFiles=hs.map(h=>({handle:h,rel:h.name}));rootLabel=hs.length+' file'+(hs.length===1?'':'s');await rescan()}
async function useFileList(list,label){mode='zip';root=null;rawFiles=list;rootLabel=label;await rescan()}

async function scan(dir,prefix,recurse,out){
  try{for await(const [name,h] of dir.entries()){
    if(h.kind==='file'){if(!SKIP_FILE(name))out.push({name,path:prefix+name,dir,handle:h,e:nx(name),parts:prefix?prefix.split('/').filter(Boolean):[]})}
    else if(recurse&&!SKIP_DIR(name))await scan(h,prefix+name+'/',recurse,out)}}
  catch(e){out.unreadable=(out.unreadable||0)+1}
  return out;
}
async function rescan(){
  const rec=$('sub').checked;
  $('picked').classList.remove('hide');$('pickedName').textContent='📁 '+rootLabel;$('found').textContent='Looking at the files…';
  if(mode==='folder')entries=await scan(root,'',rec,[]);
  else entries=rawFiles.map(x=>{const rel=x.rel||x.handle.name,parts=rel.split('/'),name=parts.pop();return{name,path:rel,parts,e:nx(name),handle:x.handle,file:x.file}})
    .filter(x=>!SKIP_FILE(x.name)&&!x.parts.some(SKIP_DIR)&&(rec||!x.parts.length));
  $('sub').parentElement.classList.toggle('hide',mode==='files');
  cnt=Object.create(null);for(const x of entries)cnt[x.e]=(cnt[x.e]||0)+1;
  const per=Object.keys(KINDS).map(k=>[k,KINDS[k].from.reduce((a,e)=>a+(cnt[e]||0),0)]);
  const total=per.reduce((a,[,n])=>a+n,0),other=entries.length-total;
  const unsup=[...new Set(Object.keys(cnt).filter(e=>own(NOT_SUPPORTED,e)).map(e=>NOT_SUPPORTED[e]))];
  let txt=entries.length?`Found ${total} file${total===1?'':'s'} that can be converted`+(per.filter(([,n])=>n).length?': '+per.filter(([,n])=>n).map(([k,n])=>n+' '+KINDS[k].word[n===1?0:1]).join(', '):'')+'.':'This folder is empty.';
  if(other)txt+=` (${other} other file${other===1?'':'s'} will be left alone.)`;
  if(unsup.length)txt+=' Not possible here: '+unsup.join(', ')+'.';
  if(entries.unreadable)txt+=' Some folders could not be opened.';
  if(!rec&&mode!=='files'&&entries.length===0)txt+=' Tip: tick "Also look inside folders" below.';
  $('found').textContent=txt;
  const d=$('drop');d.classList.add('done');$('dropBig').textContent='Choose another folder';$('dropHelp').innerHTML='or drop one here';
  $('kinds').innerHTML='';
  for(const [k,n] of per){const b=document.createElement('button');b.type='button';b.className='tile';b.dataset.k=k;b.disabled=!n;b.setAttribute('aria-pressed','false');
    b.innerHTML=`<span class="ic" aria-hidden="true">${KINDS[k].icon}</span><b>${KINDS[k].label}</b><small>${n?n+' file'+(n===1?'':'s'):'none found'}</small>`;b.onclick=()=>setKind(k);$('kinds').appendChild(b)}
  on('s2',true);
  const keep=kind&&per.find(([k,n])=>k===kind&&n),first=per.find(([,n])=>n);
  setKind(keep?kind:first?first[0]:null);
}
$('sub').onchange=()=>{if(mode)rescan()};
const on=(id,v)=>$(id).classList.toggle('off',!v);
// remembered settings (never remembers "delete")
const PREF_KEY='convert:prefs';let prefs={};try{prefs=JSON.parse(localStorage.getItem(PREF_KEY))||{}}catch(_){}
function savePrefs(){try{Object.assign(prefs,{['to_'+kind]:$('to').value,['sz_'+kind]:$('sz').value,q:qOpt(),dup:$('dup').value,mk:$('mk').checked,mkName:$('mkName').value,old:opt('old')==='move'?'move':'keep',sub:$('sub').checked});localStorage.setItem(PREF_KEY,JSON.stringify(prefs))}catch(_){}}
(()=>{if(prefs.dup)$('dup').value=prefs.dup;$('mk').checked=!!prefs.mk;if(prefs.mkName)$('mkName').value=prefs.mkName;$('sub').checked=!!prefs.sub;
  const o=document.querySelector(`input[name=old][value=${prefs.old==='move'?'move':'keep'}]`);if(o)o.checked=true;
  const q=document.querySelector(`input[name=q][value=${['best','balanced','small'].includes(prefs.q)?prefs.q:'best'}]`);if(q)q.checked=true})();
const qOpt=()=>opt('q')||'best';
const presentFrom=()=>kind?KINDS[kind].from.filter(e=>cnt[e]):[];
function setKind(k){const changed=k!==kind;kind=k;document.querySelectorAll('#kinds .tile').forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.k===k)));
  ['s3','s4','s5'].forEach(s=>on(s,!!k));
  if(!k){$('from').innerHTML='';return update()}
  const prev=changed?'':$('from').value,fs=presentFrom(),all=fs.reduce((a,e)=>a+cnt[e],0);
  $('from').innerHTML=(fs.length>1?`<option value="*">All of them — ${all} files</option>`:'')+fs.map(e=>`<option value="${e}">${UP(e)} — ${cnt[e]} file${cnt[e]===1?'':'s'}</option>`).join('');
  if(prev&&(prev==='*'?fs.length>1:cnt[prev]&&KINDS[k].from.includes(prev)))$('from').value=prev;
  const szs=SIZES[k];$('sz').innerHTML=szs?szs.map(([v,l])=>`<option value="${v}">${l}</option>`).join(''):'';
  if(szs){const ps=prefs['sz_'+k];$('sz').value=szs.some(([v])=>v===ps)?ps:'keep'}
  fillTo(changed)}
function fillTo(fresh){const f=$('from').value,cur=fresh===true?prefs['to_'+kind]:$('to').value;
  $('to').innerHTML=KINDS[kind].to.filter(t=>t!==f).map(t=>`<option value="${t}">${UP(t)}</option>`).join('');
  if(cur&&cur!==f&&KINDS[kind].to.includes(cur))$('to').value=cur;update()}
$('from').onchange=fillTo;$('to').onchange=update;
document.querySelectorAll('input[name=q]').forEach(r=>r.onchange=update);$('sz').onchange=update;
async function pickOut(){try{outRoot=await showDirectoryPicker({mode:'readwrite',id:'out'});document.querySelector('input[name=dest][value=other]').checked=true}
  catch(e){if(!outRoot&&mode!=='files')document.querySelector('input[name=dest][value=same]').checked=true}update()}
$('pickOut').onclick=e=>{e.preventDefault();pickOut()};
document.querySelectorAll('input[name=dest]').forEach(r=>r.onchange=()=>{if(r.value==='other'&&r.checked&&!outRoot)return pickOut();update()});
document.querySelectorAll('input[name=old]').forEach(r=>r.onchange=update);
$('mk').onchange=update;$('mkName').oninput=update;$('dup').onchange=update;
const opt=n=>(document.querySelector(`input[name=${n}]:checked`)||{}).value;

let P=null;
function planFor(f,t){const o={q:qOpt(),sz:$('sz').value||'keep'};
  if(f!=='*')return plan(kind,f,t,o);
  const fs=presentFrom().filter(e=>e!==t);if(!fs.length)return{ok:false,msg:'These files are already '+UP(t)+'.'};
  const R={ok:true,risks:[],good:[],minor:[],q:false,sz:false,skip:[]};let msg='';
  for(const e of fs){const p=plan(kind,e,t,o);if(!p.ok){R.skip.push(e);msg=p.msg;continue}
    for(const k of ['good','risks','minor'])for(const x of p[k])if(!R[k].includes(x))R[k].push(x);R.q=R.q||p.q;R.sz=R.sz||p.sz}
  if(R.skip.length===fs.length)return{ok:false,msg};
  if(R.skip.length)R.risks.push(R.skip.map(UP).join(', ')+' files can\'t become '+UP(t)+', so they are left alone.');
  if(cnt[t])R.good.push(`${cnt[t]} file${cnt[t]===1?' is':'s are'} already ${UP(t)} and left alone.`);
  return R}
function jobList(){const f=$('from').value,t=$('to').value;if(!kind||!P||!P.ok)return[];
  return entries.filter(x=>f==='*'?KINDS[kind].from.includes(x.e)&&x.e!==t&&!P.skip.includes(x.e):x.e===f)}
function update(){
  const st=$('status'),f=$('from').value,t=$('to').value;
  // which options make sense in this mode
  const zip=mode==='zip',files=mode==='files';
  $('destSameWrap').classList.toggle('dis',files);$('destSameWrap').querySelector('input').disabled=files;
  if(files&&opt('dest')==='same')document.querySelector('input[name=dest][value=other]').checked=true;
  document.querySelectorAll('input[name=dest]').forEach(i=>i.closest('.choice').classList.toggle('hide',zip));
  $('dup').closest('.check').classList.toggle('hide',zip);
  $('s5').classList.toggle('hide',zip||files);
  $('outName').textContent=outRoot?'📁 '+outRoot.name:(files?'Needed when you choose single files':'You\'ll choose it next');
  if(!kind||!f){$('go').disabled=true;$('go').textContent='Convert';summary();return}
  P=planFor(f,t);
  $('qualityRow').classList.toggle('hide',!(P.ok&&P.q));$('sizeRow').classList.toggle('hide',!(P.ok&&P.sz));
  if(!P.ok){st.className='status bad';st.innerHTML='<div class="head">This change isn\'t possible</div>'+esc(P.msg);$('go').disabled=true;$('risk').classList.add('hide');summary();return}
  st.className='status '+(P.risks.length?'warn':'good');
  st.innerHTML=`<div class="head">${P.risks.length?'Good to know before you start:':'✓ Nothing important is lost.'}</div><ul>${P.good.map(g=>'<li>✓ '+esc(g)+'</li>').join('')}${P.risks.map(x=>'<li>⚠ '+esc(x)+'</li>').join('')}</ul><div class="fine">${esc(P.minor.join(' '))}</div>`;
  let ready=true;const rk=$('risk');
  if(!zip&&!files&&opt('old')==='delete'){rk.classList.remove('hide');
    rk.innerHTML=`<b>Deleting can't be undone.</b> Deleted files do not go to the Recycle Bin or Trash.${P.risks.length?' After converting, this is lost for good:<ul>'+P.risks.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'<br>'}<label class="check agree"><input type="checkbox" id="agree"${agreeState?' checked':''}> I understand — delete each original after its new file is saved and checked.</label>`;
    ready=agreeState}
  else rk.classList.add('hide');
  if(opt('dest')==='other'&&!outRoot&&!zip)ready=false;
  const n=jobList().length;$('go').disabled=!ready||running||!n;
  $('go').textContent=`Convert ${n} ${n===1?KINDS[kind].word[0]:KINDS[kind].word[1]}`;
  summary();
}
let agreeState=false;
$('setup').addEventListener('input',()=>{if(!running){$('result').classList.add('hide');$('pt').textContent='';$('barI').style.width='0'}});
$('setup').addEventListener('change',()=>{if(!running){$('result').classList.add('hide');$('pt').textContent='';$('barI').style.width='0'}});
document.addEventListener('change',e=>{if(e.target&&e.target.id==='agree'){agreeState=e.target.checked;update()}else if(e.target&&(e.target.name==='old'||e.target.id==='from'||e.target.id==='to'))agreeState=false},true);
function summary(){
  const dl=$('sumList'),rows=[];const f=$('from').value,t=$('to').value;
  if(!mode)rows.push(['Files','Choose your files first']);
  else{rows.push(['From',rootLabel]);
    if(kind&&f){const n=P&&P.ok?jobList().length:(f==='*'?0:cnt[f]||0);rows.push(['Files',`${n} × ${f==='*'?'mixed':UP(f)}`]);rows.push(['Change to',UP(t||'')]);
      const sz=$('sz').value,qq=qOpt();if(P&&P.ok&&(P.q||P.sz)&&(qq!=='best'||(P.sz&&sz!=='keep')))rows.push(['Settings',[P.q?{best:'Best quality',balanced:'Balanced',small:'Smaller files'}[qq]:'',P.sz&&sz!=='keep'?$('sz').selectedOptions[0].textContent:''].filter(Boolean).join(', ')]);
      const mk=$('mk').checked?' → '+cleanFolderName($('mkName').value):'';
      rows.push(['Saved in',mode==='zip'?'One download (ZIP)'+mk:(opt('dest')==='other'?(outRoot?outRoot.name:'(choose a folder)'):'Same folder')+mk]);
      if(mode==='folder')rows.push(['Originals',{keep:'Kept',move:'Moved to _originals',delete:'Deleted after checking'}[opt('old')]]);
      else rows.push(['Originals','Kept'])}}
  dl.innerHTML='';for(const [k,v] of rows){const a=document.createElement('dt'),b=document.createElement('dd');a.textContent=k;b.textContent=v;dl.append(a,b)}
}

// ---------------- photo metadata (EXIF) ----------------
const u8=b=>new Uint8Array(b);
function getExif(b,e){
  if(e==='jpg'){let i=2;while(i+4<b.length&&b[i]===0xFF){const mk=b[i+1],len=b[i+2]<<8|b[i+3];if(mk===0xE1&&b[i+4]===0x45&&b[i+5]===0x78&&b[i+6]===0x69&&b[i+7]===0x66)return b.slice(i+10,i+2+len);if(mk===0xDA)break;i+=2+len}}
  if(e==='png'){let i=8;while(i+8<b.length){const len=(b[i]<<24|b[i+1]<<16|b[i+2]<<8|b[i+3])>>>0,ty=String.fromCharCode(b[i+4],b[i+5],b[i+6],b[i+7]);if(ty==='eXIf')return b.slice(i+8,i+8+len);if(ty==='IDAT')break;i+=12+len}}
  if(e==='webp'){let i=12;while(i+8<b.length){const ty=String.fromCharCode(b[i],b[i+1],b[i+2],b[i+3]),len=(b[i+4]|b[i+5]<<8|b[i+6]<<16|b[i+7]<<24)>>>0;if(ty==='EXIF'){let d=b.slice(i+8,i+8+len);if(d[0]===0x45&&d[1]===0x78)d=d.slice(6);return d}i+=8+len+(len&1)}}
  return null}
function orientation(t,set){if(!t||t.length<8)return 1;const le=t[0]===0x49,r16=o=>le?t[o]|t[o+1]<<8:t[o]<<8|t[o+1],r32=o=>(le?t[o]|t[o+1]<<8|t[o+2]<<16|t[o+3]<<24:t[o]<<24|t[o+1]<<16|t[o+2]<<8|t[o+3])>>>0;
  const ifd=r32(4);if(ifd+2>t.length)return 1;const n=r16(ifd);for(let k=0;k<n;k++){const p=ifd+2+k*12;if(p+12>t.length)break;if(r16(p)===0x0112){const v=r16(p+8);if(set){if(le){t[p+8]=1;t[p+9]=0}else{t[p+8]=0;t[p+9]=1}}return v}}return 1}
let CRC;function crc32(b){if(!CRC){CRC=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^c>>>1:c>>>1;CRC[n]=c>>>0}}let c=0xFFFFFFFF;for(let i=0;i<b.length;i++)c=CRC[(c^b[i])&255]^c>>>8;return(c^0xFFFFFFFF)>>>0}
const cat=(...a)=>{const o=new Uint8Array(a.reduce((s,x)=>s+x.length,0));let p=0;for(const x of a){o.set(x,p);p+=x.length}return o};
const be32=v=>u8([v>>>24&255,v>>>16&255,v>>>8&255,v&255]),le32=v=>u8([v&255,v>>>8&255,v>>>16&255,v>>>24&255]),ascii=s=>u8([...s].map(c=>c.charCodeAt(0)));
function putExif(b,e,t,w,h){
  if(e==='jpg'){const pay=cat(ascii('Exif\0\0'),t);if(pay.length+2>65535)return b;return cat(b.slice(0,2),u8([0xFF,0xE1,(pay.length+2)>>8,(pay.length+2)&255]),pay,b.slice(2))}
  if(e==='png'){let i=8;while(i<b.length){const len=(b[i]<<24|b[i+1]<<16|b[i+2]<<8|b[i+3])>>>0,ty=String.fromCharCode(b[i+4],b[i+5],b[i+6],b[i+7]);if(ty==='IDAT'){const tb=cat(ascii('eXIf'),t);return cat(b.slice(0,i),be32(t.length),tb,be32(crc32(tb)),b.slice(i))}i+=12+len}return b}
  if(e==='webp'){const chunks=[];let i=12;while(i+8<=b.length){const ty=String.fromCharCode(b[i],b[i+1],b[i+2],b[i+3]),len=(b[i+4]|b[i+5]<<8|b[i+6]<<16|b[i+7]<<24)>>>0;chunks.push({ty,raw:b.slice(i,i+8+len+(len&1))});i+=8+len+(len&1)}
    let vx=chunks.find(c=>c.ty==='VP8X');
    if(vx){vx.raw[8]|=0x08}else{let alpha=0;const l=chunks.find(c=>c.ty==='VP8L');if(l){const d=l.raw;alpha=(d[9]|d[10]<<8|d[11]<<16|d[12]<<24)>>>28&1}
      const x=new Uint8Array(18);x.set(ascii('VP8X'));x[4]=10;x[8]=0x08|(alpha?0x10:0);const W=w-1,H=h-1;x[12]=W&255;x[13]=W>>8&255;x[14]=W>>16&255;x[15]=H&255;x[16]=H>>8&255;x[17]=H>>16&255;chunks.unshift({ty:'VP8X',raw:x})}
    const ex=cat(ascii('EXIF'),le32(t.length),t,t.length&1?u8([0]):u8([]));const body=cat(...chunks.map(c=>c.raw),ex);
    return cat(ascii('RIFF'),le32(body.length+4),ascii('WEBP'),body)}
  return b}

// ---------------- converters ----------------
// iPhone photos (HEIC): the photo info sits in an "Exif" item of the file's box structure
function heicExif(b){try{
  const dv=new DataView(b.buffer,b.byteOffset,b.byteLength),n=b.length,t4=o=>String.fromCharCode(b[o],b[o+1],b[o+2],b[o+3]);
  const kids=(o,end,f)=>{while(o+8<=end){let sz=dv.getUint32(o),h=8;if(sz===1){sz=Number(dv.getBigUint64(o+8));h=16}else if(sz===0)sz=end-o;if(sz<h||o+sz>end)break;if(f(t4(o+4),o+h,o+sz)===false)break;o+=sz}};
  const rd=(o,k)=>k===0?0:k===2?dv.getUint16(o):k===4?dv.getUint32(o):k===8?Number(dv.getBigUint64(o)):0;
  let meta=null;kids(0,n,(t,s,e)=>{if(t==='meta'){meta=[s+4,e];return false}});if(!meta)return null;
  let id=-1,loc=null;
  kids(meta[0],meta[1],(t,s,e)=>{
    if(t==='iinf'){const v=b[s];kids(s+4+(v?4:2),e,(t2,s2)=>{if(t2!=='infe')return;const v2=b[s2];if(v2<2)return;const iid=v2===2?dv.getUint16(s2+4):dv.getUint32(s2+4),p=s2+4+(v2===2?2:4)+2;if(t4(p)==='Exif')id=iid})}
    if(t==='iloc')loc=[s,e]});
  if(id<0||!loc)return null;
  let p=loc[0];const v=b[p];p+=4;const os=b[p]>>4,ls=b[p]&15,bs=b[p+1]>>4,is=v>0?b[p+1]&15:0;p+=2;
  const cntI=v<2?dv.getUint16(p):dv.getUint32(p);p+=v<2?2:4;
  for(let k=0;k<cntI;k++){const iid=v<2?dv.getUint16(p):dv.getUint32(p);p+=v<2?2:4;let cm=0;if(v>0){cm=dv.getUint16(p)&15;p+=2}p+=2;const base=rd(p,bs);p+=bs;const ec=dv.getUint16(p);p+=2;
    const ext=[];for(let j=0;j<ec;j++){p+=is;const off=rd(p,os);p+=os;const len=rd(p,ls);p+=ls;ext.push([base+off,len])}
    if(iid!==id)continue;if(cm!==0||!ext.length)return null;
    const [o,l]=ext[0];if(o+l>n)return null;const d=b.slice(o,o+l);let q=4+(d[0]<<24|d[1]<<16|d[2]<<8|d[3]);
    if(!(d[q]===0x49&&d[q+1]===0x49||d[q]===0x4D&&d[q+1]===0x4D)){q=-1;for(let j=4;j<Math.min(64,d.length-1);j++)if(d[j]===d[j+1]&&(d[j]===0x49||d[j]===0x4D)){q=j;break}}
    return q>=0?d.slice(q):null}
  return null}catch(_){return null}}
const HEIF_WORKER=`let lib;self.onmessage=async e=>{const m=e.data;try{
if(!lib){importScripts(m.js);let f=self.libheif;f=f&&f.default||f;lib=await f()}
const dec=new lib.HeifDecoder(),imgs=dec.decode(new Uint8Array(m.data));if(!imgs.length)throw new Error('x');
const im=imgs[0],w=im.get_width(),h=im.get_height(),id=new ImageData(w,h);
await new Promise((ok,no)=>im.display(id,r=>r?ok():no(new Error('x'))));
for(const i of imgs)i.free();if(dec.decoder)lib.heif_context_free(dec.decoder);
self.postMessage({id:m.id,w,h,buf:id.data.buffer},[id.data.buffer])}catch(err){self.postMessage({id:m.id,err:1})}}`;
let heifW=null,heifUrl=null,heifSeq=0;const heifCb={};
async function decodeHeic(file){
  if(!heifUrl)heifUrl=await verified(LIB.heif,'text/javascript');
  if(!heifW){heifW=new Worker(URL.createObjectURL(new Blob([HEIF_WORKER],{type:'text/javascript'})));
    heifW.onmessage=e=>{const cb=heifCb[e.data.id];delete heifCb[e.data.id];cb&&cb(e.data)};
    heifW.onerror=e=>{e.preventDefault&&e.preventDefault();heifW.terminate();heifW=null;for(const k in heifCb){const cb=heifCb[k];delete heifCb[k];cb({err:1})}}}
  const id=++heifSeq,buf=await file.arrayBuffer();
  const m=await new Promise(ok=>{heifCb[id]=ok;heifW.postMessage({id,js:heifUrl,data:buf},[buf])});
  if(m.err)throw new Error('This iPhone photo could not be opened (damaged, or an unusual kind of HEIC).');
  return createImageBitmap(new ImageData(new Uint8ClampedArray(m.buf),m.w,m.h))}
async function decodeImage(file,e){
  if(e==='heic')return decodeHeic(file);
  let src=file;
  if(e==='tiff'){const r=await ff(await file.arrayBuffer(),'tiff','png',[['-i','IN','-frames:v','1','OUT']]);src=new Blob([r.bytes],{type:'image/png'})}
  if(e!=='svg'){try{return await createImageBitmap(src)}catch(_){}}
  const url=URL.createObjectURL(e==='svg'?new Blob([src],{type:'image/svg+xml'}):src);
  try{const img=new Image();img.src=url;await img.decode();if(!img.naturalWidth){img.width=1024;img.height=1024}return img}
  catch(_){throw new Error('This picture could not be opened (damaged, or an unusual format).')}finally{setTimeout(()=>URL.revokeObjectURL(url),5000)}}
function toCanvas(img,white,max){const W=img.naturalWidth||img.width,H=img.naturalHeight||img.height,k=max&&Math.max(W,H)>max?max/Math.max(W,H):1,w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k));
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.imageSmoothingQuality='high';if(white){g.fillStyle='#fff';g.fillRect(0,0,w,h)}g.drawImage(img,0,0,w,h);if(img.close)img.close();if(!c.width)throw new Error('This picture is too large for the browser.');return c}
const blobOf=(c,type,q)=>new Promise((ok,no)=>c.toBlob(b=>!b?no(new Error('This picture is too large for the browser.')):b.type!==type?no(new Error('This browser can\'t make '+type.split('/')[1].toUpperCase()+' files. Please use Chrome or Edge.')):ok(b),type,q));
const QV={best:.92,balanced:.85,small:.72};
async function convPhoto(file,from,to,o){
  const q=QV[o.q]||.92,max=o.sz&&o.sz!=='keep'?+o.sz:0;
  const src=u8(await file.arrayBuffer());const exif=from==='heic'?heicExif(src):['jpg','png','webp'].includes(from)?getExif(src,from):null;const ori=from==='heic'?1:orientation(exif);
  if(to==='pdf'){const jsPDF=await loadPDF();let data,fmt,w,h;
    if(from==='jpg'&&ori===1&&!max){const im=await decodeImage(file,from);w=im.width;h=im.height;if(im.close)im.close();data=src;fmt='JPEG'}
    else{const im=await decodeImage(file,from);const photo=from==='jpg'||from==='heic';const c=toCanvas(im,photo,max);w=c.width;h=c.height;data=photo?c.toDataURL('image/jpeg',q):c;fmt=photo?'JPEG':'PNG'}
    const doc=new jsPDF({unit:'px',format:[w,h],orientation:w>h?'l':'p',hotfixes:['px_scaling'],compress:true});doc.addImage(data,fmt,0,0,w,h);return new Blob([doc.output('arraybuffer')],{type:'application/pdf'})}
  const img=await decodeImage(file,from);const c=toCanvas(img,to==='jpg',max);
  if(['jpg','png','webp'].includes(to)){
    let out=u8(await(await blobOf(c,{jpg:'image/jpeg',png:'image/png',webp:'image/webp'}[to],to==='png'?undefined:q)).arrayBuffer());
    if(exif&&exif.length>8){const t=exif.slice();orientation(t,true);out=putExif(out,to,t,c.width,c.height)}
    c.width=c.height=0;return new Blob([out],{type:'image/'+(to==='jpg'?'jpeg':to)})}
  const png=await(await blobOf(c,'image/png')).arrayBuffer();c.width=c.height=0;
  const att=to==='gif'?[['-i','IN','-vf','split[a][b];[a]palettegen[p];[b][p]paletteuse','OUT']]:to==='tiff'?[['-i','IN','-compression_algo','deflate','OUT'],['-i','IN','OUT']]:[['-i','IN','OUT']];
  return new Blob([(await ff(png,'png',to,att)).bytes])}
function videoAtt(to,o){o=o||{};const meta=['-map_metadata','0'],mov=(to==='mp4'||to==='mov')?['-movflags','+use_metadata_tags']:[],Q=o.q||'best',N=o.sz&&o.sz!=='keep'?+o.sz:0;
  const L=(a,b,c)=>Q==='small'?c:Q==='balanced'?b:a;
  if(to==='gif')return[['-i','IN','-vf',"fps=12,scale='min(720,iw)':-2:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse",'-loop','0','OUT']];
  if(to==='mp3')return[['-i','IN','-vn','-map_metadata','0','-c:a','libmp3lame','-q:a',L('0','2','5'),'OUT']];
  if(to==='wav')return[['-i','IN','-vn','-c:a','pcm_s16le','OUT']];
  const vm=['-map','0:v?','-map','0:a?'];
  const vf=N?['-vf',`scale=w='trunc(iw*min(1,${N}/min(iw,ih))/2)*2':h='trunc(ih*min(1,${N}/min(iw,ih))/2)*2'`]:[];
  const enc=[...vf,...(to==='webm'?['-c:v','libvpx','-crf',L('8','16','30'),'-b:v',L('6M','3M','1500k'),'-deadline','realtime','-cpu-used','4','-c:a','libopus','-b:a',L('160k','128k','96k')]
    :to==='avi'?['-c:v','mpeg4','-q:v',L('2','4','7'),'-c:a','libmp3lame','-q:a',L('2','4','6')]
    :['-c:v','libx264','-preset','veryfast','-crf',L('18','23','28'),'-pix_fmt','yuv420p','-c:a','aac','-b:a',L('192k','160k','128k')])];
  if(Q!=='best'||N)return[['-i','IN',...vm,...enc,...meta,...mov,'OUT']];
  return[['-i','IN','-map','0','-c','copy',...meta,...mov,'OUT'],['-i','IN',...vm,'-c','copy',...meta,...mov,'OUT'],['-i','IN',...vm,...enc,...meta,...mov,'OUT']]}
function audioAtt(to,o){const Q=(o&&o.q)||'best',L=(a,b,c)=>Q==='small'?c:Q==='balanced'?b:a;
  const enc={mp3:['-c:a','libmp3lame','-q:a',L('0','2','5'),'-id3v2_version','3'],ogg:['-c:a','libvorbis','-q:a',L('6','5','3')],opus:['-c:a','libopus','-b:a',L('160k','128k','96k')],m4a:['-c:a','aac','-b:a',L('256k','192k','128k')],wav:['-c:a','pcm_s16le'],flac:['-c:a','flac'],aiff:['-c:a','pcm_s16be']}[to];
  const plain=['-i','IN','-map','0:a',...enc,'-map_metadata','0','OUT'];
  return['mp3','flac','m4a'].includes(to)?[['-i','IN','-map','0:a','-map','0:v?','-c:v','copy','-disposition:v','attached_pic',...enc,'-map_metadata','0','OUT'],plain]:[plain]}

// documents
function parseDSV(s,d){s=s.replace(/^﻿/,'');const rows=[];let row=[],f='',q=false,i=0;
  for(;i<s.length;i++){const c=s[i];if(q){if(c==='"'){if(s[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
    else if(c==='"'&&f==='')q=true;else if(c===d){row.push(f);f=''}else if(c==='\n'||c==='\r'){if(c==='\r'&&s[i+1]==='\n')i++;row.push(f);rows.push(row);row=[];f=''}else f+=c}
  if(f!==''||row.length){row.push(f);rows.push(row)}return rows}
const toDSV=(rows,d)=>rows.map(r=>r.map(v=>{v=v==null?'':String(v);return /["\n\r]/.test(v)||v.includes(d)?'"'+v.replace(/"/g,'""')+'"':v}).join(d)).join('\r\n')+'\r\n';
function jsonToRows(s){const j=JSON.parse(s);if(!Array.isArray(j)||!j.length)throw new Error('This JSON is not a list of records, so it can\'t become a table.');
  if(j.every(Array.isArray))return j.map(r=>r.map(v=>typeof v==='object'&&v!==null?JSON.stringify(v):v));
  if(!j.every(o=>o&&typeof o==='object'))throw new Error('This JSON is not a list of records, so it can\'t become a table.');
  const keys=[];for(const o of j)for(const k of Object.keys(o))if(!keys.includes(k))keys.push(k);
  return[keys,...j.map(o=>keys.map(k=>o[k]==null?'':typeof o[k]==='object'?JSON.stringify(o[k]):o[k]))]}
const rowsToJSON=rows=>{const[h,...b]=rows;return JSON.stringify(b.map(r=>Object.fromEntries(h.map((k,i)=>[k||'column'+(i+1),r[i]??'']))),null,2)};
const rowsToHtml=rows=>'<table>'+rows.map((r,i)=>'<tr>'+r.map(v=>`<${i?'td':'th'}>${esc(v)}</${i?'td':'th'}>`).join('')+'</tr>').join('')+'</table>';
const rowsToMd=rows=>{const n=Math.max(...rows.map(r=>r.length));const line=r=>'| '+Array.from({length:n},(_,i)=>String(r[i]??'').replace(/\|/g,'\\|').replace(/\n/g,' ')).join(' | ')+' |';return[line(rows[0]),'|'+' --- |'.repeat(n),...rows.slice(1).map(line)].join('\n')+'\n'};
const rowsToTxt=rows=>{const n=Math.max(...rows.map(r=>r.length)),w=Array.from({length:n},(_,i)=>Math.min(40,Math.max(...rows.map(r=>String(r[i]??'').length))));return rows.map(r=>w.map((x,i)=>String(r[i]??'').replace(/\n/g,' ').padEnd(x)).join('  ').trimEnd()).join('\n')+'\n'};
const safeUrl=u=>!/^\s*(javascript|vbscript|data):/i.test(u.replace(/&amp;/g,'&').replace(/[\u0000-\u001f\s]/g,''));
function mdToHtml(md){const L=md.replace(/\r/g,'').split('\n'),o=[];let list=null,code=false,para=[];
  const inl=s=>esc(s).replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/__([^_]+)__/g,'<strong>$1</strong>').replace(/\*([^*]+)\*/g,'<em>$1</em>').replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g,(x,a,u)=>safeUrl(u)?`<img alt="${a}" src="${u}">`:a).replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,(x,t,u)=>safeUrl(u)?`<a href="${u}">${t}</a>`:t);
  const fp=()=>{if(para.length){o.push('<p>'+para.map(inl).join('<br>\n')+'</p>');para=[]}},fl=()=>{if(list){o.push(`</${list}>`);list=null}};
  for(const l of L){if(/^```/.test(l)){fp();fl();o.push(code?'</code></pre>':'<pre><code>');code=!code;continue}if(code){o.push(esc(l));continue}
    let m;if(!l.trim()){fp();fl();continue}
    if(m=/^(#{1,6})\s+(.*)/.exec(l)){fp();fl();o.push(`<h${m[1].length}>${inl(m[2])}</h${m[1].length}>`);continue}
    if(/^(\*\s*\*\s*\*|-\s*-\s*-|_{3,})\s*$/.test(l)){fp();fl();o.push('<hr>');continue}
    if(m=/^\s*([-*+]|\d+[.)])\s+(.*)/.exec(l)){fp();const t=/\d/.test(m[1])?'ol':'ul';if(list!==t){fl();o.push(`<${t}>`);list=t}o.push('<li>'+inl(m[2])+'</li>');continue}
    if(m=/^>\s?(.*)/.exec(l)){fp();fl();o.push('<blockquote>'+inl(m[1])+'</blockquote>');continue}
    if(/^\|.*\|\s*$/.test(l)){fp();fl();para=[];o.push('\u0000'+l);continue}
    fl();para.push(l)}
  fp();fl();if(code)o.push('</code></pre>');
  // pipe tables
  const out=[];for(let i=0;i<o.length;i++){if(o[i][0]==='\u0000'){const t=[];while(i<o.length&&o[i][0]==='\u0000'){t.push(o[i].slice(1));i++}i--;const rows=t.filter(r=>!/^\|[\s:|-]+\|\s*$/.test(r)).map(r=>r.trim().replace(/^\||\|$/g,'').split(/(?<!\\)\|/).map(c=>c.trim().replace(/\\\|/g,'|')));out.push(rowsToHtml(rows))}else out.push(o[i])}
  return out.join('\n')}
const BLOCK=/^(P|DIV|H[1-6]|LI|UL|OL|TR|TABLE|BLOCKQUOTE|PRE|SECTION|ARTICLE|HEADER|FOOTER|BR|HR)$/;
function htmlDoc(h){return new DOMParser().parseFromString(h,'text/html')}
function htmlToText(h){const d=htmlDoc(h);d.querySelectorAll('script,style,noscript').forEach(x=>x.remove());let o='';
  const walk=n=>{for(const c of n.childNodes){if(c.nodeType===3)o+=c.nodeValue.replace(/\s+/g,' ');else if(c.nodeType===1){const t=c.tagName;if(t==='BR'){o+='\n';continue}if(t==='LI')o+='\n- ';if(t==='TD'||t==='TH')o+='\t';if(BLOCK.test(t)&&t!=='LI')o+='\n';walk(c);if(BLOCK.test(t))o+='\n'}}};
  walk(d.body);return o.replace(/[ \t]+\n/g,'\n').replace(/\n[ \t]+/g,'\n').replace(/\n{3,}/g,'\n\n').trim()+'\n'}
function htmlToMd(h){const d=htmlDoc(h);d.querySelectorAll('script,style,noscript').forEach(x=>x.remove());
  const walk=(n,ctx={})=>{let o='';for(const c of n.childNodes){if(c.nodeType===3){o+=ctx.pre?c.nodeValue:c.nodeValue.replace(/\s+/g,' ');continue}if(c.nodeType!==1)continue;const t=c.tagName,inner=()=>walk(c,ctx);
    if(/^H[1-6]$/.test(t))o+='\n\n'+'#'.repeat(+t[1])+' '+inner().trim()+'\n\n';
    else if(t==='P'||t==='DIV'||t==='SECTION'||t==='ARTICLE')o+='\n\n'+inner().trim()+'\n\n';
    else if(t==='BR')o+='  \n';else if(t==='HR')o+='\n\n---\n\n';
    else if(t==='STRONG'||t==='B'){const s=inner().trim();o+=s?'**'+s+'**':''}else if(t==='EM'||t==='I'){const s=inner().trim();o+=s?'*'+s+'*':''}
    else if(t==='CODE'&&!ctx.pre)o+='`'+c.textContent+'`';else if(t==='PRE')o+='\n\n```\n'+c.textContent.replace(/\n$/,'')+'\n```\n\n';
    else if(t==='A'){const href=c.getAttribute('href')||'';o+=href&&safeUrl(href)?'['+inner().trim()+']('+href+')':inner()}
    else if(t==='IMG'){const s=c.getAttribute('src')||'';if(s&&!s.startsWith('data:'))o+='!['+(c.getAttribute('alt')||'')+']('+s+')'}
    else if(t==='UL'||t==='OL'){o+='\n\n';let k=1;for(const li of c.children)if(li.tagName==='LI')o+=(t==='OL'?(k++)+'. ':'- ')+walk(li,ctx).trim().replace(/\n+/g,'\n  ')+'\n';o+='\n'}
    else if(t==='BLOCKQUOTE')o+='\n\n> '+inner().trim().replace(/\n/g,'\n> ')+'\n\n';
    else if(t==='TABLE'){const rows=[...c.querySelectorAll('tr')].map(r=>[...r.children].map(x=>x.textContent.trim()));if(rows.length)o+='\n\n'+rowsToMd(rows)+'\n'}
    else o+=inner()}return o};
  return walk(d.body).replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim()+'\n'}
const tableFromHtml=h=>{const t=htmlDoc(h).querySelector('table');if(!t)throw new Error('No table found in this file.');return[...t.querySelectorAll('tr')].map(r=>[...r.children].map(x=>x.textContent.trim()))};
const wrapHtml=(title,body)=>`<!DOCTYPE html>\n<html><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 16px;line-height:1.6}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px}pre{background:#f4f4f4;padding:10px;overflow:auto}</style></head><body>\n${body}\n</body></html>\n`;
async function textToPdf(text){const jsPDF=await loadPDF();const doc=new jsPDF({unit:'pt',format:'a4'});doc.setFont('helvetica');doc.setFontSize(11);
  const W=doc.internal.pageSize.getWidth()-100,H=doc.internal.pageSize.getHeight();let y=56;
  for(const line of doc.splitTextToSize(text.replace(/\t/g,'    '),W)){if(y>H-56){doc.addPage();y=56}doc.text(line,50,y);y+=15}
  return new Blob([doc.output('arraybuffer')],{type:'application/pdf'})}
async function readText(file){const b=await file.arrayBuffer();try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch(_){return new TextDecoder('windows-1252').decode(b)}}
async function convDoc(file,from,to){
  const title=file.name.replace(/\.[^.]+$/,'');const T=s=>new Blob([s],{type:'text/plain;charset=utf-8'});
  if(TABLE.includes(from)){const s=await readText(file);
    if(from==='json'&&to==='txt')return T(JSON.stringify(JSON.parse(s),null,2)+'\n');
    const rows=from==='json'?jsonToRows(s):parseDSV(s,from==='csv'?',':'\t');if(!rows.length)throw new Error('The file is empty.');
    if(to==='csv')return T('﻿'+toDSV(rows,','));if(to==='tsv')return T(toDSV(rows,'\t'));if(to==='json')return T(rowsToJSON(rows)+'\n');
    if(to==='html')return T(wrapHtml(title,rowsToHtml(rows)));if(to==='md')return T(rowsToMd(rows));if(to==='txt')return T(rowsToTxt(rows));if(to==='pdf')return textToPdf(rowsToTxt(rows))}
  let html,text,md;
  if(from==='docx'){const m=await loadDocx();html=(await m.convertToHtml({arrayBuffer:await file.arrayBuffer()})).value}
  else if(from==='html')html=await readText(file);
  else if(from==='md'){md=await readText(file);html=mdToHtml(md)}
  else{text=await readText(file);html=text.split(/\n{2,}/).map(p=>'<p>'+esc(p).replace(/\n/g,'<br>')+'</p>').join('\n')}
  if(TABLE.includes(to)){const rows=tableFromHtml(html);return convDoc(new File([toDSV(rows,',')],title+'.csv'),'csv',to)}
  if(to==='html')return T(from==='html'?html:wrapHtml(title,html));
  if(to==='md')return T(md||(text!=null?text:htmlToMd(html)));
  text=text!=null?text:htmlToText(html);
  if(to==='txt')return T(text);if(to==='pdf')return textToPdf(text);
  throw new Error('Not supported.')}


// ---------------- helper libraries: downloaded only when needed, checked against a fingerprint ----------------
const CDN='https://cdn.jsdelivr.net/npm/';
const LIB={
  ffjs:{url:CDN+'@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.js',sri:'sha384-sKfkiFtvUk+vexk+0EUhEh366190/4WpgUAsUvaxEfyg7+E1Zt5Y5hrsU808g8Q9'},
  ffwasm:{url:CDN+'@ffmpeg/core@0.12.10/dist/umd/ffmpeg-core.wasm',sri:'sha384-U1VDhkPYrM3wTCT4/vjSpSsKqG/UjljYrYCI4hBSJ02svbCkxuCi6U6u/peg5vpW'},
  pdf:{url:CDN+'jspdf@2.5.2/dist/jspdf.umd.min.js',sri:'sha384-en/ztfPSRkGfME4KIm05joYXynqzUgbsG5nMrj/xEFAHXkeZfO3yMK8QQ+mP7p1/'},
  docx:{url:CDN+'mammoth@1.8.0/mammoth.browser.min.js',sri:'sha384-/cXAMbzovUIKbBERjPmR3SnPTh8siWr5lsvFYj1Uq4XP0yaJUZJmsh0YXyGv5P0y'},
  heif:{url:CDN+'libheif-js@1.19.8/libheif-wasm/libheif-bundle.js',sri:'sha384-HXIRij9wEcFbMeYe8lcO83/544aNPhd8574RnlD/cQVbNPdq5iBkjgGPpxtsycNv'}
};
const NET_ERR='A part of the converter could not be downloaded. Check your internet connection and try again.';
const libs={};
function script(l){return libs[l.url]||(libs[l.url]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=l.url;s.integrity=l.sri;s.crossOrigin='anonymous';s.onload=ok;s.onerror=()=>{delete libs[l.url];s.remove();no(new Error(NET_ERR))};document.head.appendChild(s)}))}
const loadPDF=()=>script(LIB.pdf).then(()=>window.jspdf.jsPDF);
const loadDocx=()=>script(LIB.docx).then(()=>window.mammoth);
async function verified(l,type){let r;try{r=await fetch(l.url,{integrity:l.sri,credentials:'omit'})}catch(e){throw new Error(NET_ERR)}if(!r.ok)throw new Error(NET_ERR);return URL.createObjectURL(new Blob([await r.arrayBuffer()],{type}))}

let ffw=null,ffReady=null,ffSeq=0,ffBusy=false,ffUrls=null;const ffCb={};
const FF_WORKER=`let core,L=[];self.onmessage=async e=>{const m=e.data;try{
if(m.t==='load'){importScripts(m.js);core=await self.createFFmpegCore({mainScriptUrlOrBlob:m.js+'#'+btoa(JSON.stringify({wasmURL:m.wasm}))});
 core.setLogger(l=>{L.push(l.message);if(L.length>400)L.splice(0,200)});core.setProgress(p=>self.postMessage({t:'prog',p:p.progress}));self.postMessage({t:'ok',id:m.id});return}
const inN='in.'+m.ie,outN='out.'+m.oe;core.FS.writeFile(inN,new Uint8Array(m.data));m.data=null;let ok=-1,start=0;
if(m.compat){L=[];core.exec('-hide_banner','-i',inN);core.reset();const lg=L.join(' '),v=[...lg.matchAll(/Video: ([a-z0-9_]+)/g)].map(x=>x[1]),a=[...lg.matchAll(/Audio: ([a-z0-9_]+)/g)].map(x=>x[1]);
 if(v.some(c=>!m.compat.v.includes(c))||a.some(c=>!m.compat.a.includes(c)))start=m.copyN}
for(let i=start;i<m.att.length;i++){try{core.FS.unlink(outN)}catch(_){}L=[];const a=m.att[i].map(x=>x==='IN'?inN:x==='OUT'?outN:x);core.exec(...a);const ret=core.ret;core.reset();
 if(ret===0){try{if(core.FS.stat(outN).size>0){ok=i;break}}catch(_){}}}
let out=null;if(ok>=0)out=core.FS.readFile(outN);try{core.FS.unlink(inN)}catch(_){}try{core.FS.unlink(outN)}catch(_){}
self.postMessage({t:'done',id:m.id,ok,out,log:ok<0?L.slice(-12).join('\\n'):''},out?[out.buffer]:[])}catch(err){self.postMessage({t:'done',id:m.id,ok:-1,err:String(err&&err.message||err)})}}`;
function ffKill(msg){if(ffw){ffw.terminate();ffw=null}ffReady=null;ffBusy=false;for(const k in ffCb){const cb=ffCb[k];delete ffCb[k];cb({ok:-1,err:msg})}}
function ffLoad(){if(ffReady)return ffReady;
  ffReady=(async()=>{
    if(!ffUrls)ffUrls=await Promise.all([verified(LIB.ffjs,'text/javascript'),verified(LIB.ffwasm,'application/wasm')]);
    ffw=new Worker(URL.createObjectURL(new Blob([FF_WORKER],{type:'text/javascript'})));
    ffw.onmessage=e=>{const m=e.data;if(m.t==='prog'){onProg&&onProg(m.p)}else{const cb=ffCb[m.id];delete ffCb[m.id];cb&&cb(m)}};
    ffw.onerror=e=>{e.preventDefault&&e.preventDefault();ffKill('The video/audio converter stopped (the file may be too big or damaged).')};
    const id=++ffSeq;await new Promise((ok,no)=>{ffCb[id]=m=>m.t==='ok'?ok():no(new Error(m.err||'The video/audio converter could not start.'));ffw.postMessage({t:'load',id,js:ffUrls[0],wasm:ffUrls[1]})});
  })();
  ffReady.catch(()=>{ffReady=null;if(ffw){ffw.terminate();ffw=null}});return ffReady}
const ffStart=ffLoad;
async function ff(data,ie,oe,att,compat,copyN,prog){await ffStart();
  onProg=prog||null;const id=++ffSeq;ffBusy=true;
  const m=await new Promise(ok=>{ffCb[id]=ok;ffw.postMessage({t:'run',id,data,ie,oe,att,compat,copyN},[data])});ffBusy=false;
  if(m.ok<0){if(m.err)throw new Error(m.err);const why=/Invalid data|could not find codec|Unknown|not supported|does not contain/i.exec(m.log||'');throw new Error(why?'This file could not be read (damaged, or an unusual format).':'This file could not be converted.')}
  return{bytes:m.out,attempt:m.ok}}

// ---------------- converting one file ----------------
let onProg=null;
async function convertFile(file,from,to,o){
  if(kind==='photo')return{blob:await convPhoto(file,from,to,o),note:''};
  if(kind==='doc')return{blob:await convDoc(file,from,to),note:''};
  if(file.size>1e9)throw new Error('Too big for a browser (over 1 GB). Skipped.');
  if(kind==='video'){const C={mp4:{v:['h264','hevc','mpeg4','av1'],a:['aac','mp3','alac','ac3','eac3']},avi:{v:['mpeg4','h264','mjpeg','msmpeg4v3'],a:['mp3','ac3','pcm_s16le']},webm:{v:['vp8','vp9','av1'],a:['opus','vorbis']}};C.mov=C.mp4;
    const att=videoAtt(to,o),plainCopy=att.length>1;
    const r=await ff(await file.arrayBuffer(),from,to,att,plainCopy&&!['gif','mp3','wav'].includes(to)?C[to]||null:null,2,o.prog);
    return{blob:new Blob([r.bytes]),note:!plainCopy?'':r.attempt<2?'moved over untouched, no quality loss':'re-made at high quality'}}
  const r=await ff(await file.arrayBuffer(),from,to,audioAtt(to,o),null,0,o.prog);return{blob:new Blob([r.bytes]),note:''}}
// a final check that the new file really is a working file, before an original is ever deleted
async function checkOutput(blob,to,srcFile){
  if(!blob||!blob.size)throw new Error('The new file came out empty.');
  const head=new Uint8Array(await blob.slice(0,16).arrayBuffer()),s=String.fromCharCode(...head);
  if(to==='pdf'&&!s.startsWith('%PDF'))throw new Error('The new PDF failed the check.');
  if(['jpg','png','webp','bmp','gif'].includes(to)){let bm;try{bm=await createImageBitmap(blob)}catch(_){throw new Error('The new picture failed the check (it could not be opened).')}const ok=bm.width>0&&bm.height>0;bm.close&&bm.close();if(!ok)throw new Error('The new picture failed the check.')}
  if(['mp4','mov','mkv','webm','avi','mp3','wav','flac','ogg','m4a','opus','aiff'].includes(to)&&blob.size<64)throw new Error('The new file is too small to be right.');
}

// ---------------- writing safely ----------------
async function exists(dir,n){try{await dir.getFileHandle(n);return true}catch(e){return false}}
async function freeName(dir,base,e){let n=`${base}.${e}`,k=1;while(await exists(dir,n))n=`${base} (${k++}).${e}`;return n}
async function subdir(dir,parts){for(const p of parts)dir=await dir.getDirectoryHandle(p,{create:true});return dir}
async function writeChecked(dir,name,blob){const fh=await dir.getFileHandle(name,{create:true});
  try{const w=await fh.createWritable();try{await w.write(blob);await w.close()}catch(e){try{await w.abort()}catch(_){}throw e}
    const f=await fh.getFile();if(f.size!==blob.size)throw new Error('The saved file did not match (size check failed).')}
  catch(e){try{await dir.removeEntry(name)}catch(_){}throw e}}
const isFull=e=>/quota|space|full|QuotaExceeded|NoModificationAllowed/i.test((e&&(e.name+' '+e.message))||'');
function download(blob,name){if(window.claude&&window.claude.use){window.claude.use('downloads').then(d=>d?d.save({filename:name,data:blob}):dl0(blob,name)).catch(e=>log('er','✖ The download was not saved'+(e&&e.code==='declined'?' (declined).':'.')));return}dl0(blob,name)}
function dl0(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),120000)}
async function makeZip(items){const parts=[],cd=[];let off=0;const enc=new TextEncoder();
  const d=new Date(),T=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),D=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();
  for(const it of items){const data=new Uint8Array(await it.blob.arrayBuffer()),nm=enc.encode(it.name),c=crc32(data),h=new DataView(new ArrayBuffer(30));
    h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(10,T,true);h.setUint16(12,D,true);h.setUint32(14,c,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,nm.length,true);
    const ch=new DataView(new ArrayBuffer(46));ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(12,T,true);ch.setUint16(14,D,true);ch.setUint32(16,c,true);ch.setUint32(20,data.length,true);ch.setUint32(24,data.length,true);ch.setUint16(28,nm.length,true);ch.setUint32(42,off,true);
    parts.push(new Uint8Array(h.buffer),nm,data);cd.push(new Uint8Array(ch.buffer),nm);off+=30+nm.length+data.length}
  const cdSize=cd.reduce((a,x)=>a+x.length,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,items.length,true);e.setUint16(10,items.length,true);e.setUint32(12,cdSize,true);e.setUint32(16,off,true);
  return new Blob([...parts,...cd,new Uint8Array(e.buffer)],{type:'application/zip'})}

// ---------------- running ----------------
let stopReq=false,running=false,wake=null,paused=false,pauseP=null,pauseR=null,pauseT=0,pausedMs=0,lastFailed=[];
const LOG_MAX=600;
function log(cls,t){const d=document.createElement('div');d.className=cls;d.textContent=t;const L=$('log');L.prepend(d);while(L.childElementCount>LOG_MAX)L.lastElementChild.remove()}
function resume(){if(!paused)return;paused=false;pausedMs+=Date.now()-pauseT;$('pause').textContent='Pause';if(pauseR){pauseR();pauseR=pauseP=null}}
$('pause').onclick=()=>{if(paused)return resume();paused=true;pauseT=Date.now();pauseP=new Promise(r=>pauseR=r);$('pause').textContent='Continue';$('pt').textContent='Pausing… (the file being worked on is finished first)'};
$('stop').onclick=()=>{stopReq=true;resume();$('pt').textContent='Stopping…';if(ffBusy)ffKill('Stopped.')};
addEventListener('beforeunload',e=>{if(running){e.preventDefault();e.returnValue=''}});
document.addEventListener('visibilitychange',async()=>{if(running&&document.visibilityState==='visible'&&!wake)try{wake=await navigator.wakeLock.request('screen')}catch(_){}});
const word=(n,k)=>n+' '+KINDS[k].word[n===1?0:1];
const MB=b=>b>=1073741824?(b/1073741824).toFixed(2)+' GB':b>=1048576?(b/1048576).toFixed(1)+' MB':Math.max(1,Math.round(b/1024))+' KB';
const left=s=>s<45?'less than a minute left':s<90?'about a minute left':s<3600?`about ${Math.round(s/60)} minutes left`:`about ${Math.floor(s/3600)} h ${Math.round(s%3600/60)} min left`;

$('go').onclick=()=>run(null);
async function run(only){
  if(running||!P||!P.ok)return;
  const to=$('to').value,o={q:qOpt(),sz:$('sz').value||'keep'};
  const old=mode==='folder'?opt('old'):'keep',dest=mode==='zip'?'same':opt('dest'),dup=$('dup').value;
  const mk=$('mk').checked,mkName=cleanFolderName($('mkName').value);
  const list=only||jobList();if(!list.length)return;
  savePrefs();
  if(mode!=='zip'){try{
      for(const h of [root,dest==='other'?outRoot:null].filter(Boolean))if(await h.requestPermission({mode:'readwrite'})!=='granted')throw 0;
      if(mode==='files')for(const x of list)if(await x.handle.requestPermission({mode:'read'})!=='granted')throw 0;
    }catch(e){$('prog').classList.remove('hide');log('er','✖ The browser was not allowed to change the folder, so nothing was done.');$('det').open=true;return}}
  running=true;stopReq=false;paused=false;pausedMs=0;$('setup').disabled=true;$('go').disabled=true;$('go').textContent='Converting…';
  $('prog').classList.remove('hide');$('ctl').classList.remove('hide');$('pause').textContent='Pause';$('result').classList.add('hide');$('log').innerHTML='';
  try{wake=await navigator.wakeLock.request('screen')}catch(_){}
  let done=0,skipped=0,freed=0,added=0,before=0,zipPart=0,zipSize=0,zipList=[],finished=0,halt=false,t0=Date.now(),cur='';
  const failed=[],inflight=new Map(),title=document.title;
  const setBar=v=>{const p=Math.round(v*100);$('barI').style.width=p+'%';$('bar').setAttribute('aria-valuenow',p);document.title=p+'% · Convert'};
  const tick=()=>{const f=finished+[...inflight.values()].reduce((a,b)=>a+b,0),p=f/list.length;setBar(p);if(paused&&!stopReq&&!inflight.size)$('pt').textContent='Paused. Press Continue when you\'re ready.';if(paused||stopReq)return;
    const el=(Date.now()-t0-pausedMs)/1000;$('pt').textContent=`${Math.min(finished+1,list.length)} of ${list.length}`+(p>.03&&el>4&&p<1?' · '+left(el/p*(1-p)):'')+(cur?' · '+cur:'')};
  const timer=setInterval(tick,1000);
  // new names are handed out one at a time, so files converted at the same time never get the same name
  let lock=Promise.resolve();const taken=new Set();
  const nameFor=(dir,key,base,e)=>{const p=lock.then(async()=>{let n=`${base}.${e}`,k=1;while(taken.has(key+n)||await exists(dir,n))n=`${base} (${k++}).${e}`;taken.add(key+n);return n});lock=p.catch(()=>{});return p};
  const flushZip=async(final)=>{if(!zipList.length)return;const items=zipList;zipList=[];zipSize=0;zipPart++;
    const z=await makeZip(items),nm=`converted-${to}${zipPart>1||!final?'-part'+zipPart:''}.zip`;download(z,nm);log('ok',`⬇ Downloaded ${nm} (${items.length} file${items.length===1?'':'s'})`)};
  let outBase=null;
  const one=async(x,i)=>{
    const from=x.e,base=x.name.replace(/\.[^.]+$/,'');cur=x.path;inflight.set(i,0);tick();
    try{
      let dir=null,name=null,key='';
      if(mode!=='zip'){const inPlace=dest==='same'&&!mk;dir=inPlace?x.dir:await subdir(outBase,x.parts);key=(inPlace?'s:':'o:')+x.parts.join('/')+'/';
        if(dup==='skip'&&(taken.has(key+base+'.'+to)||await exists(dir,base+'.'+to))){skipped++;log('wa',`↷ ${x.path}: ${base}.${to} is already there — skipped.`);return}}
      const file=x.file||await x.handle.getFile();
      const {blob,note}=await convertFile(file,from,to,{...o,prog:p=>{inflight.set(i,Math.max(0,Math.min(1,p||0)))}});
      if(old==='delete')await checkOutput(blob,to,file);else if(!blob.size)throw new Error('The new file came out empty.');
      if(mode==='zip'){const pre=mk?[mkName,...x.parts]:x.parts;let zn=[...pre,base+'.'+to].join('/'),k=1;while(zipList.some(z=>z.name===zn))zn=[...pre,`${base} (${k++}).${to}`].join('/');
        zipList.push({name:zn,blob});zipSize+=blob.size;added+=blob.size;before+=file.size;done++;log('ok',`✓ ${x.path} → ${zn}${note?' ('+note+')':''}`);if(zipSize>1.5e9)await flushZip(false);return}
      name=await nameFor(dir,key,base,to);
      await writeChecked(dir,name,blob);added+=blob.size;before+=file.size;
      let extra='';
      try{
        if(old==='delete'){await x.dir.removeEntry(x.name);freed+=file.size;extra=' · original deleted'}
        else if(old==='move'){const od=await x.dir.getDirectoryHandle('_originals',{create:true}),on=await nameFor(od,'m:'+x.parts.join('/')+'/',base,x.name.slice(base.length+1));
          let moved=false;if(x.handle.move){try{await x.handle.move(od,on);moved=true}catch(_){}}
          if(!moved){await writeChecked(od,on,file);await x.dir.removeEntry(x.name)}extra=' · original moved to _originals'}
      }catch(e){extra=` · ⚠ the original could not be ${old==='delete'?'deleted':'moved'} (is it open in another program?) — it is still there`}
      done++;
      const shown=(dest==='other'?outRoot.name+'/':'')+(mk?mkName+'/':'')+x.parts.concat(name).join('/');
      log('ok',`✓ ${x.path} → ${shown}${note?' ('+note+')':''}${extra}`);
    }catch(e){
      if(stopReq&&/Stopped/.test(e.message||'')){log('wa',`■ ${x.path}: stopped — original untouched.`);return}
      const why=(e&&e.message)||String(e);
      if(isFull(e)){halt=true;failed.push({x,why:'The disk is full.'});log('er',`✖ The disk is full (at ${x.path}). Stopped. Nothing was lost: the unfinished file was removed and the original is untouched.`+(old!=='delete'&&mode==='folder'?' Tip: choose "Delete them to free up space" to convert using almost no extra space.':''));return}
      failed.push({x,why});log('er',`✖ ${x.path}: ${why} — original untouched.`)}
    finally{inflight.delete(i);finished++;tick()}};
  try{
    if(mode!=='zip'){outBase=dest==='other'?outRoot:root;if(mk)outBase=await outBase.getDirectoryHandle(mkName,{create:true})}
    const froms=[...new Set(list.map(x=>x.e))];
    const needFF=kind==='video'||kind==='audio'||(kind==='photo'&&(froms.includes('tiff')||['bmp','tiff','gif'].includes(to)));
    if(needFF){$('pt').textContent='Getting the video/audio converter ready (about 30 MB, only the first time)…';await ffStart()}
    t0=Date.now();
    // photos and documents are converted a few at a time; video and audio one by one
    const lanes=needFF?1:Math.max(1,Math.min(4,(navigator.hardwareConcurrency||4)-1));
    let next=0;
    await Promise.all(Array.from({length:lanes},async()=>{for(;;){if(paused)await pauseP;if(stopReq||halt)return;const i=next++;if(i>=list.length)return;await one(list[i],i)}}));
    if(stopReq)log('wa','■ Stopped. Files not reached yet were left untouched.');
    if(mode==='zip')await flushZip(true);
  }catch(e){log('er','✖ '+((e&&e.message)||e));failed.push({x:null,why:(e&&e.message)||String(e)})}
  finally{
    clearInterval(timer);setBar(1);document.title=title;onProg=null;running=false;if(wake){try{await wake.release()}catch(_){}wake=null}
    $('ctl').classList.add('hide');$('setup').disabled=false;agreeState=false;
    const secs=Math.round((Date.now()-t0-pausedMs)/1000);
    $('pt').textContent=`Finished in ${secs<90?secs+' seconds':Math.round(secs/60)+' minutes'}.`;
    lastFailed=failed.map(f=>f.x).filter(Boolean);
    const r=$('result');r.classList.remove('hide');r.className='result'+(failed.length?' warn':'');
    let h=`<div class="rh">${stopReq?'Stopped. ':''}${done?`${stopReq?'':'Done! '}${esc(word(done,kind))} converted.`:'Nothing was converted.'}</div>`;
    if(done&&before){const d=before-added;h+=`<div class="rs">${MB(before)} → ${MB(added)}`+(Math.abs(d)/before>.01&&Math.abs(d)>=10240?` <b>${d>0?MB(d)+' smaller ('+Math.round(d/before*100)+'%)':MB(-d)+' bigger'}</b>`:'')+`</div>`}
    if(freed)h+=`<div class="rs">Space freed: ${MB(freed)}</div>`;
    if(skipped)h+=`<div class="rs">${skipped} skipped (already there).</div>`;
    if(failed.length){h+=`<div class="rf"><b>${failed.length} could not be converted</b> — those originals were not touched:<ul>`+failed.slice(0,6).map(f=>`<li>${f.x?esc(f.x.path)+': ':''}${esc(f.why)}</li>`).join('')+(failed.length>6?`<li>and ${failed.length-6} more (see the details)</li>`:'')+'</ul>'+(lastFailed.length?`<button type="button" class="btn2" id="retry">Try ${lastFailed.length===1?'it':'these '+lastFailed.length} again</button>`:'')+'</div>'}
    r.innerHTML=h;if($('retry'))$('retry').onclick=()=>run(lastFailed);
    if(mode==='folder')await rescan();else update();
  }
}
