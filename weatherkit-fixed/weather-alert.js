// Weather alert push for Loon.
// Locations come from the Weather app itself: the WeatherKit Fixed response
// script records every location the Weather app requests (current location +
// saved places) into persistent storage. This cron script checks alerts for
// each of those locations and notifies on new ones.
const args = (typeof $argument === "object" && $argument) ? $argument : {};
const enabled = args["Alert.Enabled"] !== false && args["Alert.Enabled"] !== "false";
const intervalMin = Math.max(1, parseInt(args["Alert.Interval"] || "5", 10) || 5);
const notifyOnClear = args["Alert.NotifyOnClear"] === true || args["Alert.NotifyOnClear"] === "true";
const LOC_KEY = "weatherkit-fixed.locations";
const CITY_CACHE_KEY = "weatherkit-fixed.cityCache";
const GRID_URL = "https://raw.githubusercontent.com/NSRingo/QWeather-Location-Grid/refs/heads/main/data/qweather-china-city-list-grid.json";
const UA = { "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15" };

function clean(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s+/g, " ").trim();
}

function parseAlerts(html) {
  const main = html.split("附近预警")[0];
  const titles = [];
  let m;
  const h3 = /<h3[^>]*>([\s\S]*?)<\/h3>/gi;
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

function distanceKm(lat1, lon1, lat2, lon2) {
  const rad = Math.PI / 180;
  const a = Math.sin((lat2 - lat1) * rad / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin((lon2 - lon1) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

function nearestCity(grid, lat, lon) {
  let best = null, bestD = Infinity;
  const gx = Math.floor(lon), gy = Math.floor(lat);
  for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
    const cell = grid[(gx + dx) + "," + (gy + dy)] || [];
    cell.forEach(c => {
      const d = distanceKm(lat, lon, c.latitude, c.longitude);
      if (d < bestD) { bestD = d; best = c; }
    });
  }
  return bestD <= 100 ? best : null; // outside China coverage: skip
}

function checkCity(city, done) {
  const pageUrl = `https://www.qweather.com/severe-weather/${city.id}.html`;
  $httpClient.get({ url: pageUrl, headers: UA, timeout: 15000 }, function (error, response, data) {
    if (!error && data) {
      const alerts = parseAlerts(data);
      const storeKey = "weatherkit-fixed.alerts." + city.id;
      let seen = [];
      try { seen = JSON.parse($persistentStore.read(storeKey) || "[]"); } catch (e) { seen = []; }
      alerts
        .filter(a => !seen.includes(a.title + "|" + a.text.slice(0, 80)))
        .forEach(a => $notification.post("🌤 天气预警 · " + city.name, a.title, a.text, { openUrl: pageUrl }));
      if (notifyOnClear && alerts.length === 0 && seen.length > 0) {
        $notification.post("🌤 天气预警 · " + city.name, "预警已解除", city.name + "当前无生效中的灾害预警", { openUrl: pageUrl });
        seen = [];
      }
      const merged = alerts.map(a => a.title + "|" + a.text.slice(0, 80)).concat(seen).slice(0, 50);
      $persistentStore.write(JSON.stringify([...new Set(merged)]), storeKey);
      console.log(`WeatherAlert ${city.name}(${city.id}): ${alerts.length} active`);
    } else {
      console.log(`WeatherAlert fetch failed ${city.id}: ${error}`);
    }
    done();
  });
}

function run(cities) {
  const uniq = [...new Map(cities.filter(Boolean).map(c => [c.id, c])).values()];
  if (!uniq.length) { console.log("WeatherAlert: no locations"); $done(); return; }
  let pending = uniq.length;
  uniq.forEach(c => checkCity(c, () => { if (--pending === 0) $done(); }));
}

let locations = [];
try { locations = JSON.parse($persistentStore.read(LOC_KEY) || "[]"); } catch (e) { locations = []; }
locations = locations.filter(p => p && Date.now() - p.ts < 7 * 24 * 3600 * 1000);

if (!enabled) {
  console.log("WeatherAlert: disabled");
  $done();
} else if (Date.now() - (parseInt($persistentStore.read("weatherkit-fixed.alerts.lastRun") || "0", 10) || 0) < intervalMin * 60000 - 5000) {
  $done(); // not due yet (cron ticks every minute, interval is user-selected)
} else if (!locations.length) {
  console.log("WeatherAlert: no Weather app locations recorded yet");
  $done();
} else {
  $persistentStore.write(String(Date.now()), "weatherkit-fixed.alerts.lastRun");
  let cache = {};
  try { cache = JSON.parse($persistentStore.read(CITY_CACHE_KEY) || "{}"); } catch (e) { cache = {}; }
  const missing = locations.filter(p => !(p.id in cache));
  if (!missing.length) {
    run(locations.map(p => cache[p.id]));
  } else {
    $httpClient.get({ url: GRID_URL, headers: UA, timeout: 20000 }, function (error, response, data) {
      if (!error && data) {
        try {
          const grid = JSON.parse(data).grid;
          missing.forEach(p => {
            const c = nearestCity(grid, p.lat, p.lon);
            cache[p.id] = c ? { id: c.id, name: c.name } : null;
          });
          $persistentStore.write(JSON.stringify(cache), CITY_CACHE_KEY);
        } catch (e) { console.log("WeatherAlert grid parse failed: " + e); }
      }
      run(locations.map(p => cache[p.id]));
    });
  }
}
