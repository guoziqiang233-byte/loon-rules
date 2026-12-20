// 美团去广告 · 合并版脚本（v2.0.0 自建版：底栏小团/视频模糊匹配+深层清理+日志：按 12.70.403 实机日志适配（促销坑位/CPM 广告/广告联盟图）；去广告固定开启，仅保留 2 个非广告开关）
// 响应逻辑来源：ZenmoFeiShi/Qx MT.js（2026-10-25），未改判断条件；请求阶段拦截由本插件整合。
// 仅 hide_tabs / hide_ai 由 Loon [Argument] 传入（默认开）；去广告 / 精简项固定生效。
const mtqxUrl = (typeof $request !== "undefined" && $request && $request.url) || "";
const mtqxHideTabs = ["video", "xiaotuan"];
const mtqxKeepTabs = ["homepage", "mine"];
const mtqxFeedScenes = ["gwc_feed1_2265", "personalcenter_2154"];
const mtqxMineHide = ["mine_cross_recommend"];
const mtqxSearchHide = ["EntranceHotwordsV2Hotwords", "EntranceHotwordsV2ContentCard"];

const MT_SWITCHES = ["hide_tabs", "hide_ai"];
const MT_DEFAULTS = { hide_tabs: true, hide_ai: true };
const MT_ALIAS = {
  "隐藏底栏视频与小团AI": "hide_tabs",
  "移除AI角标": "hide_ai"
};

function mtqxParseBool(v, fallback) {
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    if (!s || s.startsWith("{{{")) return fallback;
    if (["true", "1", "on", "yes"].includes(s)) return true;
    if (["false", "0", "off", "no"].includes(s)) return false;
  }
  return fallback;
}

function mtqxConfig() {
  const cfg = Object.assign({}, MT_DEFAULTS);
  const set = (k, v) => {
    const key = Object.prototype.hasOwnProperty.call(cfg, k) ? k : MT_ALIAS[k];
    if (!key) return;
    cfg[key] = mtqxParseBool(v, cfg[key]);
  };
  if (typeof $argument !== "undefined" && $argument !== null) {
    if (Array.isArray($argument)) {
      MT_SWITCHES.forEach((k, i) => { if (i < $argument.length) set(k, $argument[i]); });
    } else if (typeof $argument === "object") {
      Object.keys($argument).forEach(k => set(k, $argument[k]));
    } else if (typeof $argument === "string" && $argument.trim()) {
      const t = $argument.trim();
      if (t.startsWith("{")) {
        try {
          const o = JSON.parse(t);
          if (o && typeof o === "object") Object.keys(o).forEach(k => set(k, o[k]));
        } catch (_) {}
      } else {
        t.split(/[&,]/).forEach(p => {
          const i = p.indexOf("=");
          if (i > 0) set(p.slice(0, i).trim(), p.slice(i + 1).trim());
        });
      }
    }
  }
  return cfg;
}

const mtqxIsObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function mtqxIsRequestStage() {
  return typeof $response === "undefined" || !$response;
}

// ── 请求阶段：本地回空，替代上游 [Rewrite]（去广告固定开启，不受开关影响）──
function mtqxRequestStage(A) {
  const url = mtqxUrl;
  const RE = {
    wmapiSplash: /^https?:\/\/wmapi\.meituan\.com\/api\/v\d+\/(?:loadInfo|openscreen|startpicture)(?:\?|$)/i,
    peisongSplash: /^https?:\/\/peisongapi\.meituan\.com\/client\/getInitiateImage(?:\?|$)/i,
    imgAd: /^https?:\/\/img\.meituan\.net\/(?:bizad\/bizad_brandCpt_\d+\.jpg(?:\.webp)?|goodsawardpic\/[a-f0-9]+\.png\.webp|(?:adunion|display|dpmobile|midas)\/\w+\.(?:jpg\.webp|gif|jpg)(?:\?.*)?)(?:\?.*)?$/i,
    pstarAd: /^https?:\/\/p\d\.meituan\.net\/(?:bizad|wmbanner|brandCpt|adunion)\//i,
    mediaAd: /^https?:\/\/(?:(?:s3plus|flowplus)\.meituan\.net\/(?:v\d\/\w+\/linglong\/\w+\.(?:gif|jpg|mp4)|.*\/brandcpt-vedio\/.*|v1\/mss_\w+\/waimai-alita\/\w+\.zip$)|59\.82\.113\.10\/amdc\/mobileDispatch\?appkey=213807&)/i
  };
  const jsonMock = () => $done({ response: { status: 200, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }, body: "{}" } });
  const emptyMock = () => $done({ response: { status: 200, headers: { "Content-Type": "application/octet-stream", "Content-Length": "0", "Cache-Control": "no-store" }, body: "" } });

  // 守护（2026-12-20 Qi 要求手动清理）：底栏/我的页/我的页信息流接口
  // 每次请求强制回源校验，App 不能拿本地缓存糊弄，清理脚本必运行。
  if (/\/aggroup\/indexTab|\/usercenter\/display|\/lycoris\/scene\/personalcenter_2154/.test(url)) {
    const h = Object.assign({}, ($request && $request.headers) || {});
    for (const k of Object.keys(h)) if (/^(if-none-match|if-modified-since|cache-control)$/i.test(k)) delete h[k];
    h["Cache-Control"] = "no-cache";
    return $done({ headers: h });
  }
  if (A.hide_tabs && /^https?:\/\/p\d\.meituan\.net\/aixiaotuan\//i.test(url)) return emptyMock();
  if (RE.wmapiSplash.test(url) || RE.peisongSplash.test(url)) {
    if (RE.wmapiSplash.test(url)) return jsonMock();
    return emptyMock();
  }
  if (RE.imgAd.test(url)) return emptyMock();
  if (RE.pstarAd.test(url)) return emptyMock();
  if (RE.mediaAd.test(url)) {
    if (/59\.82\.113\.10\/amdc\/mobileDispatch/i.test(url)) return jsonMock();
    return emptyMock();
  }
  return $done({});
}

function mtqxIsHideTab(t) {
  if (!mtqxIsObj(t)) return false;
  const blob = [t.tabName, t.tabId, t.name, t.title, t.moduleName].filter(Boolean).join(" ");
  return /xiaotuan|aixiaotuan|小团|(^|[^a-z])video([^a-z]|$)|视频/i.test(blob);
}
// 诊断（2026-12-20）：indexTab 的 tabArea 已删小团但 App 仍恢复时，
// 打印同一响应里其它仍含 xiaotuan/video 的字段路径，只记路径不记值。
function mtqxDiagPaths(node, path, out, depth) {
  if (!node || typeof node !== "object" || depth > 8 || out.length >= 30) return;
  if (Array.isArray(node)) {
    node.forEach((v, i) => mtqxDiagPaths(v, path + "[" + i + "]", out, depth + 1));
    return;
  }
  for (const k of Object.keys(node)) {
    const v = node[k];
    const p = path ? path + "." + k : k;
    if (/xiaotuan|aixiaotuan/i.test(k)) out.push(p + " (key)");
    else if (typeof v === "string" && /xiaotuan|aixiaotuan/i.test(v)) out.push(p + " (string len=" + v.length + ")");
    else if (v && typeof v === "object") mtqxDiagPaths(v, p, out, depth + 1);
    if (out.length >= 30) return;
  }
}
function mtqxTab(obj, A) {
  let changed = false;
  const res = obj && obj.data && obj.data.resource;
  if (mtqxIsObj(res) && Array.isArray(res.tabArea)) {
    try { console.log("[Meituan] indexTab tabs: " + res.tabArea.map(t => (mtqxIsObj(t) ? (t.tabName || t.title || "?") : "?")).join(",")); } catch (e) {}
    const kept = res.tabArea.filter(t => !mtqxIsHideTab(t));
    if (kept.length !== res.tabArea.length && kept.length) { res.tabArea = kept; changed = true; }
    // 守护（2026-12-20 Qi 要求）：tabSwitchArea 是底栏开关区，整块删掉，
    // 防止 App 凭开关把已删的小团/视频在本地加回。
    if ("tabSwitchArea" in res) { delete res.tabSwitchArea; changed = true; }
    try {
      const out = [];
      mtqxDiagPaths(obj, "", out, 0);
      console.log("[Meituan] indexTab after-clean xiaotuan paths: " + (out.length ? out.join(" | ") : "(none)") + " ; resource keys: " + Object.keys(res).join(","));
    } catch (e) {}
  }
  if (mtqxCleanTabsDeep(obj, A || { hide_tabs: true })) changed = true;
  return changed;
}

function mtqxFeed(obj) {
  const m = mtqxUrl.match(/\/lycoris\/scene\/([A-Za-z0-9_]+)/);
  if (!m || mtqxFeedScenes.indexOf(m[1]) < 0) return false;
  if (!mtqxIsObj(obj) || !Array.isArray(obj.data)) return false;
  obj.data = [];
  obj.bottom = true;
  if (!mtqxIsObj(obj.ext)) obj.ext = {};
  obj.ext.forbidByExp = true;
  return true;
}

function mtqxMine(obj) {
  let changed = false;
  const walk = (node) => {
    if (Array.isArray(node)) { node.forEach(walk); return; }
    if (!mtqxIsObj(node)) return;
    for (const k of Object.keys(node)) {
      const v = node[k];
      if (Array.isArray(v) && /^(?:children|modules|list)$/i.test(k)) {
        const kept = v.filter(c => !(mtqxIsObj(c) && /cross_recommend|mine.*recommend|recommend.*mine|猜你喜欢|为你推荐/i.test(String(c.name || c.title || ""))));
        if (kept.length !== v.length) { node[k] = kept; changed = true; }
      }
      walk(node[k]);
    }
  };
  walk(obj);
  return changed;
}

function mtqxDefaultWord(obj) {
  const res = obj && obj.searchIntroduceResponse;
  if (!mtqxIsObj(res)) return false;
  let changed = false;
  const dw = res.defaultWordRes;
  if (mtqxIsObj(dw) && Array.isArray(dw.defaultWordItems) && dw.defaultWordItems.length) {
    dw.defaultWordItems = [];
    changed = true;
  }
  if (Array.isArray(res.HotWordInfos) && res.HotWordInfos.length) {
    res.HotWordInfos = [];
    changed = true;
  }
  return changed;
}

function mtqxHotRecommend(obj) {
  const d = obj && obj.data;
  if (!mtqxIsObj(d) || !Array.isArray(d.segmentsV2)) return false;
  let changed = false;
  const kept = [];
  d.segmentsV2.forEach(s => {
    if (!mtqxIsObj(s) || !Array.isArray(s.hotwordSegments)) {
      kept.push(s);
      return;
    }
    const hs = s.hotwordSegments.filter(h => !(mtqxIsObj(h) && mtqxSearchHide.indexOf(h.pageName) >= 0));
    if (hs.length === s.hotwordSegments.length) {
      kept.push(s);
      return;
    }
    changed = true;
    if (hs.length) {
      s.hotwordSegments = hs;
      kept.push(s);
    }
  });
  if (changed) d.segmentsV2 = kept;
  const b = d.aiSearchBubble;
  if (mtqxIsObj(b) && Array.isArray(b.bubbleTexts) && b.bubbleTexts.length) {
    b.bubbleTexts = [];
    changed = true;
  }
  return changed;
}

function mtqxAiSkill(obj) {
  if (!mtqxIsObj(obj) || typeof obj.data !== "string") return false;
  const d = JSON.parse(obj.data);
  if (!mtqxIsObj(d) || !mtqxIsObj(d.skills) || !Object.keys(d.skills).length) return false;
  d.skills = {};
  obj.data = JSON.stringify(d);
  return true;
}

function mtqxClearArea(root, key) {
  const holders = [root, root && root.data];
  let changed = false;
  holders.forEach(h => {
    if (!mtqxIsObj(h)) return;
    [h.resourcesMap, h.resource].forEach(r => {
      if (mtqxIsObj(r) && Array.isArray(r[key]) && r[key].length) {
        r[key] = [];
        changed = true;
      }
    });
  });
  return changed;
}

// ── 12.70+ 新接口适配：首页 display / 首页信息流 v2 / 小团AI 助手 ──
function mtqxObjName(v) {
  if (!mtqxIsObj(v)) return "";
  const n = v.tabName || v.tabId || v.name || v.title || v.moduleName;
  return typeof n === "string" ? n : "";
}

function mtqxIsAiBlob(text) {
  return /aixiaotuan|xiaotuan|assistify|小团\s*AI|aiHome|aiAssistant|assistantHome/i.test(text || "");
}

function mtqxLooksLikeAdModule(name) {
  const s = String(name || "");
  return /banner|advert|promotion|promo|cpm|(^|[^a-z])(ad|ads|mads|popup|float|redpacket|splash|marketing)([^a-z]|$)/i.test(s);
}

const MT_PROMO_MODULES = ["indexSimplifiedPromotion", "simplifiedPromotion"];

function mtqxLooksLikeAdItem(o) {
  if (!mtqxIsObj(o)) return false;
  const ty = typeof o._type === "string" ? o._type : "";
  const fr = typeof o._from === "string" ? o._from : "";
  if (/^(?:cpm|ad|ads|advert|advertisement)$/i.test(ty)) return true;
  if (/^(?:cpm_ad|cpmad|ad|ads)$/i.test(fr)) return true;
  for (const k of ["isAd", "is_ad", "ad", "hasAd", "sponsored", "isSponsored", "isAdvertisement"]) {
    const v = o[k];
    if (v === true || v === 1 || v === "1" || v === "true") return true;
  }
  const img = typeof o.imageUrl === "string" ? o.imageUrl : "";
  if (/adunion|\/mads\//i.test(img)) return true;
  for (const k2 of ["adType", "adId", "advertId", "advertiseId", "adCreativeId", "campaignId", "mcampaign", "monitorUrl", "adSource"]) {
    const v = o[k2];
    if (v !== undefined && v !== null && v !== "" && v !== 0 && v !== "0" && typeof v !== "object") return true;
  }
  for (const k of ["type", "feedType", "dataType", "cardType", "template", "styleType", "moduleType", "bizType"]) {
    const v = o[k];
    if (typeof v === "string" && /(^|[_\-\s])(ad|ads|advert|advertisement|promotion|promo|sponsored|brandcpt)([_\-\s]|$)/i.test(v)) return true;
  }
  try {
    const j = JSON.stringify(o);
    if (/"isAd"\s*:\s*(true|1)|"adType"\s*:\s*"?[1-9]|"ad"\s*:\s*(true|1|\{)|bizad|adunion/i.test(j)) return true;
  } catch (e) {}
  return false;
}

function mtqxDropAdsDeep(node) {
  let changed = false;
  if (Array.isArray(node)) {
    for (let i = node.length - 1; i >= 0; i--) {
      if (mtqxLooksLikeAdItem(node[i])) { node.splice(i, 1); changed = true; continue; }
      if (mtqxDropAdsDeep(node[i])) changed = true;
    }
  } else if (mtqxIsObj(node)) {
    for (const k of Object.keys(node)) {
      if (mtqxDropAdsDeep(node[k])) changed = true;
    }
  }
  return changed;
}

const MT_BADGE_KEY = /^(?:badge\w*|horn\w*|corner\w*|redDot\w*|reddot\w*|newTag|aiBadge|aiTag)$/i;
function mtqxDropBadgesDeep(node) {
  let changed = false;
  if (Array.isArray(node)) {
    for (const it of node) if (mtqxDropBadgesDeep(it)) changed = true;
  } else if (mtqxIsObj(node)) {
    for (const k of Object.keys(node)) {
      if (MT_BADGE_KEY.test(k)) { delete node[k]; changed = true; continue; }
      if (mtqxDropBadgesDeep(node[k])) changed = true;
    }
  }
  return changed;
}

function mtqxHasBaselineTabs(node) {
  if (Array.isArray(node)) {
    for (const it of node) if (mtqxHasBaselineTabs(it)) return true;
    return false;
  }
  if (!mtqxIsObj(node)) return false;
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (Array.isArray(v) && /^(?:tabArea|tabList|tabs|bottomTabs|tabInfos)$/i.test(k)) {
      const names = v.map(mtqxObjName);
      if (names.indexOf("homepage") >= 0 && names.indexOf("mine") >= 0) return true;
    }
    if (mtqxHasBaselineTabs(v)) return true;
  }
  return false;
}

function mtqxCleanTabsDeep(node, A) {
  if (!A.hide_tabs) return false;
  let changed = false;
  if (Array.isArray(node)) {
    for (const it of node) if (mtqxCleanTabsDeep(it, A)) changed = true;
    return changed;
  }
  if (!mtqxIsObj(node)) return false;
  for (const k of Object.keys(node)) {
    const v = node[k];
    if (Array.isArray(v) && /^(?:tabArea|tabList|tabs|bottomTabs|tabInfos)$/i.test(k) && v.length) {
      const kept = v.filter(t => !mtqxIsHideTab(t));
      if (kept.length !== v.length && kept.length) { node[k] = kept; changed = true; continue; }
    }
    if (mtqxCleanTabsDeep(v, A)) changed = true;
  }
  return changed;
}

function mtqxClearModule(m) {
  if (mtqxIsObj(m.proxyData)) {
    if (Array.isArray(m.proxyData.data)) {
      if (m.proxyData.data.length) { m.proxyData.data = []; changed = true; }
    } else if (Object.keys(m.proxyData).length) {
      m.proxyData = { data: [] }; changed = true;
    }
  }
  if (Array.isArray(m.data) && m.data.length) { m.data = []; changed = true; }
  return changed;
}

function mtqxClearPromoModule(m) {
  if (!mtqxIsObj(m.proxyData)) return false;
  const pd = m.proxyData;
  let changed = false;
  if (mtqxIsObj(pd.resourcesMap)) {
    Object.keys(pd.resourcesMap).forEach(k => {
      if (Array.isArray(pd.resourcesMap[k]) && pd.resourcesMap[k].length) { pd.resourcesMap[k] = []; changed = true; }
    });
  }
  if (typeof pd.status === "number" && pd.status !== 0) { pd.status = 0; changed = true; }
  if (typeof pd.jsonResult === "string" && pd.jsonResult !== "{}") { pd.jsonResult = "{}"; changed = true; }
  if (Array.isArray(pd.data) && pd.data.length) { pd.data = []; changed = true; }
  return changed;
}

function mtqxHomeDisplay(obj, A) {
  const d = obj && obj.data;
  if (!mtqxIsObj(d)) return false;
  let changed = false;
  if (Array.isArray(d.modules)) {
    for (const m of d.modules) {
      if (!mtqxIsObj(m)) continue;
      const name = String(m.name || "");
      let blob = name;
      try { blob += " " + JSON.stringify(m); } catch (e) {}
      const isAi = mtqxIsAiBlob(blob);
      const isVideo = /(^|[^a-z])video([^a-z]|$)/i.test(name);
      const isTabContainer = mtqxHasBaselineTabs(m);
      const isPromo = MT_PROMO_MODULES.indexOf(name) >= 0;
      if (!isTabContainer && (isPromo || mtqxLooksLikeAdModule(name) || (A.hide_tabs && (isAi || isVideo)) || (A.hide_ai && isAi))) {
        if (isPromo) { if (mtqxClearPromoModule(m)) changed = true; }
        else if (mtqxClearModule(m)) changed = true;
      } else if (mtqxDropAdsDeep(m)) {
        changed = true;
      }
    }
  }
  if (mtqxDropAdsDeep(d)) changed = true;
  if (A.hide_ai && mtqxDropBadgesDeep(d)) changed = true;
  if (mtqxCleanTabsDeep(d, A)) changed = true;
  return changed;
}

function mtqxFeedV2(obj) {
  if (!mtqxIsObj(obj)) return false;
  return mtqxDropAdsDeep(obj);
}

function mtqxAssistantHome(obj, A) {
  if (!A.hide_ai || !mtqxIsObj(obj)) return false;
  let changed = mtqxDropBadgesDeep(obj);
  const d = obj.data;
  if (mtqxIsObj(d)) {
    if (mtqxIsObj(d.sugDialogueDo) && Array.isArray(d.sugDialogueDo.sugList) && d.sugDialogueDo.sugList.length) {
      d.sugDialogueDo.sugList = []; changed = true;
    }
    if (mtqxIsObj(d.productGuide) && Object.keys(d.productGuide).length) {
      d.productGuide = {}; changed = true;
    }
  }
  return changed;
}

(function () {
  const A = mtqxConfig();
  if (mtqxIsRequestStage()) return mtqxRequestStage(A);

  const body = $response && typeof $response.body === "string" ? $response.body : "";
  if (!body) {
    $done({});
    return;
  }
  let obj;
  try {
    obj = JSON.parse(body);
  } catch (e) {
    $done({});
    return;
  }
  let changed = false;
  try {
    if (A.hide_tabs && /\/aggroup\/indexTab/.test(mtqxUrl)) changed = mtqxTab(obj, A);
    else if (/\/aggroup\/homepage\/display/.test(mtqxUrl)) changed = mtqxHomeDisplay(obj, A);
    else if (/\/group\/v2\/recommend\/homepage\/city\//.test(mtqxUrl)) changed = mtqxFeedV2(obj);
    else if (/\/lycoris\/scene\//.test(mtqxUrl)) changed = mtqxFeed(obj);
    else if (/\/usercenter\/display/.test(mtqxUrl)) changed = mtqxMine(obj);
    else if (/\/searchpage\/defaultword/.test(mtqxUrl)) changed = mtqxDefaultWord(obj);
    else if (/\/searchpage\/hotword\/city\/divide\/hotrecommend\//.test(mtqxUrl)) changed = mtqxHotRecommend(obj);
    else if (A.hide_ai && /\/assistant\/getAppClientHornConfig/.test(mtqxUrl)) changed = mtqxAiSkill(obj);
    else if (/\/assistant\/homepage/.test(mtqxUrl)) changed = mtqxAssistantHome(obj, A);
    else if (/\/mop\/entry\/shoppingCartEntry/.test(mtqxUrl)) changed = mtqxClearArea(obj, "topBannerArea");
    else if (/\/entryModule\/startupPicture/.test(mtqxUrl)) changed = mtqxClearArea(obj, "startupPicArea");
    else {
      if (/\/(?:abtest\/|horn(?:\?|$))/.test(mtqxUrl)) {
        try {
          const out = [];
          mtqxDiagPaths(obj, "", out, 0);
          console.log("[Meituan] config xiaotuan paths: " + (out.length ? out.join(" | ") : "(none)"));
        } catch (e) {}
      }
      changed = mtqxCleanTabsDeep(obj, A); if (mtqxMine(obj)) changed = true; if (mtqxDropAdsDeep(obj)) changed = true;
    }
  } catch (e) {
    changed = false;
  }
  if (changed) $done({ body: JSON.stringify(obj) });
  else $done({});
})();
