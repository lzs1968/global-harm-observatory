const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { URL } = require("node:url");

const { enrichEventLocation, resolveCityCoordinates } = require("./geocode");

const ROOT = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_DIR = path.join(ROOT, "data");
const ADMIN_TOKEN =
  process.env.ADMIN_TOKEN ||
  (process.env.NODE_ENV === "production" ? null : "local-dev-only");
const PUBLIC_SUBMISSIONS = process.env.PUBLIC_SUBMISSIONS !== "false";

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon"
};

function readJson(name, fallback) {
  const file = path.join(DATA_DIR, name);
  if (!fs.existsSync(file)) return fallback;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJson(name, value) {
  const file = path.join(DATA_DIR, name);
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(body)
  });
  res.end(body);
}

function sendText(res, status, text) {
  res.writeHead(status, {
    "content-type": "text/plain; charset=utf-8",
    "cache-control": "no-store"
  });
  res.end(text);
}

function normalizeText(value) {
  return String(value || "").trim();
}

function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Request body is too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function publicEvent(event) {
  const {
    internalNotes,
    privateLocationNote,
    ...safeEvent
  } = event;
  return safeEvent;
}

function getEvents(query = {}) {
  const events = readJson("events.json", []);
  const countries = readJson("countries.json", []);
  const countryByCode = new Map(countries.map(country => [country.code, country]));

  const type = normalizeText(query.type);
  const country = normalizeText(query.country).toUpperCase();
  const status = normalizeText(query.status);
  const q = normalizeText(query.q).toLowerCase();
  const from = normalizeText(query.from);
  const to = normalizeText(query.to);

  return events
    .filter(event => ["verified", "disputed", "pending-public"].includes(event.status))
    .filter(event => !type || event.type === type)
    .filter(event => !country || event.countryCode === country)
    .filter(event => !status || event.status === status)
    .filter(event => !from || event.occurredAt >= from)
    .filter(event => !to || event.occurredAt <= to)
    .filter(event => {
      if (!q) return true;
      const countryName = countryByCode.get(event.countryCode)?.name || "";
      return [
        event.title,
        event.summary,
        event.city,
        event.region,
        countryName,
        event.type,
        event.status,
        ...(event.tags || [])
      ].some(value => String(value).toLowerCase().includes(q));
    })
    .map(event => enrichEventLocation(event, countryByCode))
    .map(publicEvent)
    .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

function calculateAnalytics(events) {
  const countries = readJson("countries.json", []);
  const countryMap = new Map(countries.map(country => [country.code, country]));
  const byCountry = new Map();
  const byCity = new Map();
  const byType = new Map();
  const byStatus = new Map();
  const top = [...events]
    .sort((a, b) => b.humanImpactIndex - a.humanImpactIndex)
    .slice(0, 6);

  for (const event of events) {
    const country = countryMap.get(event.countryCode);
    const countryEntry = byCountry.get(event.countryCode) || {
      code: event.countryCode,
      name: country?.name || event.countryCode,
      count: 0
    };
    countryEntry.count += 1;
    byCountry.set(event.countryCode, countryEntry);

    const cityKey = `${event.countryCode}:${String(event.city || "").toLowerCase()}`;
    const cityEntry = byCity.get(cityKey) || {
      code: event.countryCode,
      city: event.city,
      name: `${event.city}, ${country?.name || event.countryCode}`,
      count: 0,
      impact: 0,
      confidence: 0,
      lat: event.lat,
      lon: event.lon,
      locationPrecision: event.locationPrecision
    };
    cityEntry.count += 1;
    cityEntry.impact += event.humanImpactIndex;
    cityEntry.confidence += event.confidenceScore;
    byCity.set(cityKey, cityEntry);

    byType.set(event.type, (byType.get(event.type) || 0) + 1);
    byStatus.set(event.status, (byStatus.get(event.status) || 0) + 1);
  }

  const heat = [...byCity.values()].map(item => ({
    ...item,
    confidence: Number((item.confidence / item.count).toFixed(2)),
    intensity: Math.min(1, Number((item.impact / 100).toFixed(2)))
  }));

  return {
    totals: {
      events: events.length,
      countries: byCountry.size,
      cities: byCity.size,
      verified: events.filter(event => event.status === "verified").length,
      disputed: events.filter(event => event.status === "disputed").length
    },
    heat,
    top,
    byType: Object.fromEntries([...byType.entries()].sort()),
    byStatus: Object.fromEntries([...byStatus.entries()].sort())
  };
}

function detectRiskFlags(payload) {
  const text = [
    payload.title,
    payload.summary,
    payload.location,
    payload.sourceUrl,
    payload.notes
  ].map(normalizeText).join(" ").toLowerCase();

  const flags = [];
  const checks = [
    ["child_safety_review", ["child", "minor", "children", "未成年", "儿童", "child abuse", "csam"]],
    ["graphic_media_review", ["blood", "gore", "corpse", "血腥", "尸体", "恐怖画面"]],
    ["personal_data_review", ["id card", "passport", "phone", "address", "身份证", "手机号", "住址"]],
    ["ongoing_threat_review", ["ongoing", "now", "active", "正在发生", "正在进行"]],
    ["defamation_review", ["accuse", "suspect name", "指控", "实名举报", "姓名"]]
  ];

  for (const [flag, words] of checks) {
    if (words.some(word => text.includes(word))) flags.push(flag);
  }

  if (!payload.sourceUrl && !payload.sourceName) flags.push("missing_public_source");
  return [...new Set(flags)];
}

function validateSubmission(payload) {
  const errors = {};
  const title = normalizeText(payload.title);
  const summary = normalizeText(payload.summary);
  const countryCode = normalizeText(payload.countryCode).toUpperCase();
  const occurredAt = normalizeText(payload.occurredAt);

  if (title.length < 8) errors.title = "标题至少需要 8 个字符。";
  if (summary.length < 30) errors.summary = "摘要至少需要 30 个字符。";
  if (!countryCode || countryCode.length < 2) errors.countryCode = "请选择国家或地区。";
  if (!occurredAt) errors.occurredAt = "请选择发生日期。";

  const location = normalizeText(payload.location);
  if (location.length < 2) errors.location = "请填写城市名称（至少 2 个字符）。";

  const sourceUrl = normalizeText(payload.sourceUrl);
  if (sourceUrl && !/^https?:\/\/.+/i.test(sourceUrl)) {
    errors.sourceUrl = "来源链接必须以 http:// 或 https:// 开头。";
  }

  return {
    ok: Object.keys(errors).length === 0,
    errors
  };
}

function createSubmission(payload, req) {
  const submissions = readJson("submissions.json", []);
  const now = new Date().toISOString();
  const queryCode = crypto.randomBytes(6).toString("hex").toUpperCase();
  const ip = req.socket.remoteAddress || "local";
  const ipHash = crypto.createHash("sha256").update(`${ip}:${now.slice(0, 10)}`).digest("hex").slice(0, 16);
  const riskFlags = detectRiskFlags(payload);
  const submission = {
    id: `SUB-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
    queryCode,
    type: normalizeText(payload.type) || "new-event",
    title: normalizeText(payload.title),
    summary: normalizeText(payload.summary),
    countryCode: normalizeText(payload.countryCode).toUpperCase(),
    location: normalizeText(payload.location),
    occurredAt: normalizeText(payload.occurredAt),
    sourceName: normalizeText(payload.sourceName),
    sourceUrl: normalizeText(payload.sourceUrl),
    contact: normalizeText(payload.contact) ? "encrypted-local-placeholder" : "",
    riskFlags,
    moderationStatus: riskFlags.includes("child_safety_review") ? "escalated" : "quarantined",
    publicDecision: "not-public",
    ipHashEphemeral: ipHash,
    createdAt: now,
    updatedAt: now
  };

  submissions.unshift(submission);
  writeJson("submissions.json", submissions);

  return submission;
}

function requireAdmin(req, res) {
  const token = req.headers["x-admin-token"];
  if (!ADMIN_TOKEN || token !== ADMIN_TOKEN) {
    sendJson(res, 401, {
      error: "admin_token_required",
      message: "Admin endpoints require a valid x-admin-token header."
    });
    return false;
  }
  return true;
}

function reviewSubmission(id, payload) {
  const submissions = readJson("submissions.json", []);
  const index = submissions.findIndex(item => item.id === id);
  if (index === -1) return null;

  const now = new Date().toISOString();
  const decision = normalizeText(payload.decision);
  if (!["accept", "reject", "escalate", "request-info"].includes(decision)) {
    const err = new Error("Invalid review decision");
    err.statusCode = 400;
    throw err;
  }

  submissions[index] = {
    ...submissions[index],
    moderationStatus: decision === "accept" ? "accepted" : decision,
    publicDecision: decision === "accept" ? "eligible-for-publication" : "not-public",
    reviewerNote: normalizeText(payload.note),
    updatedAt: now
  };

  writeJson("submissions.json", submissions);
  return submissions[index];
}

function createEventFromSubmission(id, payload) {
  const submissions = readJson("submissions.json", []);
  const submission = submissions.find(item => item.id === id);
  if (!submission) return null;
  if (submission.moderationStatus !== "accepted") {
    const err = new Error("Submission must be accepted before publication");
    err.statusCode = 409;
    throw err;
  }

  const events = readJson("events.json", []);
  const countries = readJson("countries.json", []);
  const countryByCode = new Map(countries.map(country => [country.code, country]));
  const now = new Date().toISOString();
  const cityName = normalizeText(payload.city) || submission.location;
  const regionName = normalizeText(payload.region) || "";
  const geocoded =
    resolveCityCoordinates(submission.countryCode, cityName, regionName) || null;
  const draft = {
    id: `EVT-${Date.now().toString(36).toUpperCase()}`,
    title: normalizeText(payload.title) || submission.title,
    summary: normalizeText(payload.summary) || submission.summary,
    type: normalizeText(payload.type) || "civilian-harm",
    status: normalizeText(payload.status) || "pending-public",
    occurredAt: submission.occurredAt,
    countryCode: submission.countryCode,
    region: geocoded?.region || regionName || submission.location,
    city: geocoded?.city || cityName,
    lat: Number(payload.lat) || geocoded?.lat || 0,
    lon: Number(payload.lon) || geocoded?.lon || 0,
    locationPrecision: geocoded ? "city" : "city-approx",
    humanImpactIndex: Number(payload.humanImpactIndex) || 20,
    confidenceScore: Number(payload.confidenceScore) || 0.55,
    sourceCount: submission.sourceUrl ? 1 : 0,
    casualtiesMin: 0,
    casualtiesMax: Number(payload.casualtiesMax) || 0,
    injuriesMin: 0,
    injuriesMax: Number(payload.injuriesMax) || 0,
    sensitive: true,
    tags: ["user-submission", "needs-source-review"],
    sources: submission.sourceUrl ? [{
      name: submission.sourceName || "用户提交来源",
      type: "user-supplied-link",
      url: submission.sourceUrl,
      tier: "C",
      language: "unknown"
    }] : [],
    createdAt: now,
    updatedAt: now
  };
  const event = enrichEventLocation(draft, countryByCode);

  events.unshift(event);
  writeJson("events.json", events);
  return publicEvent(event);
}

function serveStatic(req, res, pathname) {
  const safePath = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.normalize(path.join(PUBLIC_DIR, safePath));

  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendText(res, 403, "Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      sendText(res, 404, "Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "content-type": MIME_TYPES[ext] || "application/octet-stream",
      "cache-control": "no-store"
    });
    res.end(data);
  });
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;

  if (pathname === "/health") {
    sendJson(res, 200, {
      ok: true,
      service: "global-harm-observatory-mvp",
      time: new Date().toISOString()
    });
    return;
  }

  if (req.method === "GET" && pathname === "/api/countries") {
    const countries = readJson("countries.json", []);
    const events = getEvents(Object.fromEntries(url.searchParams));
    const counts = new Map();
    for (const event of events) counts.set(event.countryCode, (counts.get(event.countryCode) || 0) + 1);
    sendJson(res, 200, countries.map(country => ({
      ...country,
      eventCount: counts.get(country.code) || 0
    })));
    return;
  }

  if (req.method === "GET" && pathname === "/api/events") {
    sendJson(res, 200, getEvents(Object.fromEntries(url.searchParams)));
    return;
  }

  if (req.method === "GET" && pathname.startsWith("/api/events/")) {
    const id = decodeURIComponent(pathname.replace("/api/events/", ""));
    const event = getEvents({}).find(item => item.id === id);
    if (!event) {
      sendJson(res, 404, { error: "event_not_found" });
      return;
    }
    sendJson(res, 200, event);
    return;
  }

  if (req.method === "GET" && pathname === "/api/analytics") {
    const events = getEvents(Object.fromEntries(url.searchParams));
    sendJson(res, 200, calculateAnalytics(events));
    return;
  }

  if (req.method === "POST" && pathname === "/api/submissions") {
    if (!PUBLIC_SUBMISSIONS) {
      sendJson(res, 403, {
        error: "submissions_disabled",
        message: "公开提交已关闭。请联系管理员。"
      });
      return;
    }
    const payload = await parseBody(req);
    const validation = validateSubmission(payload);
    if (!validation.ok) {
      sendJson(res, 400, {
        error: "validation_failed",
        fields: validation.errors
      });
      return;
    }
    const submission = createSubmission(payload, req);
    sendJson(res, 201, {
      id: submission.id,
      queryCode: submission.queryCode,
      moderationStatus: submission.moderationStatus,
      riskFlags: submission.riskFlags
    });
    return;
  }

  if (req.method === "GET" && pathname === "/api/submissions") {
    if (!requireAdmin(req, res)) return;
    const submissions = readJson("submissions.json", []);
    sendJson(res, 200, submissions);
    return;
  }

  const reviewMatch = pathname.match(/^\/api\/submissions\/([^/]+)\/review$/);
  if (reviewMatch && req.method === "PATCH") {
    if (!requireAdmin(req, res)) return;
    const payload = await parseBody(req);
    const updated = reviewSubmission(decodeURIComponent(reviewMatch[1]), payload);
    if (!updated) {
      sendJson(res, 404, { error: "submission_not_found" });
      return;
    }
    sendJson(res, 200, updated);
    return;
  }

  const publishMatch = pathname.match(/^\/api\/submissions\/([^/]+)\/publish$/);
  if (publishMatch && req.method === "POST") {
    if (!requireAdmin(req, res)) return;
    const payload = await parseBody(req);
    const event = createEventFromSubmission(decodeURIComponent(publishMatch[1]), payload);
    if (!event) {
      sendJson(res, 404, { error: "submission_not_found" });
      return;
    }
    sendJson(res, 201, event);
    return;
  }

  sendJson(res, 404, { error: "api_not_found" });
}

function handleSiteRoutes(req, res, pathname) {
  if (req.method !== "GET") return false;
  if (pathname === "/about" || pathname === "/about/") {
    serveStatic(req, res, "/about.html");
    return true;
  }
  if (/^\/events\/[^/]+\/?$/.test(pathname)) {
    serveStatic(req, res, "/event.html");
    return true;
  }
  if (/^\/country\/[^/]+\/?$/.test(pathname)) {
    serveStatic(req, res, "/country.html");
    return true;
  }
  if (pathname === "/pricing" || pathname === "/pricing/") {
    serveStatic(req, res, "/pricing.html");
    return true;
  }
  if (pathname === "/api" || pathname === "/api/") {
    serveStatic(req, res, "/api.html");
    return true;
  }
  return false;
}

function createApp() {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    try {
      if (url.pathname === "/health" || url.pathname.startsWith("/api/")) {
        await handleApi(req, res, url);
        return;
      }
      if (handleSiteRoutes(req, res, url.pathname)) return;
      serveStatic(req, res, url.pathname);
    } catch (error) {
      sendJson(res, error.statusCode || 500, {
        error: "server_error",
        message: error.message
      });
    }
  });
}

module.exports = {
  createApp,
  calculateAnalytics,
  detectRiskFlags,
  validateSubmission,
  enrichEventLocation,
  resolveCityCoordinates
};
