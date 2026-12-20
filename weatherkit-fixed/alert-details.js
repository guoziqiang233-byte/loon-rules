// WeatherKit Fixed: alert details page (fix29)
// Apple alertDetails page only knows Apple alert ids; our alerts come from
// ColorfulClouds with ids=lat,lon, so render the detail ourselves.
(function () {
  const url = $request.url || "";
  const m = url.match(/ids=(-?[\d.]+)(?:%2C|,)(-?[\d.]+)/);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const page = inner => $done({ response: { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }, body: "<!doctype html><html lang=\"zh-CN\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>天气预警</title><style>body{font-family:-apple-system,sans-serif;background:#111;color:#eee;margin:0;padding:24px;line-height:1.7}h1{font-size:22px}.card{background:#1d1d1f;border-radius:16px;padding:18px;margin:14px 0}.src{color:#999;font-size:13px}</style></head><body>" + inner + "</body></html>" } });
  if (!m) return page("<h1>天气预警</h1><p>无法定位预警地区。</p>");
  const lat = m[1], lon = m[2];
  const argToken = (typeof $argument === "object" && $argument && $argument["API.ColorfulClouds.Token"]) || (typeof $argument === "string" ? $argument : "");
  const token = argToken || "Y2FpeXVuX25vdGlmeQ==";
  const api = "https://singer.caiyunhub.com/v3/cap_alert/location?token=" + token + "&longitude=" + lon + "&latitude=" + lat + "&language=zh_CN";
  $httpClient.get({url: api, headers: {Referer: "https://caiyunapp.com/"}}, (err, resp, data) => {
    let alerts = [];
    try { const j = JSON.parse(data); alerts = (j.result && j.result.alert && j.result.alert.content) || j.data || j.alerts || j.content || (Array.isArray(j) ? j : []); if (!Array.isArray(alerts)) alerts = [alerts]; } catch (e) {}
    if (!alerts.length) return page("<h1>天气预警</h1><p>当前地区暂无生效预警，或预警已解除。</p>");
    const inner = "<h1>天气预警</h1>" + alerts.map(a =>
      "<div class=\"card\"><h2>" + esc(a.event_name || a.title || "气象预警") + "</h2><p>" + esc(a.description || a.headline || a.desc || "") + "</p>" +
      (a.instruction ? "<p>" + esc(a.instruction) + "</p>" : "") +
      ((a.sender_name || a.source) ? "<p class=\"src\">发布：" + esc(a.sender_name || a.source) + "</p>" : "") + "</div>").join("") +
      "<p class=\"src\">数据由彩云天气提供</p>";
    page(inner);
  });
})();
