const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=()=>new Date().toLocaleDateString("en-CA");
const id=()=>globalThis.crypto?.randomUUID?.()||Date.now()+"-"+Math.random().toString(36).slice(2);
const flat=s=>String(s||"").replace(/\s+/g," ").trim();
const empty=()=>({schema:"hebi.console.v1",name:"",pdf:null,pages:[],current:1,pins:[],notes:[],chat:[]});
let data=empty(), page="Console", pdfDoc=null, pdfLib=null, busy=false, petMessage="Nox is ready.", search="", drawToken=0, timer;
let localEngine=null, modelLoading=false, modelStatus="Optional local model is off.";
const nav=[["Console","grid"],["Blueprint","book"],["Planner","pin"],["Nox AI","spark"],["Archive","box"]];
const paths={
 grid:'<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
 book:'<path d="M12 6c-3-3-6-3-9-2v14c4-1 6 0 9 3 3-3 5-4 9-3V4c-3-1-6-1-9 2zm0 0v15"/>',
 pin:'<path d="M6 3h12v18l-6-4-6 4z"/>',
 spark:'<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
 box:'<path d="m3 7 9-4 9 4v12l-9 3-9-3zM3 7l9 4 9-4m-9 4v11"/>'
};
const icon=n=>'<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">'+paths[n]+'</svg>';
function cat(){
 return '<svg class="mascot" viewBox="0 0 240 240" role="img" aria-label="Nox, animated violet companion">'+
 '<defs><linearGradient id="fur" x1="0" y1="0" x2=".9" y2="1"><stop stop-color="#d1b4ff"/><stop offset=".45" stop-color="#9b7af3"/><stop offset="1" stop-color="#53439e"/></linearGradient>'+
 '<linearGradient id="face" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#393156"/><stop offset="1" stop-color="#16152c"/></linearGradient>'+
 '<radialGradient id="halo"><stop stop-color="#a281ff" stop-opacity=".55"/><stop offset="1" stop-color="#8c68ff" stop-opacity="0"/></radialGradient></defs>'+
 '<circle cx="120" cy="120" r="115" fill="url(#halo)"/><circle cx="120" cy="120" r="99" fill="none" stroke="#bca4ff" stroke-opacity=".28" stroke-dasharray="2 6"/>'+
 '<g class="orbit"><circle cx="120" cy="21" r="4" fill="#9bffdf"/><circle cx="34" cy="169" r="3" fill="#caaeff"/></g>'+
 '<g class="float"><path d="M157 167q53 6 49-35-3-15-14-11-8 3-3 14 5 14-27 13" fill="url(#fur)" stroke="#6251aa" stroke-width="3"/>'+
 '<path d="M57 92 47 43q29 2 45 28 28-7 55 1 16-26 43-30l-8 52q21 23 12 54-8 36-45 42H89q-38-5-48-37-11-34 16-61z" fill="url(#fur)" stroke="#5d4aa9" stroke-width="3"/>'+
 '<path d="m55 53 10 32 20-12q-12-14-30-20zm127 0-10 31-19-11q11-14 29-20z" fill="#efb7e7"/>'+
 '<path d="M64 102q55-28 111 0 17 14 10 37-9 29-64 30-55-1-65-27-8-22 8-40z" fill="url(#face)" stroke="#b096ff" stroke-width="2"/>'+
 '<g class="blink"><ellipse cx="88" cy="127" rx="11" ry="15" fill="#8dffdc"/><ellipse cx="151" cy="127" rx="11" ry="15" fill="#8dffdc"/><ellipse cx="90" cy="128" rx="4" ry="10" fill="#302253"/><ellipse cx="149" cy="128" rx="4" ry="10" fill="#302253"/></g>'+
 '<path d="m114 143 6 4 6-4m-6 4q-5 7-11 2m11-2q5 7 11 2" fill="none" stroke="#d5beff" stroke-width="2.3" stroke-linecap="round"/>'+
 '<path d="M84 173q35 20 71 0l-8 18q-26 13-55-1z" fill="#30234d" stroke="#8e70e3" stroke-width="2"/><path d="m120 174 8 9-8 10-8-10z" fill="#9bffdf"/>'+
 '<path d="M66 175q-12 19 13 20h18m45 0h20q20-2 12-19" fill="url(#fur)" stroke="#6251aa" stroke-width="3"/>'+
 '<path d="m120 75 5 9-5 10-5-10z" fill="#a1ffdf"/></g></svg>'
}
function toast(t){$("toast").textContent=t;$("toast").style.display="block";clearTimeout(timer);timer=setTimeout(()=>$("toast").style.display="none",3500)}
function save(){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open("hebi-console",1);
  r.onupgradeneeded=()=>r.result.createObjectStore("workspace");
  r.onerror=()=>reject(r.error);
  r.onsuccess=()=>{const db=r.result,tx=db.transaction("workspace","readwrite");tx.objectStore("workspace").put(data,"current");tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>{db.close();reject(tx.error)}};
 })
}
function load(){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open("hebi-console",1);
  r.onupgradeneeded=()=>r.result.createObjectStore("workspace");
  r.onerror=()=>reject(r.error);
  r.onsuccess=()=>{const db=r.result,tx=db.transaction("workspace","readonly"),q=tx.objectStore("workspace").get("current");q.onsuccess=()=>{resolve(q.result);db.close()};q.onerror=()=>reject(q.error)};
 })
}
async function persist(){try{await save()}catch{toast("Storage unavailable. Export your workspace to keep a copy.")}}
async function pdfModule(){
 if(pdfLib)return pdfLib;
 if(window.HEBI_INLINE_PDF){
  const blobUrl=(encoded,type)=>{const b=atob(encoded),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return URL.createObjectURL(new Blob([a],{type}))};
  const main=blobUrl(window.HEBI_INLINE_PDF.main,"text/javascript"),worker=blobUrl(window.HEBI_INLINE_PDF.worker,"text/javascript");
  pdfLib=await import(main);pdfLib.GlobalWorkerOptions.workerSrc=worker;return pdfLib;
 }
 const base=window.HEBI_LOCAL_PDF?"./vendor/":"https://cdn.jsdelivr.net/npm/pdfjs-dist@5.6.205/build/";
 pdfLib=await import(base+"pdf.min.mjs");pdfLib.GlobalWorkerOptions.workerSrc=base+"pdf.worker.min.mjs";return pdfLib;
}
async function openPdf(buffer){
 const lib=await pdfModule();return await lib.getDocument({data:new Uint8Array(buffer.slice(0)),useSystemFonts:true}).promise;
}
async function importPdf(file,restore=null){
 if(!file)return;
 busy=true;render();
 try{
  const bytes=await file.arrayBuffer();
  if(new TextDecoder().decode(bytes.slice(0,5))!=="%PDF-")throw Error("Choose a valid PDF.");
  const doc=await openPdf(bytes),pages=[];
  for(let n=1;n<=doc.numPages;n++){
   const p=await doc.getPage(n),content=await p.getTextContent();
   pages.push(content.items.filter(i=>typeof i.str==="string").map(i=>i.str+(i.hasEOL?"\n":" ")).join("").trim());
  }
  if(!pages.some(p=>p.trim()))throw Error("This PDF has no readable text. A text-based PDF is needed for Nox.");
  if(data.pdf&&!confirm("Replace the current workspace? Export it first if you need a backup.")){await doc.destroy();return}
  data={...empty(),name:file.name||"life plan.pdf",pdf:bytes,pages};
  if(restore){
   data.current=Math.max(1,Math.min(pages.length,Number(restore.current)||1));
   data.pins=(Array.isArray(restore.pins)?restore.pins:[]).filter(p=>Number.isInteger(p.page)&&p.page>=1&&p.page<=pages.length).map(p=>({id:id(),page:p.page,done:!!p.done,quote:flat(p.quote)&&flat(pages[p.page-1]).includes(flat(p.quote))?flat(p.quote):"",due:String(p.due||"")}));
   data.notes=(Array.isArray(restore.notes)?restore.notes:[]).map(n=>({id:id(),text:String(n.text||""),date:String(n.date||"")}));
   data.chat=(Array.isArray(restore.chat)?restore.chat:[]).filter(c=>c.role==="user"||c.role==="assistant").map(c=>c.role==="user"?{role:"user",text:String(c.text||"")}:{role:"assistant",mode:String(c.mode||"Source search"),query:String(c.query||""),pages:(Array.isArray(c.pages)?c.pages:[]).filter(n=>Number.isInteger(n)&&n>=1&&n<=pages.length)});
  }
  if(pdfDoc)await pdfDoc.destroy();pdfDoc=doc;await persist();page="Blueprint";toast("Original PDF loaded");
 }catch(e){toast("Could not load PDF: "+e.message)}
 finally{busy=false;render();$("pdfInput").value="";$("bundleInput").value=""}
}
function navRender(){
 $("navigation").innerHTML=nav.map(([n,i])=>'<button class="nav '+(page===n?"active":"")+'" data-nav="'+esc(n)+'">'+icon(i)+esc(n)+'</button>').join("");
 $("location").textContent=page;
}
function intro(n,desc){return '<div class="intro"><h1>'+esc(n)+'</h1><p>'+esc(desc)+'</p></div>'}
const has=()=>!!data.pdf&&data.pages.length>0;
function importButtons(){return '<div class="actions"><button class="primary" data-import-pdf '+(busy?"disabled":"")+'>'+(busy?"Loading…":"Import Life Plan PDF")+'</button><button class="outline" data-import-bundle>Import workspace</button></div>'}
function noSource(){return '<div class="card"><div class="tag">Source required</div><h3>Load the original Life Plan</h3><p>Choose the original PDF on this device. Its pages stay unchanged and are stored in this browser.</p>'+importButtons()+'</div>'}
function consoleView(){
 const done=data.pins.filter(p=>p.done).length;
 return '<section class="hero"><div><span class="pill"><span class="live-dot"></span> PRIVATE WORKSPACE</span><h1>Life Console</h1><p>One original blueprint. Your personal workspace for reading, planning and asking Nox.</p>'+
 '<div class="actions">'+(has()?'<button class="primary" data-nav="Blueprint">Open blueprint</button><button class="outline" data-nav="Nox AI">Ask Nox</button>':'<button class="primary" data-import-pdf>Import Life Plan PDF</button><button class="outline" data-import-bundle>Import workspace</button>')+'</div></div>'+
 '<button class="pet-button" data-pet aria-label="Interact with Nox">'+cat()+'</button></section>'+
 '<div class="section"><h2>Workspace</h2><span class="chip"><span class="live-dot"></span> Local</span></div>'+
 '<div class="grid"><div class="card"><div class="tag">Blueprint</div><div class="metric">'+(has()?data.pages.length:"—")+'</div><p>Original PDF pages</p></div>'+
 '<div class="card"><div class="tag">Planner</div><div class="metric">'+done+'/'+data.pins.length+'</div><p>Pinned items reviewed</p><div class="bar"><span style="width:'+(data.pins.length?100*done/data.pins.length:0)+'%"></span></div></div>'+
 '<div class="card"><div class="tag">Archive</div><div class="metric">'+data.notes.length+'</div><p>Personal notes</p></div></div>'+
 '<div class="section"><h2>Source status</h2></div>'+
 (has()?'<div class="card"><div class="tag">Original document</div><h3>'+esc(data.name)+'</h3><p>'+data.pages.length+' pages · Stored locally on this device</p><div class="actions"><button class="outline" data-nav="Blueprint">Read original</button><button class="subtle" data-export>Export workspace</button></div></div>':noSource())+
 '<div class="section"><h2>Nox</h2></div><div class="card"><p>'+esc(petMessage)+'</p><div class="actions"><button class="outline" data-pet>Interact</button><button class="subtle" data-nav="Nox AI">Open companion</button></div></div>';
}
function blueprint(){
 if(!has())return intro("Blueprint","Read and search the original Life Plan.")+noSource();
 const matches=search?data.pages.map((t,i)=>({t,n:i+1})).filter(x=>x.t.toLowerCase().includes(search.toLowerCase())):null;
 const list=matches||data.pages.map((t,i)=>({t,n:i+1}));
 return intro("Blueprint","Original PDF pages, rendered without rewriting.")+
 '<div class="reader"><div class="card"><label>Search source<input id="search" placeholder="Search exact text" value="'+esc(search)+'"></label><div class="spacer"></div>'+
 '<div class="pages">'+(list.map(x=>'<button class="pagebtn '+(x.n===data.current?"active":"")+'" data-page="'+x.n+'"><b>Page '+x.n+'</b><small>'+esc(x.t.replace(/\s+/g," ").slice(0,58))+'</small></button>').join("")||'<p>No matching pages.</p>')+'</div></div>'+
 '<div><div class="reader-tools"><div class="actions" style="margin:0"><button class="outline" data-prev '+(data.current===1?"disabled":"")+'>←</button><span class="chip">Page '+data.current+' / '+data.pages.length+'</span><button class="outline" data-next '+(data.current===data.pages.length?"disabled":"")+'>→</button></div>'+
 '<button class="primary" data-pin>Pin page</button></div><div class="paper"><canvas id="pdfCanvas" aria-label="Original PDF page"></canvas></div>'+
 '<div class="spacer"></div><details class="card"><summary>Extracted page text</summary><p class="tiny">Select a passage below to pin its exact wording.</p><div class="source-text" id="sourceText">'+esc(data.pages[data.current-1])+'</div><div class="actions"><button class="outline" data-pin-selection>Pin selection</button></div></details></div></div>';
}
function planner(){
 return intro("Planner","Pin original pages for review and keep personal notes separate from the source.")+
 (!has()?noSource():'<div class="section"><h2>Pinned passages & pages</h2><button class="outline" data-nav="Blueprint">Browse source</button></div>'+
 '<div class="list">'+(data.pins.map(p=>'<div class="card"><div class="row"><input type="checkbox" class="check" data-done="'+esc(p.id)+'" '+(p.done?"checked":"")+' aria-label="Reviewed"><div class="grow"><b class="'+(p.done?"done":"")+'">Page '+p.page+'</b><p>'+esc(p.quote||flat(data.pages[p.page-1]).slice(0,150))+'</p></div><button class="outline" data-page="'+p.page+'">Read</button><button class="subtle" data-unpin="'+esc(p.id)+'">Remove</button></div><label style="margin-top:8px">Review date<input type="date" data-due="'+esc(p.id)+'" value="'+esc(p.due||"")+'"></label></div>').join("")||'<div class="card empty">Pin a page or passage from the Blueprint to review it here.</div>')+'</div>')+
 '<div class="section"><h2>Personal notes</h2></div>'+noteForm()+notesList();
}
function noteForm(){
 return '<form class="card" id="noteForm"><label>Your note<textarea name="note" required placeholder="Write your own observation…"></textarea></label><div class="actions"><button class="primary">Save note</button></div></form>';
}
function notesList(){return '<div class="list" style="margin-top:12px">'+data.notes.map(n=>'<div class="card"><div class="tag">'+esc(n.date)+'</div><p class="source-line">'+esc(n.text)+'</p><button class="subtle" data-note-delete="'+esc(n.id)+'">Remove</button></div>').join("")+'</div>'}
function buddy(){
 return intro("Nox AI","Ask about the blueprint. Nox points to passages in the original PDF.")+
 '<div class="two"><div class="card"><div class="reader-tools"><h2>Conversation</h2><span class="chip">'+"Local source search"+'</span></div>'+
 '<div class="chatlog">'+(data.chat.map(c=>c.role==="user"?'<div class="bubble user"><small>You</small>'+esc(c.text)+'</div>':
 '<div class="bubble"><small>Nox · '+esc(c.mode||"Source search")+'</small>'+c.pages.map(n=>'<div class="quote"><button class="subtle tiny" data-page="'+n+'">Page '+n+'</button><div class="source-line">'+esc(excerpt(data.pages[n-1],c.query))+'</div></div>').join("")+'</div>').join("")||'<p>Ask a question to find relevant original passages.</p>')+'</div>'+
 '<form id="askForm"><label>Question<textarea name="question" required placeholder="Find the part about graduate funding…"></textarea></label>'+
 '<div class="actions"><button class="primary" name="mode" value="local" '+(!has()||busy?"disabled":"")+'>Find in source</button>'+
 '</div></form><p class="tiny" style="margin-top:10px">Free on-device search. Nox returns original passages and page references. No account or API key is needed.</p></div>'+
 '<div><div class="card petcard"><div class="tag">Companion</div><button class="pet-button" data-pet aria-label="Interact with Nox">'+cat()+'</button><h2>Nox</h2><p>'+esc(petMessage)+'</p><div class="actions" style="justify-content:center"><button class="outline" data-pet>Interact</button></div></div>'+
 '<div class="spacer"></div><div class="card"><div class="tag">Optional · No API key</div><h3>Local AI</h3><p>Download a free model to rank matching source passages on this device. Requires WebGPU and several hundred MB of storage. Model downloads contact public CDN and model hosts.</p><p id="modelStatus" class="tiny">'+esc(modelStatus)+'</p><div class="actions"><button class="outline" data-model-load '+(modelLoading?"disabled":"")+'>'+(localEngine?"Unload model":"Enable local AI")+'</button></div></div></div></div>';
}
function archive(){
 return intro("Archive","Move your original PDF and workspace between devices.")+
 '<div class="grid"><div class="card"><div class="tag">Transfer</div><h3>Export workspace</h3><p>Download the original PDF with pins and personal notes in one file.</p><div class="actions"><button class="primary" data-export '+(!has()?"disabled":"")+'>Export .hebi</button></div></div>'+
 '<div class="card"><div class="tag">Restore</div><h3>Import workspace</h3><p>Open a previously exported file on this device.</p><div class="actions"><button class="outline" data-import-bundle>Import .hebi</button></div></div>'+
 '<div class="card"><div class="tag">AI handoff</div><h3>Export context</h3><p>Share source text and workspace notes with another AI.</p><div class="actions"><button class="outline" data-context '+(!has()?"disabled":"")+'>Download text</button></div></div></div>'+
 '<div class="section"><h2>Storage</h2></div><div class="notice">This browser stores the workspace locally. Devices do not sync automatically. Transfer a .hebi file through your preferred cloud storage and import it on each device.</div>'+
 '<div class="spacer"></div><div class="card"><h3>Install</h3><p>Use your browser’s Install app or Add to Home Screen option when available.</p><div class="actions"><button class="outline" data-import-pdf>Load another PDF</button></div></div>';
}
function render(){
 navRender();$("view").innerHTML=({"Console":consoleView,"Blueprint":blueprint,"Planner":planner,"Nox AI":buddy,"Archive":archive}[page])();
 if(page==="Blueprint"&&has()){drawPage();$("search").oninput=e=>{search=e.target.value;const pos=e.target.selectionStart;render();$("search").focus();$("search").setSelectionRange(pos,pos)}}
 if($("noteForm"))$("noteForm").onsubmit=async e=>{e.preventDefault();const text=new FormData(e.target).get("note").trim();if(!text)return;data.notes.unshift({id:id(),text,date:date()});await persist();render();toast("Note saved")};
 if($("askForm"))$("askForm").onsubmit=ask;
}
async function drawPage(){
 const token=++drawToken,canvas=$("pdfCanvas");if(!canvas)return;
 try{
  if(!pdfDoc)pdfDoc=await openPdf(data.pdf);
  const p=await pdfDoc.getPage(data.current);if(token!==drawToken||!canvas.isConnected)return;
  const base=p.getViewport({scale:1}),width=Math.min(1000,canvas.parentElement.clientWidth||700);
  const scale=width/base.width*Math.min(devicePixelRatio||1,2),vp=p.getViewport({scale});
  canvas.width=vp.width;canvas.height=vp.height;await p.render({canvasContext:canvas.getContext("2d"),viewport:vp}).promise;
 }catch(e){if(token===drawToken)toast("Page preview unavailable: "+e.message)}
}
function localMatches(q){
 const stop=new Set(["the","and","for","that","this","with","what","how","are","from","about","find","plan","life","your","you","should","can","does","please"]);
 const terms=(q.toLowerCase().match(/[a-z0-9]+/g)||[]).filter(t=>t.length>2&&!stop.has(t));
 return data.pages.map((t,i)=>({n:i+1,score:terms.reduce((s,w)=>s+(t.toLowerCase().includes(w)?1:0),0)}))
 .filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,3).map(x=>x.n);
}
function excerpt(text,query){
 const source=flat(text),words=(String(query||"").toLowerCase().match(/[a-z0-9]{4,}/g)||[]);
 let best=0,score=-1;
 for(let i=0;i<source.length;i+=120){
  const part=source.slice(i,i+850).toLowerCase(),s=words.reduce((n,w)=>n+(part.includes(w)?1:0),0);
  if(s>score){score=s;best=i}
 }
 if(best>0){const space=source.indexOf(" ",best);if(space>=0)best=space+1}
 return source.slice(best,best+850);
}
async function ask(e){
 e.preventDefault();if(busy)return;
 const q=new FormData(e.target).get("question").trim();if(!q)return;
 data.chat.push({role:"user",text:q});
 let pages=localMatches(q),used="Local source search";
 if(localEngine&&pages.length>1){
  busy=true;render();
  try{
   const candidates=pages.slice(),source=candidates.map(n=>({page:n,text:excerpt(data.pages[n-1],q).slice(0,550)}));
   const result=await localEngine.chat.completions.create({temperature:0,max_tokens:32,messages:[
    {role:"system",content:"Rank the supplied pages by relevance. Reply with page numbers only, separated by commas."},
    {role:"user",content:JSON.stringify({question:q,source})}
   ]});
   const order=(result.choices[0]?.message?.content||"").match(/\d+/g)?.map(Number)||[];
   const ranked=[...new Set(order.filter(n=>candidates.includes(n)))];
   if(ranked.length){pages=[...ranked,...candidates.filter(n=>!ranked.includes(n))];used="Local AI + source search"}
  }catch{toast("Local AI unavailable. Showing source search.")}
  busy=false;
 }
 data.chat.push({role:"assistant",mode:used,pages,query:q});
 if(!pages.length)toast("No matching passage found. Try a specific term.");
 await persist();render();
}
async function toggleModel(){
 if(modelLoading)return;
 if(localEngine){await localEngine.unload();localEngine=null;modelStatus="Optional local model is off.";render();return}
 if(!navigator.gpu){modelStatus="WebGPU is unavailable on this browser. Free source search still works.";render();return}
 modelLoading=true;modelStatus="Loading local model. This may download several hundred MB.";render();
 try{
  const webllm=await import("https://esm.run/@mlc-ai/web-llm@0.2.89");
  localEngine=await webllm.CreateMLCEngine("Qwen2.5-0.5B-Instruct-q4f32_1-MLC",{
   initProgressCallback:r=>{modelStatus=r.text||"Loading model…";if($("modelStatus"))$("modelStatus").textContent=modelStatus}
  });
  modelStatus="Local AI ready. Nox will rank matching passages on this device.";
 }catch{modelStatus="Model could not load on this device. Free source search still works."}
 modelLoading=false;render();
}
function download(name,blob){
 const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1500);
}
function base64(bytes){let s="";const a=new Uint8Array(bytes);for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s)}
function unbase64(s){const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a.buffer}
function exportBundle(){
 if(!has())return;
 const bundle={schema:"hebi.bundle.v1",name:data.name,pdf:base64(data.pdf),current:data.current,pins:data.pins,notes:data.notes,chat:data.chat};
 download("Life Plan workspace.hebi",new Blob([JSON.stringify(bundle)],{type:"application/json"}));
}
function exportContext(){
 const text="HEBI WORKSPACE HANDOFF\nUse the original Life Plan as the governing source. Preserve its wording and priorities. Do not invent or rewrite its instructions.\n\n"+
 "Source file: "+data.name+"\n\n"+data.pages.map((t,i)=>"=== Original PDF page "+(i+1)+" ===\n"+t).join("\n\n")+
 "\n\n=== Personal pins and notes ===\n"+JSON.stringify({pins:data.pins,notes:data.notes},null,2);
 download("Life Plan AI context.txt",new Blob([text],{type:"text/plain"}));
}
async function interact(){
 const lines=["Nox is ready.","Take the next step at your own pace.","Your blueprint is waiting.","A pause is fine too."];
 petMessage=lines[Math.floor(Math.random()*lines.length)];render();toast(petMessage);
}
document.addEventListener("click",async e=>{
 const b=e.target.closest("button");if(!b)return;const d=b.dataset;
 if(d.nav){page=d.nav;search="";render();window.scrollTo(0,0)}
 else if(d.page){data.current=Number(d.page);page="Blueprint";search="";await persist();render();window.scrollTo(0,0)}
 else if("prev" in d||"next" in d){data.current=Math.max(1,Math.min(data.pages.length,data.current+("next" in d?1:-1)));await persist();render()}
 else if("importPdf" in d)$("pdfInput").click();
 else if("importBundle" in d)$("bundleInput").click();
 else if("pin" in d){if(!data.pins.some(p=>p.page===data.current&&!p.quote))data.pins.push({id:id(),page:data.current,done:false,quote:"",due:""});await persist();toast("Page pinned")}
 else if("pinSelection" in d){
  const selected=flat(window.getSelection()?.toString()),source=flat(data.pages[data.current-1]),index=source.indexOf(selected);
  if(!selected||index<0||!$("sourceText")?.contains(window.getSelection()?.anchorNode)){toast("Select text inside the extracted page first.");return}
  const quote=source.slice(index,index+selected.length);
  if(!data.pins.some(p=>p.page===data.current&&p.quote===quote))data.pins.push({id:id(),page:data.current,done:false,quote,due:""});
  await persist();toast("Passage pinned");
 }
 else if("unpin" in d){data.pins=data.pins.filter(p=>p.id!==d.unpin);await persist();render()}
 else if("noteDelete" in d){if(confirm("Remove this personal note?")){data.notes=data.notes.filter(n=>n.id!==d.noteDelete);await persist();render()}}
 else if("pet" in d)await interact();
 else if("modelLoad" in d)await toggleModel();
 else if("export" in d)exportBundle();
 else if("context" in d)exportContext();
});
document.addEventListener("mousedown",e=>{if(e.target.closest("[data-pin-selection]"))e.preventDefault()});
document.addEventListener("change",async e=>{const d=e.target.dataset;if(d.done){const p=data.pins.find(x=>x.id===d.done);if(p){p.done=e.target.checked;await persist();render()}}if(d.due){const p=data.pins.find(x=>x.id===d.due);if(p){p.due=e.target.value;await persist()}}});
$("pdfInput").onchange=e=>importPdf(e.target.files[0]);
$("bundleInput").onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  const b=JSON.parse(await f.text());if(b.schema!=="hebi.bundle.v1"||typeof b.pdf!=="string")throw Error("Invalid workspace");
  const file=new File([unbase64(b.pdf)],b.name||"life plan.pdf",{type:"application/pdf"});await importPdf(file,b);
 }catch(err){toast(err.message);e.target.value=""}
};
$("transferTop").onclick=()=>{page="Archive";render();window.scrollTo(0,0)};
async function init(){
 try{const saved=await load();if(saved?.schema==="hebi.console.v1")data=saved}catch{toast("Browser storage is unavailable")}
 if(!has()&&window.HEBI_SEED_PDF){
  const bytes=unbase64(window.HEBI_SEED_PDF);
  await importPdf(new File([bytes],"life plan.pdf",{type:"application/pdf"}));
  page="Console";
 }
 render();
 if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("./sw.js").catch(()=>{});
}
init();
