// Hub chỉ giới thiệu và điều hướng: mọi nút là liên kết. Nội dung lấy từ /api/projects, chuỗi qua esc().
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (s, r = document) => r.querySelector(s);
const initials = n => String(n || "").split(/\s+/).filter(Boolean).slice(-2).map(w => w[0]).join("").toUpperCase() || "H";
const safe = u => /^https?:\/\//i.test(u || "") ? esc(u) : "#";

// Nút giao diện sáng/tối (lưu localStorage, bọc try/catch)
$("#theme").onclick = () => {
  const cur = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const next = cur === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem("hub-theme", next); } catch (_) {}
};
$("#menu").onclick = e => { const o = $("#nav").classList.toggle("open"); e.currentTarget.setAttribute("aria-expanded", o); };
$("#nav").addEventListener("click", () => { $("#nav").classList.remove("open"); $("#menu").setAttribute("aria-expanded", "false"); });

const HERO_ART = `<svg class="art" viewBox="0 0 420 300" role="img" aria-label="Minh họa mạng học máy: dữ liệu, mô hình, dự đoán">
<g stroke="currentColor" stroke-opacity=".35" stroke-width="1.5" fill="none">${[60, 110, 160, 210, 250].map(a => [80, 130, 180, 230].map(b => `<path d="M80 ${a}L210 ${b}"/><path d="M210 ${b}L340 ${a}"/>`).join("")).join("")}</g>
<g fill="var(--card)" stroke="currentColor" stroke-width="2">${[60, 110, 160, 210, 250].map(y => `<circle cx="80" cy="${y}" r="9"/><circle cx="340" cy="${y}" r="9"/>`).join("")}${[80, 130, 180, 230].map(y => `<circle cx="210" cy="${y}" r="9"/>`).join("")}</g>
<rect x="170" y="110" width="80" height="80" rx="14" fill="currentColor"/><rect x="190" y="130" width="40" height="40" rx="6" fill="none" stroke="#fff" stroke-width="2.5"/>
<g stroke="#fff" stroke-width="2.5" stroke-linecap="round">${[195, 210, 225].map(x => `<path d="M${x} 118v8M${x} 174v8"/>`).join("")}${[135, 150, 165].map(y => `<path d="M178 ${y}h8M234 ${y}h8"/>`).join("")}</g>
<g font-family="IBM Plex Mono,monospace" font-size="12" fill="var(--mute)" text-anchor="middle"><text x="80" y="285">Dữ liệu</text><text x="210" y="285">Mô hình</text><text x="340" y="285">Dự đoán</text></g></svg>`;

function archSvg(projects, auth) {
  const n = projects.length, W = 960, cw = 150, gap = (W - 230 - n * cw) / (n + 1) + 0;
  const x0 = i => 230 + gap * (i + 1) + cw * i, cx = i => x0(i) + cw / 2;
  const box = (x, y, w, h, t1, t2, cls = "box") => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="10"/><text class="${cls === "hubbox" ? "on" : ""}" x="${x + w / 2}" y="${y + (t2 ? h / 2 - 2 : h / 2 + 5)}">${esc(t1)}</text>${t2 ? `<text class="t2 ${cls === "hubbox" ? "on" : ""}" x="${x + w / 2}" y="${y + h / 2 + 16}">${esc(t2)}</text>` : ""}`;
  const mid = (cx(0) + cx(n - 1)) / 2;
  return `<svg viewBox="0 0 ${W} 440" role="img" aria-label="Sơ đồ kiến trúc: Hub, Hub Auth và ${n} dự án gồm Web, API mô hình, CSDL riêng">
<path class="ln" d="M${mid} 78V104M${cx(0)} 104H${cx(n - 1)}${projects.map((_, i) => `M${cx(i)} 104V136`).join("")}"/>
${box(mid - 110, 20, 220, 58, "Hub", "Giới thiệu và điều hướng", "hubbox")}
${box(20, 200, 150, 64, "Hub Auth", "SSO · đăng nhập chung", "box ssobox")}
<path class="dash" d="M170 232H${cx(n - 1)}"/><text class="lbl" x="${(cx(1) + cx(2)) / 2}" y="216">JWT RS256 · xác minh bằng JWKS</text>
${projects.map((p, i) => `<g class="col" tabindex="0" data-id="${esc(p.id)}" aria-label="DA${esc(p.no)} ${esc(p.title)}">
 <path class="ln" d="M${cx(i)} 192V300M${cx(i)} 356V372"/>
 ${box(x0(i), 136, cw, 56, "DA" + p.no, "Web")}${box(x0(i), 300, cw, 56, "API mô hình", "")}${box(x0(i), 372, cw, 56, "CSDL riêng", "")}</g>`).join("")}
${projects.map((_, i) => `<circle cx="${cx(i)}" cy="232" r="4" fill="var(--acc)"/>`).join("")}</svg>`;
}

function card(x) {
  return `<article class="card rv" id="${esc(x.id)}-card"><div class="row"><span class="badge">DA${esc(x.no)}</span><span class="kind${x.realtime ? " rt" : ""}">${esc(x.kind)}</span>${x.sso ? '<span class="sso">✓ SSO</span>' : ""}</div>
<h3>${esc(x.title)}</h3><p>${esc(x.summary)}</p>
<dl class="meta"><dt>Mô hình</dt><dd>${esc(x.model)}</dd><dt>CSDL</dt><dd>${esc(x.db)}</dd><dt>Triển khai</dt><dd>${esc(x.host)}</dd></dl>
<div class="status" data-st="${esc(x.id)}" aria-live="polite"><span class="spin"></span><span>Đang đánh thức…</span></div>
<div class="links"><a class="btn p" href="${safe(x.app_url)}">Mở ứng dụng →</a><a class="btn" href="${safe(x.api_docs)}">API docs</a>
${(x.extra || []).map(e => `<a class="btn" href="${safe(e.url)}">${esc(e.label)}</a>`).join("")}<a class="btn" href="${safe(x.repo)}">GitHub</a></div></article>`;
}

// Mở trang cũng là warm-up: server kiểm tra /health song song (cache 25 s) rồi trả trạng thái từng dịch vụ.
function ping() {
  document.querySelectorAll(".status").forEach(el => { el.className = "status"; el.innerHTML = '<span class="spin"></span><span>Đang đánh thức…</span>'; });
  const t0 = performance.now();
  fetch("/api/status", { cache: "no-store" }).then(r => r.json()).then(st => {
    document.querySelectorAll(".status").forEach(el => {
      const x = st.services[el.dataset.st], ok = x && x.ok;
      el.className = "status " + (ok ? "ok" : "off");
      el.innerHTML = ok ? `<span class="dot"></span><span>Online · <span class="mono">${esc(x.ms)} ms</span></span>`
        : '<span class="dot"></span><span>Không phản hồi</span><button class="retry" type="button">Thử lại</button>';
    });
  }).catch(() => document.querySelectorAll(".status").forEach(el => { el.className = "status off"; el.innerHTML = '<span class="dot"></span><span>Không phản hồi</span><button class="retry" type="button">Thử lại</button>'; }));
}

fetch("/api/projects").then(r => r.json()).then(d => {
  const p = d.profile, a = d.auth, n = d.projects.length;
  // Tương thích ngược: ứng dụng cũ chuyển người dùng tới #/dang-nhap?return=...
  if (location.hash.startsWith("#/dang-nhap")) {
    const ret = new URLSearchParams(location.hash.split("?")[1] || "").get("return");
    location.replace(a.url + "/dang-nhap" + (ret ? "?return=" + encodeURIComponent(ret) : "")); return;
  }
  $("#logo").textContent = initials(p.name); $("#brandName").textContent = p.name;
  $("#authTop").href = safe(a.url); $("#ghLink").href = safe(p.github); $("#srcLink").href = safe(a.repo);
  $("#copy").textContent = `© ${new Date().getFullYear()} ${p.name} · ${p.course}`;
  $("#top").innerHTML = `
<div class="wrap"><section class="hero"><div>
  <span class="tagline">${esc(p.course)}</span><h1>${esc(p.name)}</h1>
  <p class="lead">${esc(p.headline)}. Bốn bài tập học máy, mỗi bài là một API độc lập kèm cơ sở dữ liệu riêng, dùng chung một tài khoản.</p>
  <div class="cta"><a class="btn p" href="#du-an">Xem ${n} dự án ↓</a><a class="btn" href="${safe(p.github)}">GitHub</a></div></div>${HERO_ART}</section>
<div class="stats"><div class="stat"><b>${n}</b><span>Dự án</span></div><div class="stat"><b>${n}</b><span>API độc lập</span></div><div class="stat"><b>${n}</b><span>CSDL riêng</span></div><div class="stat"><b>1</b><span>Tài khoản chung</span></div></div></div>
<section class="sec" id="gioi-thieu"><div class="wrap"><div class="eyebrow">01 / Hồ sơ</div><h2>Giới thiệu</h2><div class="about"><p class="sub" style="margin:0">${esc(p.about)}</p>
  <dl class="facts"><div><dt>Họ và tên</dt><dd>${esc(p.name)}</dd></div><div><dt>Lớp</dt><dd class="mono">${esc(p.class)}</dd></div><div><dt>Môn học</dt><dd>${esc(p.course)}</dd></div><div><dt>Giảng viên</dt><dd>${esc(p.advisor)}</dd></div></dl></div></div></section>
<section class="sec alt" id="du-an"><div class="wrap"><div class="eyebrow">02 / Danh mục</div><h2>Dự án học máy</h2>
  <div class="note">Các ứng dụng chạy gói miễn phí của Render: lần mở đầu có thể chờ 30–60 giây để khởi động. Trang này đã đánh thức sẵn giúp bạn.</div>
  <div class="grid">${d.projects.map(card).join("")}</div></div></section>
<section class="sec" id="kien-truc"><div class="wrap"><div class="eyebrow">03 / Hệ thống</div><h2>Kiến trúc triển khai</h2>
  <p class="sub">Mỗi ứng dụng có API và cơ sở dữ liệu riêng. Các ứng dụng dùng chung dịch vụ đăng nhập tập trung. Rê chuột hoặc Tab vào một cột để làm nổi bật.</p>
  <div class="arch" id="arch">${archSvg(d.projects, a)}</div>
  <div class="flow"><div><i>01</i><b>Chuyển đến Hub Auth</b><span>Ứng dụng chuyển người dùng sang dịch vụ đăng nhập tập trung.</span></div>
  <div><i>02</i><b>Cấp token</b><span>Hub Auth cấp JWT ký bằng khóa riêng theo thuật toán RS256.</span></div>
  <div><i>03</i><b>Xác minh tại ứng dụng</b><span>Ứng dụng lấy khóa công khai (JWKS) để tự xác minh token.</span></div></div></div></section>
<section class="sec alt" id="cong-nghe"><div class="wrap"><div class="eyebrow">04 / Công cụ</div><h2>Công nghệ sử dụng</h2><div class="chips">${p.skills.map(s => `<span class="chip">${esc(s)}</span>`).join("")}</div></div></section>
<section class="sec" id="tai-khoan"><div class="wrap"><div class="eyebrow">05 / Tài khoản chung</div><div class="auth rv"><div class="shield" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg></div>
  <div><h3>${esc(a.name)}</h3><p>${esc(a.summary)}</p><div class="cta"><a class="btn p" href="${safe(a.url)}">Mở trang tài khoản →</a><a class="btn" href="${safe(a.docs)}">API docs</a><a class="btn" href="${safe(a.repo)}">GitHub</a></div></div></div></div></section>`;

  const arch = $("#arch"), svg = arch.querySelector("svg");
  const hl = id => { arch.classList.toggle("hl", !!id); svg.querySelectorAll(".col").forEach(c => c.classList.toggle("on", c.dataset.id === id)); };
  svg.querySelectorAll(".col").forEach(c => { c.onmouseenter = c.onfocus = () => hl(c.dataset.id); c.onmouseleave = c.onblur = () => hl(null); });
  document.body.addEventListener("click", e => { if (e.target.classList.contains("retry")) ping(); });

  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add("in"); io.unobserve(x.target); } }), { threshold: .1 });
    document.querySelectorAll(".rv").forEach(el => io.observe(el));
  } else document.querySelectorAll(".rv").forEach(el => el.classList.add("in"));
  ping();
});
