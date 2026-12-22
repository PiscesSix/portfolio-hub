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

// ---- Minh hoạ SVG inline (gấu bông, hoa, ...) ----
const FLOWER = (x, y, r = 14, c = "#f48fb1") => `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="${-r * .8}" rx="${r * .55}" ry="${r * .8}" fill="${c}" transform="rotate(${a})"/>`).join("")}<circle r="${r * .38}" fill="#ffd54f"/></g>`;
const SPARK = (x, y, r = 10) => `<path d="M${x} ${y - r}L${x + r * .28} ${y - r * .28}L${x + r} ${y}L${x + r * .28} ${y + r * .28}L${x} ${y + r}L${x - r * .28} ${y + r * .28}L${x - r} ${y}L${x - r * .28} ${y - r * .28}Z" fill="#ffd54f"/>`;
const PETAL = (x, y, a = 0) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="10" fill="#f8bbd0" transform="rotate(${a} ${x} ${y})"/>`;
const BOW = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0L-26 -14L-26 14Z M0 0L26 -14L26 14Z" fill="#e8567a"/><circle r="6" fill="#c23c5b"/></g>`;
const bearHead = (x = 0, y = 0, s = 1, wink = false, flower = true) => `<g transform="translate(${x} ${y}) scale(${s})">
<circle cx="-34" cy="-34" r="16" fill="#d9954f"/><circle cx="34" cy="-34" r="16" fill="#d9954f"/><circle cx="-34" cy="-34" r="8" fill="#f3c18f"/><circle cx="34" cy="-34" r="8" fill="#f3c18f"/>
<circle r="44" fill="#e8aa62"/><ellipse cy="12" rx="20" ry="15" fill="#f8dcba"/>
<circle cx="-17" cy="-6" r="4.5" fill="#5a2f22"/>${wink ? '<path d="M10 -6q7 -7 14 0" stroke="#5a2f22" stroke-width="3.5" fill="none" stroke-linecap="round"/>' : '<circle cx="17" cy="-6" r="4.5" fill="#5a2f22"/>'}
<ellipse cx="-30" cy="8" rx="8" ry="6" fill="#f7a1b5" opacity=".85"/><ellipse cx="30" cy="8" rx="8" ry="6" fill="#f7a1b5" opacity=".85"/>
<ellipse cy="4" rx="6" ry="4.5" fill="#5a2f22"/><path d="M0 8v5M-8 14q8 8 16 0" stroke="#5a2f22" stroke-width="3" fill="none" stroke-linecap="round"/>
${flower ? FLOWER(20, -42, 9, "#fff") : ""}</g>`;
const LOGO = `<svg viewBox="-52 -52 104 100" aria-hidden="true">${bearHead(0, 4, .95, false, false)}${FLOWER(-26, -42, 8, "#fff")}</svg>`;
const HERO_ART = `<svg class="scene" viewBox="0 0 470 320" role="img" aria-label="Minh họa chú gấu bông bên máy tính xách tay và chậu hoa">
<ellipse cx="240" cy="290" rx="220" ry="26" fill="#f9cdd6"/><ellipse cx="90" cy="268" rx="70" ry="26" fill="#fbd9e0"/>
${FLOWER(40, 70, 16)}${FLOWER(420, 40, 10, "#f48fb1")}${SPARK(120, 60, 11)}${SPARK(440, 130, 9)}${PETAL(360, 30, 30)}${PETAL(60, 150, -20)}${PETAL(430, 100, 60)}
<g transform="translate(60 205)"><rect width="120" height="22" rx="4" fill="#8fbf7a"/><rect y="22" width="120" height="22" rx="4" fill="#f3d36b"/><rect y="44" width="120" height="22" rx="4" fill="#f4a3b8"/><rect x="100" y="0" width="8" height="30" fill="#e8567a"/></g>
<g transform="translate(250 130)"><ellipse cx="20" cy="120" rx="95" ry="70" fill="#e8aa62"/><ellipse cx="20" cy="128" rx="60" ry="50" fill="#f8dcba"/>
<path d="M95 80q40 -10 48 -62" stroke="#e8aa62" stroke-width="30" stroke-linecap="round" fill="none"/><circle cx="143" cy="16" r="16" fill="#e8aa62"/><circle cx="143" cy="16" r="7" fill="#f4a3b8"/>
${bearHead(25, 40, 1.15, true)}${BOW(30, 104, .9)}
<g transform="translate(-85 90)"><path d="M0 0L120 0L135 70L-15 70Z" fill="#f48fb1"/><rect x="-15" y="70" width="150" height="10" rx="4" fill="#f8bbd0"/>${FLOWER(60, 32, 10, "#fff")}</g></g>
<g transform="translate(390 200)"><path d="M-30 20h60l-8 55h-44z" fill="#fff"/><path d="M-30 20h60" stroke="#f3cfd5" stroke-width="6"/>${BOW(0, 55, .55)}<path d="M0 20V-50M0 -20q-30 -10 -38 -34M0 -6q28 -8 36 -30" stroke="#5a9a52" stroke-width="4" fill="none"/>${FLOWER(-38, -62, 14, "#f06292")}${FLOWER(36, -44, 13, "#ec6f9a")}${FLOWER(0, -66, 12, "#f48fb1")}</g>
</svg>`;
const ICO = {
  folder: '<svg class="i" viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  code: '<svg class="i" viewBox="0 0 24 24"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14"/></svg>',
  db: '<svg class="i" viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/></svg>',
  users: '<svg class="i" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.5 3-6 6.5-6s6.5 2.500 6.500 6M16 5a3.500 3.500 0 0 1 0 7M18 14c2.200.600 3.500 2.500 3.500 5"/></svg>',
  book: '<svg class="i" viewBox="0 0 24 24"><path d="M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z M12 6v14"/></svg>',
  gear: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>',
  cloud: '<svg class="i" viewBox="0 0 24 24"><path d="M7 18a4 4 0 0 1-.5-8A5.500 5.500 0 0 1 17 8.500 4.800 4.800 0 0 1 17.500 18z"/></svg>',
  info: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.500v.1"/></svg>',
  shield: '<svg class="i" viewBox="0 0 24 24"><path d="M12 3l8 3v6c0 4.500-3.200 8-8 9-4.800-1-8-4.500-8-9V6z"/><path d="M9 12l2 2 4-4"/></svg>',
  refresh: '<svg class="i" viewBox="0 0 24 24"><path d="M20 11a8 8 0 0 0-14-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14 4l2-2M20 20v-5h-5"/></svg>',
  gh: '<svg class="i" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 2a10 10 0 0 0-3.200 19.500c.5.100.7-.2.7-.5v-1.800c-2.800.600-3.400-1.200-3.400-1.200-.5-1.200-1.100-1.500-1.100-1.500-.9-.600.100-.600.100-.600 1 .100 1.500 1 1.500 1 .9 1.500 2.300 1.100 2.900.8.100-.7.400-1.100.6-1.300-2.200-.3-4.600-1.100-4.600-5 0-1.100.4-2 1-2.700-.1-.3-.4-1.300.1-2.700 0 0 .8-.3 2.800 1a9.500 9.500 0 0 1 5 0c1.900-1.300 2.800-1 2.800-1 .5 1.400.2 2.400.1 2.700.6.700 1 1.600 1 2.700 0 3.900-2.400 4.700-4.600 5 .4.300.7.900.7 1.900v2.800c0 .3.200.6.700.5A10 10 0 0 0 12 2z"/></svg>',
};
const CARD_DECO = {
  da1: `<svg class="cd" viewBox="0 0 56 56"><path d="M28 50V26" stroke="#5a9a52" stroke-width="3"/><path d="M28 40q-12-2-14-12M28 36q10-2 12-10" stroke="#5a9a52" stroke-width="3" fill="none"/><ellipse cx="28" cy="14" rx="7" ry="11" fill="#8e6bbf"/><ellipse cx="17" cy="22" rx="7" ry="10" fill="#a98ad1" transform="rotate(-35 17 22)"/><ellipse cx="39" cy="22" rx="7" ry="10" fill="#a98ad1" transform="rotate(35 39 22)"/></svg>`,
  da2: `<svg class="cd" viewBox="0 0 56 56">${BOW(28, 30, 1.1)}</svg>`,
  da3: `<svg class="cd" viewBox="0 0 56 56"><path d="M12 42a10 10 0 0 1 2-19 14 14 0 0 1 27 2 9 9 0 0 1-1 17z" fill="#fff" stroke="#c9d6f0" stroke-width="2"/><circle cx="22" cy="34" r="1.600" fill="#5a2f22"/><circle cx="34" cy="34" r="1.600" fill="#5a2f22"/><path d="M26 37q2 2 4 0" stroke="#5a2f22" fill="none" stroke-width="1.600"/></svg>`,
  da4: `<svg class="cd" viewBox="0 0 56 56"><rect x="8" y="20" width="40" height="28" rx="4" fill="#e8567a"/><path d="M8 20l8-10 8 10M24 20l8-10 8 10" fill="#fff" stroke="#e8567a" stroke-width="2"/><path d="M24 29l12 6-12 6z" fill="#fff"/></svg>`,
};
const BUSH = `<svg class="bush" viewBox="0 0 1200 56" preserveAspectRatio="none" aria-hidden="true"><path d="M0 56V30q30-24 70-6 40-26 90-4 30-10 60 10V56zM940 56V34q40-24 80-6 40-22 90-2 50-14 90 10V56z" fill="#cfe5b4" opacity=".85"/><g fill="#fff"><circle cx="60" cy="26" r="6"/><circle cx="1010" cy="30" r="6"/><circle cx="1130" cy="34" r="5"/></g></svg>`;
const KEY_BEAR = `<svg class="art" viewBox="0 0 240 150" aria-hidden="true"><ellipse cx="120" cy="136" rx="105" ry="14" fill="#cfe5b4"/>${FLOWER(30, 118, 9, "#fff")}${FLOWER(214, 116, 9, "#fff")}${PETAL(208, 30, 30)}${SPARK(40, 30, 9)}<g transform="translate(110 95)"><ellipse cx="0" cy="22" rx="42" ry="34" fill="#e8aa62"/><ellipse cy="26" rx="26" ry="24" fill="#f8dcba"/></g>${bearHead(112, 62, .8, false)}<g transform="translate(160 56) rotate(20)"><circle r="11" fill="none" stroke="#f0b429" stroke-width="5"/><path d="M0 11V50M0 34h12M0 46h9" stroke="#f0b429" stroke-width="5" stroke-linecap="round" fill="none"/></g></svg>`;
const svgFlower = `<svg viewBox="0 0 60 50" aria-hidden="true">${FLOWER(20, 30, 11)}${FLOWER(44, 18, 7, "#f8bbd0")}</svg>`;
const HEAD_DECO = `<svg viewBox="0 0 100 60" style="width:70px;height:42px" aria-hidden="true">${FLOWER(20, 36, 10)}${SPARK(70, 18, 9)}${PETAL(50, 44, 40)}</svg>`;

function archSvg(projects, auth) {
  const n = projects.length, W = 980, cw = 150, left = 210, gap = (W - left - n * cw) / (n + 1);
  const x0 = i => left + gap * (i + 1) + cw * i - 10, cx = i => x0(i) + cw / 2;
  const box = (x, y, w, h, t1, t2, cls = "box", tc = "") => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="14"/><text class="${cls === "hubbox" ? "on" : tc}" x="${x + w / 2}" y="${y + (t2 ? h / 2 - 2 : h / 2 + 5)}">${esc(t1)}</text>${t2 ? `<text class="t2 ${cls === "hubbox" ? "on" : ""}" x="${x + w / 2}" y="${y + h / 2 + 18}">${esc(t2)}</text>` : ""}`;
  const mid = (cx(0) + cx(n - 1)) / 2, arrow = (x, y1, y2) => `<path class="ln" d="M${x} ${y1}V${y2}"/><path d="M${x - 5} ${y2 - 8}L${x} ${y2}L${x + 5} ${y2 - 8}" class="ln"/>`;
  return `<svg class="dg" viewBox="0 0 ${W} 460" role="img" aria-label="Sơ đồ kiến trúc: Hub, Hub Auth và ${n} dự án gồm Web, API mô hình, CSDL riêng">
<path class="ln" d="M${mid} 92V112M${cx(0)} 112H${cx(n - 1)}"/>${projects.map((_, i) => arrow(cx(i), 112, 150)).join("")}
${box(mid - 160, 16, 320, 76, "Hub", "Giới thiệu và điều hướng", "hubbox")}${SPARK(mid - 62, 34, 9)}
${box(16, 214, 150, 82, "Hub Auth", "SSO", "box ssobox")}
<path class="dash" d="M166 250H${cx(n - 1)}"/><text class="lbl" x="${(cx(1) + cx(2)) / 2}" y="238">JWT RS256 · xác minh bằng JWKS</text>
${projects.map((p, i) => `<g class="col" tabindex="0" data-id="${esc(p.id)}" aria-label="DA${esc(p.no)} ${esc(p.title)}">
 ${box(x0(i), 150, cw, 74, "DA" + p.no, "Web", "box", "da")}${arrow(cx(i), 224, 296)}${box(x0(i), 296, cw, 52, "API mô hình", "")}${arrow(cx(i), 348, 378)}${box(x0(i), 378, cw, 52, "CSDL riêng", "")}</g>`).join("")}
${projects.map((_, i) => `<path d="M${cx(i) - 5} 244L${cx(i)} 250L${cx(i) - 5} 256" class="dash" style="stroke-dasharray:none"/>`).join("")}</svg>
<p class="hint">Di chuột hoặc dùng phím Tab để xem từng dự án.</p>`;
}

function card(x) {
  return `<article class="card rv" id="${esc(x.id)}-card">${CARD_DECO[x.id] || ""}<div class="row"><span class="badge">DA${esc(x.no)}</span><span class="kind${x.realtime ? " rt" : ""}">${esc(x.kind)}</span>${x.sso ? `<span class="sso">${ICO.shield}SSO</span>` : ""}</div>
<h3>${esc(x.title)}</h3><p>${esc(x.summary)}</p>
<dl class="meta"><dt>${ICO.gear}Mô hình</dt><dd>${esc(x.model)}</dd><dt>${ICO.db}CSDL</dt><dd>${esc(x.db)}</dd><dt>${ICO.cloud}Triển khai</dt><dd>${esc(x.host)}</dd></dl>
<div class="status" data-st="${esc(x.id)}" aria-live="polite"><span class="spin"></span><span>Đang đánh thức…</span></div>
<div class="links"><a class="btn p" href="${safe(x.app_url)}">Mở ứng dụng →</a><a class="btn" href="${safe(x.api_docs)}">${ICO.book}API docs</a>
${(x.extra || []).map(e => `<a class="btn" href="${safe(e.url)}">${esc(e.label)}</a>`).join("")}<a class="btn" href="${safe(x.repo)}">${ICO.gh}GitHub</a></div></article>`;
}

// Mở trang cũng là warm-up: server kiểm tra /health song song (cache 25 s) rồi trả trạng thái từng dịch vụ.
function ping() {
  document.querySelectorAll(".status").forEach(el => { el.className = "status"; el.innerHTML = '<span class="spin"></span><span>Đang đánh thức…</span>'; });
  const t0 = performance.now();
  fetch("/api/status", { cache: "no-store" }).then(r => r.json()).then(st => {
    document.querySelectorAll(".status").forEach(el => {
      const x = st.services[el.dataset.st], ok = x && x.ok;
      el.className = "status " + (ok ? "ok" : "off");
      el.innerHTML = ok ? `<span class="dot"></span><span>Online · ${esc(x.ms)} ms</span>`
        : `<span class="dot"></span><span>Không phản hồi</span><button class="retry" type="button">${ICO.refresh}Thử lại</button>`;
    });
  }).catch(() => document.querySelectorAll(".status").forEach(el => { el.className = "status off"; el.innerHTML = `<span class="dot"></span><span>Không phản hồi</span><button class="retry" type="button">${ICO.refresh}Thử lại</button>`; }));
}

fetch("/api/projects").then(r => r.json()).then(d => {
  const p = d.profile, a = d.auth, n = d.projects.length;
  // Tương thích ngược: ứng dụng cũ chuyển người dùng tới #/dang-nhap?return=...
  if (location.hash.startsWith("#/dang-nhap")) {
    const ret = new URLSearchParams(location.hash.split("?")[1] || "").get("return");
    location.replace(a.url + "/dang-nhap" + (ret ? "?return=" + encodeURIComponent(ret) : "")); return;
  }
  $("#logo").innerHTML = LOGO; $("#brandName").textContent = p.name;
  $("#authTop").href = safe(a.url); $("#ghLink").href = safe(p.github); $("#srcLink").href = safe(a.repo);
  $("#copy").textContent = `© ${new Date().getFullYear()} ${p.name} · ${p.course}`;
  $("#top").innerHTML = `
<div class="wrap"><section class="hero"><div>
  <span class="tagline">${ICO.book}${esc(p.course)}</span><br><h1>${esc(p.name)}</h1>
  <p class="lead">${esc(p.headline)}</p><p class="lead2">Mình xây dựng các ứng dụng học máy từ bước xử lý dữ liệu đến triển khai mô hình, mỗi bài là một API độc lập kèm cơ sở dữ liệu riêng.</p>
  <div class="cta"><a class="btn p" href="#du-an">Xem ${n} dự án ↓</a><a class="btn" href="${safe(p.github)}">${ICO.gh}GitHub</a></div></div>${HERO_ART}</section>
<div class="stats"><div class="stat"><b>${n}</b><span>${ICO.folder}Dự án</span></div><div class="stat"><b>${n}</b><span>${ICO.code}API độc lập</span></div><div class="stat"><b>${n}</b><span>${ICO.db}CSDL riêng</span></div><div class="stat"><b>1</b><span>${ICO.users}Tài khoản chung</span></div></div></div>
<section class="sec" id="gioi-thieu"><div class="wrap"><div class="eyebrow">01 / Hồ sơ</div><h2>Giới thiệu ${svgFlower}</h2><div class="about"><p class="sub" style="margin:0;font-size:1.05rem">${esc(p.about)}</p>
  <dl class="facts"><div><dt>Họ và tên</dt><dd>${esc(p.name)}</dd></div><div><dt>Lớp</dt><dd>${esc(p.class)}</dd></div><div><dt>Môn học</dt><dd>${esc(p.course)}</dd></div><div><dt>Giảng viên</dt><dd>${esc(p.advisor)}</dd></div></dl></div></div>${BUSH}</section>
<section class="sec alt" id="du-an"><div class="wrap"><div class="eyebrow">02 / Danh mục</div><h2>Dự án học máy<span class="cnt">${String(n).padStart(2, "0")} dự án</span></h2>
  <div class="note">${ICO.info}Các ứng dụng sử dụng gói miễn phí của Render. Lần mở đầu tiên có thể mất 30–60 giây để khởi động; trang này đã đánh thức sẵn giúp bạn.</div>
  <div class="grid">${d.projects.map(card).join("")}</div></div></section>
<section class="sec" id="kien-truc"><div class="wrap"><div class="eyebrow">03 / Hệ thống</div><h2>Kiến trúc triển khai ${svgFlower}</h2>
  <p class="sub">Mỗi ứng dụng có API và cơ sở dữ liệu riêng. Các ứng dụng dùng chung dịch vụ xác thực tập trung.</p>
  <div class="arch" id="arch">${archSvg(d.projects, a)}</div>
  <h3 class="h3big">Luồng đăng nhập một lần</h3>
  <div class="flow"><div><i>01</i><b>Chuyển đến Hub Auth</b><span>Ứng dụng chuyển người dùng đến dịch vụ đăng nhập tập trung.</span></div>
  <div><i>02</i><b>Cấp token</b><span>Hub Auth cấp JWT được ký bằng khóa riêng theo thuật toán RS256.</span></div>
  <div><i>03</i><b>Xác minh tại ứng dụng</b><span>Ứng dụng lấy khóa công khai từ JWKS để xác minh token.</span></div></div></div></section>
<section class="sec" id="cong-nghe" style="padding-top:10px"><div class="wrap"><div class="tech"><div><div class="eyebrow">04 / Công cụ</div><h2>Công nghệ sử dụng</h2></div><div class="chips">${p.skills.map(s => `<span class="chip">${esc(s)}</span>`).join("")}</div></div></div></section>
<section class="sec" id="tai-khoan" style="padding-top:10px"><div class="wrap"><div class="auth rv"><div class="shield" aria-hidden="true">${ICO.shield.replace('class="i" ', "")}</div>
  <div><div class="eyebrow">05 / Tài khoản chung</div><h3>${esc(a.name)}</h3><p>${esc(a.summary)}</p><div class="cta"><a class="btn p" href="${safe(a.url)}">Mở trang tài khoản →</a><a class="btn" href="${safe(a.docs)}">${ICO.book}API docs</a><a class="btn" href="${safe(a.repo)}">${ICO.gh}GitHub</a></div></div>${KEY_BEAR}</div></div></section>`;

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
