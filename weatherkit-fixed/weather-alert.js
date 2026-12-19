// Weather alert push for Loon: polls QWeather severe-weather page, notifies on new alerts.
const args = (typeof $argument === "object" && $argument) ? $argument : {};
const locationId = String(args.LocationId || args["Alert.LocationId"] || "101020600");
const citySlug = String(args.CitySlug || args["Alert.CitySlug"] || "pudong");
const pageUrl = `https://www.qweather.com/severe-weather/${citySlug}-${locationId}.html`;
const storeKey = "weatherkit-fixed.alerts." + locationId;

function clean(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function parseAlerts(html) {
  const main = html.split("附近预警")[0];
  const titles = [];
  const h3 = /<h3[^>]*>([\s\S]*?)<\/h3>/gi;
  let m;
  while ((m = h3.exec(main)) !== null) {
    const t = clean(m[1]);
    if (t && /预警|警报/.test(t) && !titles.includes(t)) titles.push(t);
  }
  const texts = [];
  const txt = /warning-events__txt[^>]*>([\s\S]*?)<\/p>/gi;
  while ((m = txt.exec(main)) !== null) {
    const t = clean(m[1]);
    if (t) texts.push(t);
  }
  return titles.map((title, i) => ({ title, text: texts[i] || "" }));
}

$httpClient.get(
  { url: pageUrl, headers: { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15" }, timeout: 15000 },
  function (error, response, data) {
    if (error || !data) {
      console.log("WeatherAlert fetch failed: " + error);
      $done();
      return;
    }
    const alerts = parseAlerts(data);
    console.log("WeatherAlert found: " + alerts.length);
    let seen = [];
    try { seen = JSON.parse($persistentStore.read(storeKey) || "[]"); } catch (e) { seen = []; }
    const fresh = alerts.filter(a => !seen.includes(a.title + "|" + a.text.slice(0, 80)));
    fresh.forEach(a => {
      $notification.post("🌤 天气预警", a.title, a.text, { openUrl: pageUrl });
    });
    const merged = alerts.map(a => a.title + "|" + a.text.slice(0, 80)).concat(seen).slice(0, 50);
    $persistentStore.write(JSON.stringify([...new Set(merged)]), storeKey);
    $done();
  }
);
