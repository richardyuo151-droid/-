const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { URL } = require("node:url");

const PORT = Number(process.env.PORT || 7860);
const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = path.join(__dirname, "data");
const OPPORTUNITIES_FILE = path.join(DATA_DIR, "opportunities.json");

const sources = [
  {
    id: "douyin_new",
    label: "抖音热点榜",
    url: "https://api-hot.imsyy.top/douyin_new/new",
    weight: 1.4,
    type: "dailyhot"
  },
  {
    id: "douyin",
    label: "抖音热点榜备用",
    url: "https://api-hot.imsyy.top/douyin/new",
    weight: 1.3,
    type: "dailyhot"
  },
  {
    id: "nxux_douyin",
    label: "今日热榜抖音",
    url: "https://hot.nxux.cn/hot?type=douyin",
    weight: 1.25,
    type: "nxux"
  },
  {
    id: "xpaihang_douyin",
    label: "X排行抖音",
    url: "https://www.xpaihang.com/platform/douyin",
    weight: 1.2,
    type: "xpaihang"
  },
  {
    id: "weibo",
    label: "微博热搜",
    url: "https://api-hot.imsyy.top/weibo/new",
    weight: 0.85,
    type: "dailyhot"
  },
  {
    id: "baidu",
    label: "百度热搜",
    url: "https://api-hot.imsyy.top/baidu/new",
    weight: 0.7,
    type: "dailyhot"
  },
  {
    id: "toutiao",
    label: "头条热榜",
    url: "https://api-hot.imsyy.top/toutiao/new",
    weight: 0.75,
    type: "dailyhot"
  }
];

const targetKeywords = [
  "骗局", "诈骗", "反诈", "灰产", "割韭菜", "副业", "兼职", "项目", "赚钱",
  "商业", "付费", "涨价", "会员", "平台", "流量", "热搜", "爆款", "算法",
  "信息差", "认知", "普通人", "改命", "命运", "玄学", "风水", "贵人",
  "职场", "潜规则", "人情世故", "规则", "焦虑", "收割", "谣言", "隐私",
  "AI", "豆包", "套路", "黄牛", "拍卖", "价格", "暴富", "翻身", "走红",
  "婚姻", "生育", "女性", "差价", "消费", "住房", "投资", "选择", "父亲"
];

const riskyKeywords = [
  "死亡", "遇难", "爆炸", "地震", "火灾", "坠机", "事故", "伤亡", "自杀",
  "命案", "遗体", "葬礼", "灾区"
];

let hotCache = { expiresAt: 0, payload: null };

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  res.end(body);
}

function sendText(res, status, text, type = "text/plain; charset=utf-8") {
  res.writeHead(status, { "content-type": type });
  res.end(text);
}

function ensureDataStore() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(OPPORTUNITIES_FILE)) {
    fs.writeFileSync(OPPORTUNITIES_FILE, "[]\n", "utf8");
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

function normalizeNumber(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return 0;
  const text = value.trim();
  if (!text) return 0;
  const match = text.match(/([\d.]+)/);
  if (!match) return 0;
  const base = Number(match[1]);
  if (!Number.isFinite(base)) return 0;
  if (text.includes("亿")) return Math.round(base * 100000000);
  if (text.includes("万")) return Math.round(base * 10000);
  return Math.round(base);
}

function getMetric(item) {
  return normalizeNumber(
    item.hot ||
    item.hotValue ||
    item.index ||
    item.view ||
    item.score ||
    item.data?.hot ||
    item.data?.view ||
    item.desc
  );
}

function decodeHtml(text) {
  return String(text || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, "\"")
    .replace(/&#039;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function stripTags(text) {
  return decodeHtml(String(text || "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " "));
}

function parseNxux(html) {
  const rows = [...html.matchAll(/<tr class="hot-title">([\s\S]*?)<\/tr>/g)];
  return rows.map((row, index) => {
    const block = row[1];
    const linkMatch = block.match(/<a\s+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
    const cells = [...block.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((match) => stripTags(match[1]));
    return {
      title: stripTags(linkMatch?.[2] || cells[1] || ""),
      url: decodeHtml(linkMatch?.[1] || ""),
      hot: cells[2] || "",
      rank: index + 1
    };
  }).filter((item) => item.title);
}

function parseXpaihang(html) {
  const regex = /<a href="(https:\/\/www\.douyin\.com\/search\/[^"]+)"[^>]*>[\s\S]*?<span[^>]*>(\d+)<\/span>[\s\S]*?<span[^>]*line-clamp-1[^>]*>([\s\S]*?)<\/span>[\s\S]*?<span[^>]*whitespace-nowrap[^>]*>([\s\S]*?)<\/span>/g;
  const rows = [...html.matchAll(regex)];
  return rows.map((row) => ({
    title: stripTags(row[3]),
    url: decodeHtml(row[1]),
    hot: stripTags(row[4]),
    rank: Number(row[2]) || 0
  })).filter((item) => item.title);
}

function hitWords(title, words) {
  const normalized = String(title || "").toLowerCase();
  return words.filter((word) => normalized.includes(String(word).toLowerCase()));
}

function classify(title) {
  const groups = [
    { name: "骗局/反诈", words: ["骗局", "诈骗", "反诈", "套路", "灰产", "割韭菜", "刷单"] },
    { name: "商业/付费", words: ["商业", "付费", "会员", "涨价", "价格", "拍卖", "黄牛", "平台"] },
    { name: "流量/传播", words: ["流量", "热搜", "爆款", "算法", "谣言", "传播", "回应", "争议"] },
    { name: "认知/命运", words: ["认知", "普通人", "改命", "命运", "玄学", "风水", "贵人", "阶层"] },
    { name: "职场/社会", words: ["职场", "潜规则", "规则", "人情世故", "工资", "裁员", "老板"] },
    { name: "AI/隐私", words: ["AI", "豆包", "隐私", "数据", "泄露", "模型"] },
    { name: "社会争议", words: ["婚姻", "生育", "女性", "父亲", "住房", "投资", "选择", "差价", "走红"] }
  ];
  const matched = groups.filter((group) => hitWords(title, group.words).length > 0);
  return matched.map((group) => group.name);
}

function scoreItem(item, source, rank) {
  const title = item.title || item.name || item.word || "未命名热点";
  const hits = hitWords(title, targetKeywords);
  const riskyHits = hitWords(title, riskyKeywords);
  const metric = getMetric(item);
  const rankScore = Math.max(0, 42 - rank * 1.4);
  const keywordScore = hits.length * 16;
  const metricScore = metric ? Math.min(22, Math.log10(metric + 10) * 4) : 6;
  const sourceScore = 10 * source.weight;
  const riskPenalty = riskyHits.length ? 45 : 0;
  let score = rankScore + keywordScore + metricScore + sourceScore - riskPenalty;
  if (!hits.length && !classify(title).length) {
    score *= 0.52;
  }
  if (hits.length || classify(title).length) {
    score += 8;
  }
  score = Math.max(0, Math.round(score));
  return {
    score,
    hits,
    risk: riskyHits,
    categories: classify(title),
    metric
  };
}

function normalizeItem(item, source, rank) {
  const title = item.title || item.name || item.word || item.keyword || "未命名热点";
  const scored = scoreItem(item, source, rank);
  const url = item.url || item.mobileUrl || item.link || "";
  const douyinSearch = `https://www.douyin.com/search/${encodeURIComponent(title)}`;
  return {
    id: `${source.id}-${rank}-${Buffer.from(title).toString("base64").slice(0, 18)}`,
    title,
    rank,
    sourceId: source.id,
    sourceLabel: source.label,
    score: scored.score,
    hits: scored.hits,
    risk: scored.risk,
    categories: scored.categories,
    metric: scored.metric,
    url,
    douyinSearch,
    raw: {
      desc: item.desc || item.digest || "",
      pic: item.pic || item.cover || ""
    }
  };
}

async function fetchSource(source) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 9000);
  try {
    const response = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        "user-agent": "douyin-hot-monitor/0.1"
      }
    });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    const contentType = response.headers.get("content-type") || "";
    let list = [];
    let updateTime = new Date().toISOString();
    let type = "";
    if (source.type === "nxux" || source.type === "xpaihang" || contentType.includes("text/html")) {
      const html = await response.text();
      list = source.type === "xpaihang" ? parseXpaihang(html) : parseNxux(html);
      type = "HTML解析";
      const timeMatch = html.match(/(\d+月\d+日\s+\d+:\d+)/);
      if (timeMatch) updateTime = timeMatch[1];
    } else {
      const payload = await response.json();
      list = Array.isArray(payload.data) ? payload.data : [];
      updateTime = payload.updateTime || updateTime;
      type = payload.type || "";
    }
    return {
      ok: true,
      source: source.id,
      label: source.label,
      updateTime,
      type,
      total: list.length,
      items: list.slice(0, 60).map((item, index) => normalizeItem(item, source, index + 1))
    };
  } catch (error) {
    return {
      ok: false,
      source: source.id,
      label: source.label,
      error: error.message,
      items: []
    };
  } finally {
    clearTimeout(timeout);
  }
}

async function getHotData(force = false) {
  const now = Date.now();
  if (!force && hotCache.payload && hotCache.expiresAt > now) {
    return { ...hotCache.payload, cached: true };
  }
  const results = await Promise.all(sources.map(fetchSource));
  const seen = new Map();
  for (const result of results) {
    for (const item of result.items) {
      const key = item.title.replace(/\s+/g, "").toLowerCase();
      const old = seen.get(key);
      if (!old || item.score > old.score) {
        seen.set(key, item);
      } else {
        old.score += 8;
        old.sourceLabel = `${old.sourceLabel} / ${item.sourceLabel}`;
      }
    }
  }
  const items = [...seen.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 120);
  const payload = {
    generatedAt: new Date().toISOString(),
    cached: false,
    sources: results.map(({ ok, source, label, updateTime, total, error }) => ({
      ok, source, label, updateTime, total, error
    })),
    items
  };
  hotCache = { expiresAt: now + 1000 * 60 * 2, payload };
  return payload;
}

function readOpportunities() {
  ensureDataStore();
  try {
    return JSON.parse(fs.readFileSync(OPPORTUNITIES_FILE, "utf8"));
  } catch {
    return [];
  }
}

function writeOpportunities(items) {
  ensureDataStore();
  fs.writeFileSync(OPPORTUNITIES_FILE, `${JSON.stringify(items, null, 2)}\n`, "utf8");
}

function serveStatic(req, res, pathname) {
  const requested = pathname === "/" ? "/index.html" : pathname;
  const filePath = path.normalize(path.join(PUBLIC_DIR, requested));
  if (!filePath.startsWith(PUBLIC_DIR)) {
    sendText(res, 403, "Forbidden");
    return;
  }
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    sendText(res, 404, "Not found");
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  const types = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml"
  };
  res.writeHead(200, { "content-type": types[ext] || "application/octet-stream" });
  fs.createReadStream(filePath).pipe(res);
}

async function route(req, res) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  if (url.pathname === "/api/hot") {
    const force = url.searchParams.get("force") === "1";
    sendJson(res, 200, await getHotData(force));
    return;
  }
  if (url.pathname === "/api/opportunities" && req.method === "GET") {
    sendJson(res, 200, { items: readOpportunities() });
    return;
  }
  if (url.pathname === "/api/opportunities" && req.method === "POST") {
    const body = JSON.parse(await readBody(req) || "{}");
    const items = readOpportunities();
    const item = {
      id: body.id || `${Date.now()}`,
      title: String(body.title || "").slice(0, 200),
      comment: String(body.comment || "").slice(0, 1000),
      url: String(body.url || "").slice(0, 1000),
      source: String(body.source || "").slice(0, 120),
      likes: Number(body.likes || 0),
      status: body.status || "待评论",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    items.unshift(item);
    writeOpportunities(items.slice(0, 300));
    sendJson(res, 200, { item });
    return;
  }
  if (url.pathname.startsWith("/api/opportunities/") && req.method === "PATCH") {
    const id = decodeURIComponent(url.pathname.split("/").pop());
    const body = JSON.parse(await readBody(req) || "{}");
    const items = readOpportunities();
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) {
      sendJson(res, 404, { error: "Not found" });
      return;
    }
    items[index] = {
      ...items[index],
      ...body,
      updatedAt: new Date().toISOString()
    };
    writeOpportunities(items);
    sendJson(res, 200, { item: items[index] });
    return;
  }
  if (url.pathname.startsWith("/api/opportunities/") && req.method === "DELETE") {
    const id = decodeURIComponent(url.pathname.split("/").pop());
    writeOpportunities(readOpportunities().filter((item) => item.id !== id));
    sendJson(res, 200, { ok: true });
    return;
  }
  serveStatic(req, res, url.pathname);
}

const server = http.createServer((req, res) => {
  route(req, res).catch((error) => {
    sendJson(res, 500, { error: error.message });
  });
});

server.listen(PORT, () => {
  console.log(`Douyin hot monitor running at http://localhost:${PORT}`);
});
