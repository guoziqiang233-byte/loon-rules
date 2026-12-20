// 美团去广告 · 四处净化版 v3（2026-12-20）：以 ZenmoFeiShi/Qx MT.js 上游逻辑为底，
// 目标只保四处无广告：开屏（startupPicture + 外卖 wmapi loadInfo/openscreen/startpicture 回空）、
// 信息流（lycoris 购物车/我的页场景清空 + 首页 upperBanner/superbanner 模块清空）、
// 我的页（mine_cross_recommend 删除）、购物车（topBannerArea 清空）。
// 底栏小团保留上游删除逻辑但不保证（App 可能走裸 IP 通道，脚本匹配不到）。
const mtqxUrl = (typeof $request !== "undefined" && $request && $request.url) || "";
const mtqxHideTabs = ["video", "xiaotuan"];
const mtqxKeepTabs = ["homepage", "mine"];
const mtqxFeedScenes = ["gwc_feed1_2265", "personalcenter_2154"];
const mtqxMineHide = ["mine_cross_recommend"];
const mtqxSearchHide = ["EntranceHotwordsV2Hotwords", "EntranceHotwordsV2ContentCard"];

function mtqxIsObj(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

function mtqxTab(obj) {
  const res = obj && obj.data && obj.data.resource;
  if (!mtqxIsObj(res) || !Array.isArray(res.tabArea)) return false;
  const names = res.tabArea.map(t => (mtqxIsObj(t) ? t.tabName : ""));
  try { console.log("[Meituan] ads-v3 indexTab tabs: " + names.join(",")); } catch (e) {}
  if (!mtqxKeepTabs.every(n => names.indexOf(n) >= 0)) return false;
  const kept = res.tabArea.filter(t => !(mtqxIsObj(t) && mtqxHideTabs.indexOf(t.tabName) >= 0));
  if (kept.length === res.tabArea.length) return false;
  res.tabArea = kept;
  return true;
}

function mtqxFeed(obj) {
  const m = mtqxUrl.match(/\/lycoris\/scene\/([A-Za-z0-9_]+)/);
  try { console.log("[Meituan] ads-v3 lycoris scene: " + (m ? m[1] : "(none)")); } catch (e) {}
  if (!m || mtqxFeedScenes.indexOf(m[1]) < 0) return false;
  if (!mtqxIsObj(obj) || !Array.isArray(obj.data)) return false;
  obj.data = [];
  obj.bottom = true;
  if (!mtqxIsObj(obj.ext)) obj.ext = {};
  obj.ext.forbidByExp = true;
  return true;
}

function mtqxMine(obj) {
  try { console.log("[Meituan] ads-v3 usercenter children: " + (mtqxIsObj(obj) && Array.isArray(obj.children) ? obj.children.map(c => (mtqxIsObj(c) ? ((c.name || "?") + "{" + Object.keys(c).join("|") + "}") : "?")).join(",") : "(no children array)")); } catch (e) {}
  if (!mtqxIsObj(obj) || !Array.isArray(obj.children)) return false;
  const kept = obj.children.filter(c => !(mtqxIsObj(c) && mtqxMineHide.indexOf(c.name) >= 0));
  if (kept.length === obj.children.length) return false;
  obj.children = kept;
  return true;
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

function mtqxHomepage(obj) {
  // 首页模块：只清空名字明确的广告 banner/促销模块数据，保留分类等业务模块。
  const mods = obj && obj.data && obj.data.modules;
  if (!Array.isArray(mods)) return false;
  const adModules = ["upperBanner", "superbanner", "indexSimplifiedPromotion"];
  let changed = false;
  mods.forEach(m => {
    if (!mtqxIsObj(m) || adModules.indexOf(m.name) < 0) return;
    if (mtqxIsObj(m.proxyData) && Array.isArray(m.proxyData.data) && m.proxyData.data.length) {
      m.proxyData.data = [];
      changed = true;
    }
    if (Array.isArray(m.data) && m.data.length) {
      m.data = [];
      changed = true;
    }
  });
  try { console.log("[Meituan] ads-v3 homepage modules: " + mods.map(m => (mtqxIsObj(m) ? (m.name || "?") : "?")).join(",") + " cleaned=" + changed); } catch (e) {}
  return changed;
}

(function () {
  // 请求阶段：外卖开屏/启动推荐配置本地回空 JSON（成功空响应，避免拒绝触发旧缓存回退）。
  if (typeof $response === "undefined" || !$response) {
    if (/wmapi\.meituan\.com\/api\/v\d+\/(loadInfo|openscreen|startpicture)/.test(mtqxUrl) ||
        /apimobile\.meituan\.com\/group\/v4\/recommend\/home\/startPageChannel/.test(mtqxUrl)) {
      try { console.log("[Meituan] ads-v3 splash config emptied: " + mtqxUrl.split("?")[0]); } catch (e) {}
      $done({ response: { status: 200, headers: { "Content-Type": "application/json" }, body: "{}" } });
      return;
    }
    $done({});
    return;
  }
  const body = $response.body;
  if (typeof body !== "string" || !body) {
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
    if (/\/aggroup\/indexTab/.test(mtqxUrl)) changed = mtqxTab(obj);
    else if (/\/lycoris\/scene\//.test(mtqxUrl)) changed = mtqxFeed(obj);
    else if (/\/usercenter\/display/.test(mtqxUrl)) changed = mtqxMine(obj);
    else if (/\/searchpage\/defaultword/.test(mtqxUrl)) changed = mtqxDefaultWord(obj);
    else if (/\/searchpage\/hotword\/city\/divide\/hotrecommend\//.test(mtqxUrl)) changed = mtqxHotRecommend(obj);
    else if (/\/assistant\/getAppClientHornConfig/.test(mtqxUrl)) changed = mtqxAiSkill(obj);
    else if (/\/mop\/entry\/shoppingCartEntry/.test(mtqxUrl)) {
      try {
        const holders = [obj, obj && obj.data];
        const desc = holders.map(h => {
          if (!mtqxIsObj(h)) return "(none)";
          return [h.resourcesMap, h.resource].map(r => mtqxIsObj(r) ? Object.keys(r).map(k => k + ":" + (Array.isArray(r[k]) ? r[k].length : typeof r[k])).join("|") : "(none)").join(";");
        }).join(" // ");
        console.log("[Meituan] ads-v3 cart areas: " + desc + " topKeys=" + (mtqxIsObj(obj) ? Object.keys(obj).join("|") : "?"));
      } catch (e) {}
      changed = mtqxClearArea(obj, "topBannerArea");
    }
    else if (/\/entryModule\/startupPicture/.test(mtqxUrl)) changed = mtqxClearArea(obj, "startupPicArea");
    else if (/\/aggroup\/homepage\/display/.test(mtqxUrl)) changed = mtqxHomepage(obj);
  } catch (e) {
    changed = false;
  }
  if (changed) $done({ body: JSON.stringify(obj) });
  else $done({});
})();
