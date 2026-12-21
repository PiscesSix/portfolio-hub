/* <hub-switcher current="da4" token-key="hub_token"></hub-switcher>
 * Thanh chuyen qua lai Hub · DA1-DA4 dung chung. Chi la LINK (khong chua chuc nang cua DA), lay danh sach tu portal.
 * Nhung vao DA:  <script src="https://psix-hub-portal.onrender.com/js/hub-switcher.js" defer></script>
 * Shadow DOM nen khong dung CSS cua DA. `token-key`: khoa localStorage luu token cua DA (JWT tho hoac JSON {token,user}).
 */
(() => {
  const PORTAL = (document.currentScript && new URL(document.currentScript.src).origin) || "https://psix-hub-portal.onrender.com";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function who(key) {
    try {
      const raw = key && localStorage.getItem(key); if (!raw) return null;
      let tok = raw, name = null, exp = null;
      if (raw.trim().startsWith("{")) { const o = JSON.parse(raw); tok = o.token; name = o.user && o.user.username; exp = o.expiresAt; }
      const p = JSON.parse(atob(tok.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
      if ((exp || p.exp * 1000) < Date.now()) return null;
      return { name: name || p.name || p.username || "Tài khoản" };
    } catch { return null; }
  }

  class HubSwitcher extends HTMLElement {
    connectedCallback() {
      this.attachShadow({ mode: "open" });
      this.current = this.getAttribute("current") || "";
      this.draw(null, null);
      Promise.all([fetch(PORTAL + "/api/projects").then(r => r.json()), fetch(PORTAL + "/api/status").then(r => r.json()).catch(() => null)])
        .then(([reg, st]) => this.draw(reg, st)).catch(() => {});
    }
    draw(reg, st) {
      const me = who(this.getAttribute("token-key"));
      const auth = reg && reg.auth ? reg.auth.url : "https://psix-hub-auth.onrender.com";
      const here = location.origin + location.pathname;
      const dot = id => { const s = st && st.services && st.services[id]; return `<i class="d ${s ? (s.ok ? "ok" : "off") : ""}" title="${s ? (s.ok ? "Đang chạy" : "Đang khởi động / không phản hồi") : "Đang kiểm tra"}"></i>`; };
      const items = (reg ? reg.projects : []).map(p =>
        `<a class="it ${p.id === this.current ? "cur" : ""}" href="${esc(p.app_url)}" ${p.id === this.current ? 'aria-current="page"' : ""}>${dot(p.id)}<b>DA${p.no}</b><span>${esc(p.title)}</span></a>`).join("");
      this.shadowRoot.innerHTML = `<style>
        :host{all:initial;position:fixed;left:16px;bottom:16px;z-index:2147483000;font:14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif}
        button.fab{display:flex;align-items:center;gap:8px;padding:10px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.18);background:#14141f;color:#fff;font:inherit;font-weight:700;cursor:pointer;box-shadow:0 8px 24px rgba(0,0,0,.45)}
        button.fab:hover{background:#1f1f2f}svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
        .panel{position:absolute;left:0;bottom:52px;width:300px;max-width:calc(100vw - 32px);padding:10px;border-radius:16px;background:#14141f;color:#eef0f6;border:1px solid #2a2a3c;box-shadow:0 18px 50px rgba(0,0,0,.6);display:none}
        :host([open]) .panel{display:block}
        .it,.hub{display:flex;align-items:center;gap:10px;padding:9px 10px;border-radius:10px;color:inherit;text-decoration:none}.it:hover,.hub:hover{background:#222234}
        .it b{color:#ff7a86;min-width:34px}.it span{flex:1;font-size:.85rem;color:#c8c8da}.cur{background:#2a1c24}.hub{font-weight:700}
        .d{width:9px;height:9px;border-radius:50%;background:#555;flex:none}.d.ok{background:#34d399}.d.off{background:#f59e0b}
        .foot{margin-top:6px;padding:10px;border-top:1px solid #2a2a3c;display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:.82rem;color:#a1a1b5}
        .foot a{color:#ff7a86;font-weight:700;text-decoration:none}
      </style>
      <button class="fab" type="button" aria-haspopup="true" aria-expanded="false"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>Hub · DA1–DA4</button>
      <div class="panel" role="menu">
        <a class="hub" href="${PORTAL}"><svg viewBox="0 0 24 24"><path d="M3 11l9-8 9 8M5 10v10h14V10"/></svg>Về trang chủ Hub</a>${items || '<div class="foot">Đang tải danh sách…</div>'}
        <div class="foot">${me ? `<span>Đã đăng nhập: <b>${esc(me.name)}</b></span>` : `<span>Chưa đăng nhập</span><a href="${esc(auth)}/dang-nhap?return=${encodeURIComponent(here)}">Đăng nhập chung</a>`}</div>
      </div>`;
      const fab = this.shadowRoot.querySelector(".fab");
      fab.onclick = e => { e.stopPropagation(); const o = this.toggleAttribute("open"); fab.setAttribute("aria-expanded", o); };
      if (!this._bound) { this._bound = true; document.addEventListener("click", () => this.removeAttribute("open")); document.addEventListener("keydown", e => { if (e.key === "Escape") this.removeAttribute("open"); }); }
    }
  }
  if (!customElements.get("hub-switcher")) customElements.define("hub-switcher", HubSwitcher);
  document.addEventListener("DOMContentLoaded", () => { if (!document.querySelector("hub-switcher")) { const el = document.createElement("hub-switcher"); document.body.append(el); } });
  if (document.readyState !== "loading" && !document.querySelector("hub-switcher")) document.body.append(document.createElement("hub-switcher"));
})();
