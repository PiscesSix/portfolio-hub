const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const TOKEN_KEY = "hub_token", USER_KEY = "hub_user";
let CFG = null, REG = null, STATUS = null;

const api = async (url, opt) => { const r = await fetch(url, opt); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.detail || r.statusText); return j; };
const session = () => { try { const t = localStorage.getItem(TOKEN_KEY); const u = JSON.parse(localStorage.getItem(USER_KEY) || "null"); if (t && u && u.exp * 1000 > Date.now()) return { t, u }; } catch {} return null; };
const save = (res) => { const p = JSON.parse(atob(res.access_token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); localStorage.setItem(TOKEN_KEY, res.access_token); localStorage.setItem(USER_KEY, JSON.stringify({ ...res.user, exp: p.exp })); };
const logout = () => { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); renderWho(); route(); };

function renderWho() {
  const s = session(), el = $("#who");
  el.innerHTML = s ? `<span>Xin chào, <b>${esc(s.u.display_name)}</b></span><button class="btn" id="out">Đăng xuất</button>` : `<a class="btn primary" href="#/dang-nhap">Đăng nhập</a>`;
  $("#out")?.addEventListener("click", logout);
}

function stateLabel(st) {
  const s = STATUS?.projects?.[st];
  if (!s) return `<span class="st"><span class="dot"></span>đang kiểm tra…</span>`;
  const t = { up: `hoạt động${s.latency_ms ? ` · ${s.latency_ms} ms` : ""}`, waking: "đang khởi động (gói free ngủ khi không dùng)", down: "không phản hồi", degraded: "lỗi", unconfigured: "chưa triển khai" }[s.state] || s.state;
  return `<span class="st ${s.state}"><span class="dot"></span>${t}</span>`;
}

function openUrl(p) {
  if (!p.app_url) return "#/du-an";
  const s = session();
  return s && p.sso ? `${p.app_url}/#hub_token=${encodeURIComponent(s.t)}` : p.app_url;
}

function card(p) {
  const links = [];
  if (p.app_url) links.push(`<a class="btn primary" data-open="${p.id}" href="${esc(openUrl(p))}" target="_blank" rel="noopener">Mở ứng dụng</a>`);
  if (p.api_docs) links.push(`<a class="btn" href="${esc(p.api_docs)}" target="_blank" rel="noopener">API docs</a>`);
  (p.extra || []).forEach(e => links.push(`<a class="btn" href="${esc(e.url)}" target="_blank" rel="noopener">${esc(e.label)}</a>`));
  links.push(`<a class="btn" href="${esc(p.repo)}" target="_blank" rel="noopener">GitHub</a>`);
  return `<article class="card" id="${p.id}">
    <div class="row" style="justify-content:space-between"><span class="no">DA${p.no}</span><span data-st="${p.id}">${stateLabel(p.id)}</span></div>
    <h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p>
    <dl class="meta"><dt>Loại</dt><dd>${esc(p.kind)}</dd><dt>Mô hình</dt><dd>${esc(p.model)}</dd><dt>CSDL</dt><dd>${esc(p.db)}</dd><dt>Triển khai</dt><dd>${esc(p.host)}</dd><dt>Đăng nhập chung</dt><dd>${p.sso ? "đã tích hợp" : "dùng tài khoản riêng (đang tích hợp)"}</dd></dl>
    <div class="row">${links.join("")}</div></article>`;
}

function refreshStatus(wake = false) {
  api("/api/status" + (wake ? "?wake=1" : "")).then(s => { STATUS = s; document.querySelectorAll("[data-st]").forEach(e => e.innerHTML = stateLabel(e.dataset.st)); const a = $("#authst"); if (a) a.textContent = ({ up: "hoạt động", waking: "đang khởi động", degraded: "lỗi", unconfigured: "chưa cấu hình" })[s.auth] || s.auth; }).catch(() => {});
}

const pages = {
  home() {
    const pr = REG.profile;
    return `<section class="hero"><span class="tag">${esc(pr.course)} · lớp ${esc(pr.class)}</span>
      <h1>${esc(pr.name)}</h1><p>${esc(pr.headline)}. ${esc(pr.about)}</p>
      <div class="row"><a class="btn primary" href="#/du-an">Xem 4 dự án</a><a class="btn" href="#/kien-truc">Kiến trúc hệ thống</a><a class="btn" href="${esc(pr.github)}" target="_blank" rel="noopener">GitHub</a></div></section>
      <h2>Bốn dự án</h2><div class="grid">${REG.projects.map(card).join("")}</div>
      <h2>Giảng viên hướng dẫn</h2><p>${esc(pr.advisor)}</p>`;
  },
  "du-an"() { return `<h2 style="margin-top:0">Các dự án và ứng dụng</h2><p style="color:var(--mute)">Mỗi dự án là một API học máy độc lập, có CSDL riêng, huấn luyện và triển khai riêng. Các ứng dụng trên Render miễn phí sẽ ngủ khi không có truy cập: lần mở đầu có thể chờ 30–60 giây.</p>
    <div class="row" style="margin-bottom:16px"><button class="btn" id="recheck">Kiểm tra lại trạng thái</button><span class="st">Dịch vụ đăng nhập: <b id="authst" style="margin-left:4px">…</b></span></div>
    <div class="grid">${REG.projects.map(card).join("")}</div>`; },
  "kien-truc"() { return archPage(); },
  "dang-nhap"(q) {
    const s = session(), ret = q.get("return");
    if (s && ret && validReturn(ret)) { location.replace(withToken(ret, s.t)); return "<p>Đang chuyển về ứng dụng…</p>"; }
    if (s) return `<div class="card" style="max-width:520px"><h3>Bạn đã đăng nhập</h3><p>Tài khoản <b>${esc(s.u.username)}</b> (${esc(s.u.display_name)}). Phiên hết hạn lúc ${new Date(s.u.exp * 1000).toLocaleString("vi-VN")}.</p><p>Một tài khoản dùng cho mọi dự án đã tích hợp đăng nhập chung.</p><div class="row"><a class="btn primary" href="#/du-an">Tới các dự án</a><button class="btn" id="out2">Đăng xuất</button></div></div>`;
    return `<h2 style="margin-top:0">Tài khoản chung</h2><div class="tabs"><button class="btn primary" data-tab="login">Đăng nhập</button><button class="btn" data-tab="register">Đăng ký</button></div>
      <form class="form" id="authForm" data-mode="login"><label>Tên đăng nhập<input name="username" autocomplete="username" required minlength="3" maxlength="32" pattern="[A-Za-z0-9_.\\-]+"></label>
      <label id="dn" hidden>Tên hiển thị (tuỳ chọn)<input name="display_name" maxlength="80"></label>
      <label>Mật khẩu (tối thiểu 8 ký tự)<input name="password" type="password" autocomplete="current-password" required minlength="8" maxlength="72"></label>
      <button class="btn primary" type="submit">Đăng nhập</button><div id="authMsg"></div></form>
      ${ret ? `<p style="color:var(--mute);font-size:.9rem">Sau khi đăng nhập bạn sẽ quay lại ứng dụng đã yêu cầu.</p>` : ""}`;
  },
};

function validReturn(u) { try { const o = new URL(u); return (CFG.allowed_return_origins || []).includes(o.origin); } catch { return false; } }
const withToken = (u, t) => `${u.split("#")[0]}#hub_token=${encodeURIComponent(t)}`;

function archPage() {
  return `<h2 style="margin-top:0">Kiến trúc: mô-đun độc lập, một cổng đăng nhập</h2>
  <div class="card arch"><svg viewBox="0 0 980 470" role="img" aria-label="Sơ đồ kiến trúc">
    <g class="a"><rect x="20" y="20" width="300" height="70" rx="12"/><text x="40" y="52" font-weight="700">Portal (FastAPI + SPA)</text><text class="mu" x="40" y="72">giới thiệu · trạng thái · điều hướng</text></g>
    <g class="a"><rect x="380" y="20" width="300" height="70" rx="12"/><text x="400" y="52" font-weight="700">Hub Auth (IdP)</text><text class="mu" x="400" y="72">JWT RS256 · JWKS · bcrypt</text></g>
    <g><rect x="730" y="20" width="230" height="70" rx="12"/><text x="750" y="52" font-weight="700">DB auth</text><text class="mu" x="750" y="72">users · signing_keys</text></g>
    <line x1="320" y1="55" x2="380" y2="55"/><line x1="680" y1="55" x2="730" y2="55"/>
    ${[["DA1", "Iris SVM", "VPS + Render"], ["DA2", "Ung thư vú SVM", "Render"], ["DA3", "PM2.5 realtime", "Render"], ["DA4", "MovieMatch CF", "Render"]].map((d, i) => `<g><rect x="${20 + i * 240}" y="190" width="220" height="90" rx="12"/><text x="${36 + i * 240}" y="222" font-weight="700">${d[0]} · ${d[1]}</text><text class="mu" x="${36 + i * 240}" y="244">API mô hình độc lập</text><text class="mu" x="${36 + i * 240}" y="262">${d[2]}</text></g><g><rect x="${20 + i * 240}" y="350" width="220" height="70" rx="12"/><text x="${36 + i * 240}" y="382" font-weight="700">CSDL của ${d[0]}</text><text class="mu" x="${36 + i * 240}" y="402">train / bảo trì riêng</text></g><line x1="${130 + i * 240}" y1="280" x2="${130 + i * 240}" y2="350"/><line x1="${130 + i * 240}" y1="90" x2="${130 + i * 240}" y2="190" stroke-dasharray="5 4"/>`).join("")}
    <text class="mu" x="20" y="455">Đường nét đứt: token RS256 do Hub Auth ký; mỗi dự án chỉ tải khóa công khai (JWKS) để tự xác minh, không giữ mật khẩu hay bí mật dùng chung.</text>
  </svg></div>
  <h2>Nguyên tắc thiết kế</h2>
  <table><thead><tr><th>Yêu cầu</th><th>Cách thực hiện</th></tr></thead><tbody>
  <tr><td>Mô-đun hóa API mô hình</td><td>Mỗi dự án có repo, API, artifact mô hình và quy trình train riêng; chỉ giao tiếp qua HTTP, <code>/health</code> và OpenAPI.</td></tr>
  <tr><td>CSDL độc lập</td><td>Mỗi dự án có CSDL riêng; DA4 dùng một database PostgreSQL, Hub Auth dùng database khác, không có truy vấn chéo.</td></tr>
  <tr><td>Xác thực tập trung</td><td>Một dịch vụ cấp JWT RS256. Khóa riêng nằm duy nhất trong DB của Hub Auth; các dự án xác minh bằng JWKS công khai (cache, tự làm mới khi xoay khóa).</td></tr>
  <tr><td>Nhẹ, hiệu quả</td><td>Portal chỉ là web tĩnh + 3 endpoint; trạng thái các API được kiểm tra song song và cache 25 giây. DA4 tính tương đồng ngoại tuyến, runtime chỉ đọc có chỉ mục.</td></tr>
  <tr><td>Luồng đăng nhập</td><td>Portal → Hub Auth (đăng nhập) → quay về ứng dụng kèm token trong phần fragment của URL (không đi qua server, không vào log).</td></tr>
  <tr><td>DA4 không realtime</td><td>MovieMatch là pipeline ngoại tuyến; chỉ DA3 là mô hình realtime.</td></tr></tbody></table>`;
}

function bind() {
  $("#recheck")?.addEventListener("click", () => refreshStatus(true));
  $("#out2")?.addEventListener("click", logout);
  document.querySelectorAll("[data-tab]").forEach(b => b.addEventListener("click", () => {
    const reg = b.dataset.tab === "register"; $("#authForm").dataset.mode = b.dataset.tab; $("#dn").hidden = !reg;
    document.querySelectorAll("[data-tab]").forEach(x => x.classList.toggle("primary", x === b));
    $("#authForm button[type=submit]").textContent = reg ? "Tạo tài khoản" : "Đăng nhập";
    $("#authForm [name=password]").autocomplete = reg ? "new-password" : "current-password";
  }));
  $("#authForm")?.addEventListener("submit", async e => {
    e.preventDefault(); const f = e.target, m = f.dataset.mode, msg = $("#authMsg"); msg.innerHTML = "";
    const body = { username: f.username.value.trim(), password: f.password.value }; if (m === "register") body.display_name = f.display_name.value;
    const btn = f.querySelector("button[type=submit]"); btn.disabled = true;
    try {
      const res = await api(`${CFG.auth_url}/${m}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      save(res); renderWho(); route();
    } catch (err) { msg.innerHTML = `<div class="msg err">${esc(err.message)}</div>`; } finally { btn.disabled = false; }
  });
}

function route() {
  const h = location.hash.replace(/^#\/?/, ""), [name, qs] = h.split("?"), key = name || "home";
  const q = new URLSearchParams(qs || "");
  document.querySelectorAll("#nav a").forEach(a => a.classList.toggle("on", a.dataset.r === key));
  const view = $("#view"); view.innerHTML = (pages[key] || pages.home)(q); bind();
  if (key === "home" || key === "du-an") refreshStatus();
  window.scrollTo(0, 0);
}

(async function init() {
  [CFG, REG] = await Promise.all([api("/api/config"), api("/api/projects")]);
  renderWho(); addEventListener("hashchange", route); route();
})().catch(e => { $("#view").innerHTML = `<div class="msg err">Không tải được dữ liệu: ${esc(e.message)}</div>`; });
