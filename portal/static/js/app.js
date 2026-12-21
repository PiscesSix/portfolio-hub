// Trang chi gom noi dung tinh + duong lien ket; khong co dang nhap hay quan tri o day.
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = s => document.querySelector(s);

fetch("/api/projects").then(r => r.json()).then(d => {
  const p = d.profile, a = d.auth;
  // Tuong thich nguoc: cac ung dung cu tung chuyen nguoi dung toi #/dang-nhap?return=...
  if (location.hash.startsWith("#/dang-nhap")) {
    const ret = new URLSearchParams(location.hash.split("?")[1] || "").get("return");
    location.replace(a.url + "/dang-nhap" + (ret ? "?return=" + encodeURIComponent(ret) : "")); return;
  }
  $("#authTop").href = a.url; $("#ghLink").href = p.github;
  const card = x => `<article class="card"><div class="no">DA${x.no}</div>
    <div class="tags"><span class="tag${x.realtime ? " rt" : ""}">${esc(x.kind)}</span></div>
    <h3>${esc(x.title)} <i class="st" data-st="${esc(x.id)}" title="Đang kiểm tra"></i></h3><p>${esc(x.summary)}</p>
    <dl class="meta"><dt>Mô hình</dt><dd>${esc(x.model)}</dd><dt>Cơ sở dữ liệu</dt><dd>${esc(x.db)}</dd><dt>Triển khai</dt><dd>${esc(x.host)}</dd></dl>
    <div class="links"><a class="btn p" href="${esc(x.app_url)}">Mở ứng dụng →</a><a class="btn" href="${esc(x.api_docs)}">API docs</a>
    ${(x.extra || []).map(e => `<a class="btn" href="${esc(e.url)}">${esc(e.label)}</a>`).join("")}<a class="btn" href="${esc(x.repo)}">GitHub</a></div></article>`;
  $("#top").innerHTML = `
  <div class="hero"><div>
    <span class="hello">Xin chào, mình là</span>
    <h1><span>${esc(p.name)}</span></h1>
    <p class="lead">${esc(p.headline)}. Bốn bài tập học máy, mỗi bài là một API độc lập kèm cơ sở dữ liệu riêng.</p>
    <div class="cta"><a class="btn p" href="#du-an">Xem 4 dự án</a><a class="btn" href="${esc(p.github)}">GitHub</a></div></div>
    <div class="stats"><div class="stat"><b>4</b><span>dự án học máy</span></div><div class="stat"><b>4</b><span>API độc lập</span></div>
    <div class="stat"><b>4</b><span>cơ sở dữ liệu riêng</span></div><div class="stat"><b>1</b><span>tài khoản chung</span></div></div></div>
  <section class="sec" id="gioi-thieu"><div class="eyebrow">Giới thiệu</div><h2>Về mình và môn học</h2>
    <div class="about"><p class="sub" style="margin:0">${esc(p.about)}</p>
    <dl class="facts"><div><dt>Họ tên</dt><dd>${esc(p.name)}</dd></div><div><dt>Lớp</dt><dd>${esc(p.class)}</dd></div><div><dt>Môn học</dt><dd>${esc(p.course)}</dd></div><div><dt>Giảng viên</dt><dd>${esc(p.advisor)}</dd></div></dl></div></section>
  <section class="sec" id="du-an"><div class="eyebrow">Dự án</div><h2>Bốn dự án, bốn ứng dụng</h2>
    <p class="sub">Mỗi dự án có kho mã, API, mô hình và cơ sở dữ liệu riêng; bấm “Mở ứng dụng” để chuyển sang ứng dụng tương ứng. Các ứng dụng chạy trên gói miễn phí nên lần mở đầu có thể chờ vài chục giây.</p>
    <div class="grid">${d.projects.map(card).join("")}</div></section>
  <section class="sec" id="cong-nghe"><div class="eyebrow">Công nghệ</div><h2>Những gì đã dùng</h2>
    <div class="chips">${p.skills.map(s => `<span class="chip">${esc(s)}</span>`).join("")}</div></section>
  <section class="sec" id="tai-khoan"><div class="sso"><div><div class="eyebrow" style="color:#d9ccff">Đăng nhập tập trung</div><h2>${esc(a.name)}</h2><p>${esc(a.summary)}</p>
    <div class="cta"><a class="btn w" href="${esc(a.url)}">Mở trang tài khoản →</a><a class="btn" href="${esc(a.docs)}">API docs</a><a class="btn" href="${esc(a.repo)}">GitHub</a></div></div>
    <ol class="steps"><li>Bấm “Đăng nhập” trong một ứng dụng; ứng dụng chuyển sang dịch vụ đăng nhập.</li><li>Dịch vụ cấp token ký bằng khóa riêng và quay về ứng dụng.</li><li>Ứng dụng tự xác minh token bằng khóa công khai (JWKS).</li></ol></div></section>`;
  // Mo trang = danh thuc song song auth + 4 DA (server kiem tra /health, cache 25 s) va hien cham trang thai.
  fetch("/api/status").then(r => r.json()).then(st => {
    document.querySelectorAll("i.st").forEach(el => {
      const x = st.services[el.dataset.st];
      el.className = "st " + (x && x.ok ? "ok" : "off");
      el.title = x && x.ok ? "Đang chạy (" + x.ms + " ms)" : "Đang khởi động, thử lại sau ít giây";
    });
  }).catch(() => {});
});
