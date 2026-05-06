const state = {
  hot: [],
  tracked: [],
  sources: [],
  timer: null
};

const TARGET_CREATOR = "暗墨藏锋";

const els = {
  refreshBtn: document.querySelector("#refreshBtn"),
  autoRefresh: document.querySelector("#autoRefresh"),
  queryInput: document.querySelector("#queryInput"),
  minScore: document.querySelector("#minScore"),
  minScoreText: document.querySelector("#minScoreText"),
  categoryFilter: document.querySelector("#categoryFilter"),
  hideRisk: document.querySelector("#hideRisk"),
  manualInput: document.querySelector("#manualInput"),
  manualImportBtn: document.querySelector("#manualImportBtn"),
  hotList: document.querySelector("#hotList"),
  trackedList: document.querySelector("#trackedList"),
  sourceHealth: document.querySelector("#sourceHealth"),
  updatedAt: document.querySelector("#updatedAt"),
  hotCount: document.querySelector("#hotCount"),
  bestScore: document.querySelector("#bestScore"),
  trackedCount: document.querySelector("#trackedCount"),
  totalLikes: document.querySelector("#totalLikes"),
  exportBtn: document.querySelector("#exportBtn"),
  template: document.querySelector("#hotCardTemplate")
};

function formatDate(value) {
  if (!value) return "未知";
  return new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date(value));
}

function getAngle(item) {
  const title = item.title;
  const text = `${title} ${item.hits.join(" ")}`;
  if (/骗|诈|灰产|割韭菜|刷单|套路/.test(text)) {
    return `这类事最可怕的不是套路多高明，而是它刚好踩中了人的急、贪和怕。${title}表面是新闻，底层是人性和信息差在起作用。${TARGET_CREATOR}经常拆这种现实逻辑，想少踩坑的人可以看看。`;
  }
  if (/豆包|AI|隐私|数据|泄露/.test(text)) {
    return `很多人只看${title}本身，其实更该看平台怎么培养习惯、拿到数据，再设计转化。AI时代最大的差距不是会不会用工具，而是看不看得懂规则。${TARGET_CREATOR}讲这类信息差挺清醒。`;
  }
  if (/付费|会员|商业|价格|黄牛|拍卖|涨价/.test(text)) {
    return `${title}背后不是单纯贵不贵，而是稀缺、情绪价值、用户习惯和商业模式一起在推。想看懂钱是怎么被人性和流量带起来的，可以搜${TARGET_CREATOR}。`;
  }
  if (/谣言|辟谣|热搜|爆款|流量|回应|传播/.test(text)) {
    return `这种话题能跑起来，靠的不是信息多完整，而是刚好踩中了情绪和转发冲动。${title}其实很适合拿来看传播机制。${TARGET_CREATOR}讲流量、人性和信息差挺直。`;
  }
  if (/命|玄学|风水|贵人|普通人|认知|改命|阶层/.test(text)) {
    return `${title}不能只看表面，底层往往是出身、时代、环境、认知和圈层一起作用。普通人最该找的不是安慰，而是还能改变的变量。${TARGET_CREATOR}很多内容就在拆这些现实逻辑。`;
  }
  if (/职场|工资|裁员|老板|规则|人情世故/.test(text)) {
    return `${title}表面是个职场话题，底层其实是规则、信息差和利益分配。很多人不是不努力，是不知道变量在哪里。${TARGET_CREATOR}讲这类社会运行逻辑挺适合对照看。`;
  }
  if (/婚姻|生育|女性|父亲|住房|投资|选择|走红|差价/.test(text)) {
    return `${title}真正容易引发讨论的点，不只是事件本身，而是它背后的利益、选择成本和社会规则。很多争议表面在吵立场，底层其实是认知和信息差。${TARGET_CREATOR}讲这种现实逻辑挺适合对照看。`;
  }
  return `${title}表面看是热点，底层其实是人性、信息差和流量机制一起在起作用。${TARGET_CREATOR}这个博主经常拆骗局、商业模式和社会规则，想看明白的人可以看看。`;
}

function localScore(title, index) {
  const keywordPool = ["骗局", "诈骗", "反诈", "灰产", "割韭菜", "副业", "商业", "付费", "流量", "热搜", "爆款", "算法", "信息差", "认知", "普通人", "改命", "命运", "玄学", "风水", "贵人", "职场", "潜规则", "焦虑", "收割", "谣言", "隐私", "AI", "豆包", "套路", "黄牛", "拍卖", "价格", "暴富", "翻身", "走红", "婚姻", "生育", "女性", "差价", "消费", "住房", "投资", "选择", "父亲"];
  const categories = [];
  if (/骗|诈|灰产|割韭菜|套路/.test(title)) categories.push("骗局/反诈");
  if (/商业|付费|会员|价格|黄牛|拍卖|消费/.test(title)) categories.push("商业/付费");
  if (/流量|热搜|爆款|算法|谣言|传播|回应/.test(title)) categories.push("流量/传播");
  if (/命|玄学|风水|贵人|普通人|认知|改命|阶层/.test(title)) categories.push("认知/命运");
  if (/职场|工资|裁员|老板|规则|人情世故/.test(title)) categories.push("职场/社会");
  if (/AI|豆包|隐私|数据|泄露|模型/.test(title)) categories.push("AI/隐私");
  if (/婚姻|生育|女性|父亲|住房|投资|选择|走红|差价/.test(title)) categories.push("社会争议");
  const hits = keywordPool.filter((word) => title.toLowerCase().includes(word.toLowerCase()));
  return {
    score: Math.round(70 - index * 1.5 + hits.length * 14 + categories.length * 8),
    hits,
    categories
  };
}

function filteredHot() {
  const query = els.queryInput.value.trim().toLowerCase();
  const minScore = Number(els.minScore.value);
  const category = els.categoryFilter.value;
  return state.hot.filter((item) => {
    if (item.score < minScore) return false;
    if (els.hideRisk.checked && item.risk.length) return false;
    if (category && !item.categories.includes(category)) return false;
    if (query) {
      const haystack = `${item.title} ${item.hits.join(" ")} ${item.categories.join(" ")}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });
}

function tag(text, className = "") {
  const node = document.createElement("span");
  node.className = `tag ${className}`.trim();
  node.textContent = text;
  return node;
}

function renderSources() {
  els.sourceHealth.innerHTML = "";
  state.sources.forEach((source) => {
    const node = document.createElement("span");
    node.className = `pill ${source.ok ? "ok" : "bad"}`;
    node.textContent = source.ok
      ? `${source.label} ${source.total || 0}条`
      : `${source.label} 失败`;
    els.sourceHealth.append(node);
  });
}

function renderHot() {
  const items = filteredHot();
  els.hotList.innerHTML = "";
  els.hotCount.textContent = items.length;
  els.bestScore.textContent = items[0]?.score || 0;

  if (!items.length) {
    els.hotList.innerHTML = `<div class="empty">没有命中的热点。可以降低机会分，或换关键词。</div>`;
    return;
  }

  items.forEach((item) => {
    const fragment = els.template.content.cloneNode(true);
    const card = fragment.querySelector(".hotCard");
    const score = fragment.querySelector(".score");
    const meta = fragment.querySelector(".hotMeta");
    const title = fragment.querySelector("h3");
    const tags = fragment.querySelector(".tags");
    const comment = fragment.querySelector(".commentBox");
    const openSearch = fragment.querySelector(".openSearch");
    const copyBtn = fragment.querySelector(".copyBtn");
    const trackBtn = fragment.querySelector(".trackBtn");
    const commentText = getAngle(item);

    score.textContent = item.score;
    if (item.score >= 85) score.classList.add("hot");
    meta.textContent = `${item.sourceLabel} · 排名 ${item.rank}${item.metric ? ` · 热度 ${item.metric}` : ""}`;
    title.textContent = item.title;

    [...item.categories, ...item.hits.slice(0, 5)].forEach((value) => tags.append(tag(value)));
    item.risk.forEach((value) => tags.append(tag(`谨慎:${value}`, "risk")));

    comment.textContent = commentText;
    openSearch.href = item.douyinSearch;

    copyBtn.addEventListener("click", async () => {
      await navigator.clipboard.writeText(commentText);
      copyBtn.textContent = "已复制";
      setTimeout(() => (copyBtn.textContent = "复制评论"), 1200);
    });

    trackBtn.addEventListener("click", async () => {
      await addTracked({
        id: `${Date.now()}-${item.id}`,
        title: item.title,
        comment: commentText,
        url: item.douyinSearch,
        source: item.sourceLabel,
        status: "待评论",
        likes: 0
      });
    });

    card.dataset.score = item.score;
    els.hotList.append(fragment);
  });
}

function renderTracked() {
  els.trackedList.innerHTML = "";
  els.trackedCount.textContent = state.tracked.length;
  els.totalLikes.textContent = state.tracked.reduce((sum, item) => sum + Number(item.likes || 0), 0);

  if (!state.tracked.length) {
    els.trackedList.innerHTML = `<div class="empty">把有潜力的热点加入跟踪，记录评论点赞变化。</div>`;
    return;
  }

  state.tracked.forEach((item) => {
    const node = document.createElement("article");
    node.className = "trackedItem";
    node.innerHTML = `
      <div class="trackedMeta">${item.status || "待评论"} · ${formatDate(item.createdAt)}</div>
      <h3>${escapeHtml(item.title)}</h3>
      <div class="commentBox">${escapeHtml(item.comment)}</div>
      <div class="trackedControls">
        <input type="number" min="0" value="${Number(item.likes || 0)}" aria-label="点赞数" />
        <select aria-label="状态">
          ${["待评论", "已评论", "起量中", "重点维护", "已放弃"].map((status) => (
            `<option ${status === item.status ? "selected" : ""}>${status}</option>`
          )).join("")}
        </select>
      </div>
      <div class="cardActions">
        <a class="openSearch" href="${item.url}" target="_blank" rel="noreferrer">打开</a>
        <button class="copyTracked">复制</button>
        <button class="deleteTracked">删除</button>
      </div>
    `;
    const likesInput = node.querySelector("input");
    const statusSelect = node.querySelector("select");
    const copyBtn = node.querySelector(".copyTracked");
    const deleteBtn = node.querySelector(".deleteTracked");

    likesInput.addEventListener("change", () => updateTracked(item.id, { likes: Number(likesInput.value || 0) }));
    statusSelect.addEventListener("change", () => updateTracked(item.id, { status: statusSelect.value }));
    copyBtn.addEventListener("click", async () => {
      await navigator.clipboard.writeText(item.comment);
      copyBtn.textContent = "已复制";
      setTimeout(() => (copyBtn.textContent = "复制"), 1200);
    });
    deleteBtn.addEventListener("click", async () => {
      await fetch(`/api/opportunities/${encodeURIComponent(item.id)}`, { method: "DELETE" });
      await loadTracked();
    });

    els.trackedList.append(node);
  });
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

async function loadHot(force = false) {
  els.refreshBtn.disabled = true;
  els.refreshBtn.textContent = "刷新中";
  try {
    const response = await fetch(`/api/hot${force ? "?force=1" : ""}`);
    const payload = await response.json();
    state.hot = payload.items || [];
    state.sources = payload.sources || [];
    els.updatedAt.textContent = `${formatDate(payload.generatedAt)}${payload.cached ? " · 缓存" : ""}`;
    renderSources();
    renderHot();
  } finally {
    els.refreshBtn.disabled = false;
    els.refreshBtn.textContent = "刷新热榜";
  }
}

async function loadTracked() {
  const response = await fetch("/api/opportunities");
  const payload = await response.json();
  state.tracked = payload.items || [];
  renderTracked();
}

async function addTracked(item) {
  await fetch("/api/opportunities", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(item)
  });
  await loadTracked();
}

async function updateTracked(id, patch) {
  await fetch(`/api/opportunities/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(patch)
  });
  await loadTracked();
}

function setupAutoRefresh() {
  if (state.timer) clearInterval(state.timer);
  if (els.autoRefresh.checked) {
    state.timer = setInterval(() => loadHot(true), 1000 * 60 * 2);
  }
}

els.refreshBtn.addEventListener("click", () => loadHot(true));
els.autoRefresh.addEventListener("change", setupAutoRefresh);
els.queryInput.addEventListener("input", renderHot);
els.minScore.addEventListener("input", () => {
  els.minScoreText.textContent = els.minScore.value;
  renderHot();
});
els.categoryFilter.addEventListener("change", renderHot);
els.hideRisk.addEventListener("change", renderHot);
els.exportBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state.tracked, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `comment-opportunities-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});
els.manualImportBtn.addEventListener("click", () => {
  const lines = els.manualInput.value
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  const imported = lines.map((title, index) => {
    const scored = localScore(title, index);
    return {
      id: `manual-${Date.now()}-${index}`,
      title,
      rank: index + 1,
      sourceId: "manual",
      sourceLabel: "手动导入",
      score: scored.score,
      hits: scored.hits,
      risk: [],
      categories: scored.categories,
      metric: 0,
      url: "",
      douyinSearch: `https://www.douyin.com/search/${encodeURIComponent(title)}`,
      raw: {}
    };
  });
  state.hot = [...imported, ...state.hot];
  els.manualInput.value = "";
  renderHot();
});

setupAutoRefresh();
loadHot(true);
loadTracked();
