// 美团精简版：只做四件事——去底栏小团/视频、去开屏、去我的页推荐、去搜索热搜
const url = (typeof $request !== "undefined" && $request && $request.url) || "";
const isObj = v => v !== null && typeof v === "object" && !Array.isArray(v);
function isHideTab(t){ if(!isObj(t)) return false; const b=[t.tabName,t.tabId,t.name,t.title].filter(Boolean).join(" "); return /xiaotuan|aixiaotuan|小团|(^|[^a-z])video([^a-z]|$)|视频/i.test(b); }
function cleanTabs(node){ let ch=false; if(Array.isArray(node)){node.forEach(n=>{if(cleanTabs(n))ch=true;});return ch;} if(!isObj(node))return false;
  for(const k of Object.keys(node)){ const v=node[k];
    if(Array.isArray(v)&&/^(?:tabArea|tabList|tabs|bottomTabs|tabInfos)$/i.test(k)&&v.length){ const kept=v.filter(t=>!isHideTab(t)); if(kept.length!==v.length&&kept.length){node[k]=kept;ch=true;continue;} }
    if(cleanTabs(v))ch=true; } return ch; }
function mine(obj){ let ch=false; const walk=n=>{ if(Array.isArray(n)){n.forEach(walk);return;} if(!isObj(n))return;
  for(const k of Object.keys(n)){ const v=n[k];
    if(Array.isArray(v)&&/^(?:children|modules|list)$/i.test(k)){ const kept=v.filter(c=>!(isObj(c)&&/cross_recommend|mine.*recommend|recommend.*mine|猜你喜欢|为你推荐/i.test(String(c.name||c.title||"")))); if(kept.length!==v.length){n[k]=kept;ch=true;} }
    walk(n[k]); } }; walk(obj); return ch; }
function defaultWord(obj){ const r=obj&&obj.searchIntroduceResponse; if(!isObj(r))return false; let ch=false;
  if(isObj(r.defaultWordRes)&&Array.isArray(r.defaultWordRes.defaultWordItems)&&r.defaultWordRes.defaultWordItems.length){r.defaultWordRes.defaultWordItems=[];ch=true;}
  if(Array.isArray(r.HotWordInfos)&&r.HotWordInfos.length){r.HotWordInfos=[];ch=true;} return ch; }
function hotRec(obj){ const d=obj&&obj.data; if(!isObj(d))return false; let ch=false;
  if(Array.isArray(d.segmentsV2)){ const kept=[]; d.segmentsV2.forEach(s=>{ if(!isObj(s)||!Array.isArray(s.hotwordSegments)){kept.push(s);return;}
    const hs=s.hotwordSegments.filter(h=>!(isObj(h)&&["EntranceHotwordsV2Hotwords","EntranceHotwordsV2ContentCard"].indexOf(h.pageName)>=0));
    if(hs.length===s.hotwordSegments.length){kept.push(s);return;} ch=true; if(hs.length){s.hotwordSegments=hs;kept.push(s);} });
    if(ch)d.segmentsV2=kept; }
  if(isObj(d.aiSearchBubble)&&Array.isArray(d.aiSearchBubble.bubbleTexts)&&d.aiSearchBubble.bubbleTexts.length){d.aiSearchBubble.bubbleTexts=[];ch=true;} return ch; }
function clearArea(root,key){ let ch=false; [root,root&&root.data].forEach(h=>{ if(!isObj(h))return; [h.resourcesMap,h.resource].forEach(r=>{ if(isObj(r)&&Array.isArray(r[key])&&r[key].length){r[key]=[];ch=true;} }); }); return ch; }
(function(){ const body=typeof $response!=="undefined"&&$response?$response.body:"";
  if(typeof body!=="string"||!body){$done({});return;}
  let obj; try{obj=JSON.parse(body);}catch(e){$done({});return;}
  let ch=false;
  try{
    if(/\/aggroup\/indexTab/.test(url)) ch=cleanTabs(obj);
    else if(/\/usercenter\/display/.test(url)) ch=mine(obj);
    else if(/\/lycoris\/scene\/personalcenter_2154/.test(url)){ if(Array.isArray(obj.data)&&obj.data.length){obj.data=[];obj.bottom=true;ch=true;} }
    else if(/\/searchpage\/defaultword/.test(url)) ch=defaultWord(obj);
    else if(/\/searchpage\/hotword\/city\/divide\/hotrecommend\//.test(url)) ch=hotRec(obj);
    else if(/\/entryModule\/startupPicture/.test(url)) ch=clearArea(obj,"startupPicArea");
  }catch(e){ch=false;}
  $done(ch?{body:JSON.stringify(obj)}:{});
})();
