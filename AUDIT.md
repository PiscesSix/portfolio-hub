# AUDIT – Hub, SSO và 4 dự án (Phase 0)

Phạm vi đã đọc: `portfolio-hub` (auth, portal, client, tests), `moviematch` (DA4), `air-quality-forecast-platform` (DA3) từ bản trên máy;
`iris-svm-fastapi` (DA1) và `breast-cancer-svm` (DA2) đọc qua GitHub (`gh api`, chỉ đọc, không clone). **Chưa chạy** smoke test production,
chưa đo cold start thực tế, chưa thử đăng nhập thật. Mọi "bằng chứng" là file:dòng tại thời điểm viết.

> **Lưu ý về mô tả trong prompt:** điểm (b) "form đăng nhập nằm ở portal, portal cầm mật khẩu" **đã không còn đúng**: commit `3b68cfd` và các commit trước đã chuyển
> trang đăng nhập sang `auth` (`auth/app/main.py:141-144`, `auth/static/index.html`); portal chỉ còn chuyển hướng tương thích ngược (`portal/static/js/app.js:7-11`).
> Mình ghi lại ở mục 3b.

## 1. Checklist đề bài

| # | Yêu cầu | Trạng thái | Bằng chứng |
|---|---|---|---|
| 1 | Web trung tâm giới thiệu bản thân + 4 DA, có link tới từng app | **Đạt** | `portal/projects.json` (profile, 4 project, `app_url`), `portal/static/js/app.js:20-29` |
| 2 | Hub chỉ là link, không chứa chức năng vận hành/quản trị | **Đạt** | `portal/app/main.py:1-3,41-50` (chỉ `/health`, `/api/projects`, static); không có form/mật khẩu |
| 3 | SSO là dịch vụ độc lập | **Yếu** | Có service riêng `psix-hub-auth`, nhưng dùng chung Postgres trả phí của DA4: `render.yaml:14-16` (`fromGroup: moviematch-db-shared`), `moviematch/render.yaml:39-41,63-68`, `auth/app/config.py:5-6` |
| 4 | Trang login nằm ở SSO | **Đạt** | `auth/app/main.py:141-144`; DA chuyển sang `AUTH/dang-nhap?return=` (`moviematch/app/static/hub.js`, `My-Hoa-da3/forecast_app/static/js/auth.js:7`) |
| 5 | Xác thực tập trung (điểm cộng) | **Đạt một phần** | RS256 + JWKS, DA tự xác minh không cần bí mật dùng chung (`packages/hub_auth_client`, 4 DA đều có `hub_auth_client.py`). Thiếu logout toàn cục/revoke/refresh (mục 3c) |
| 6 | Nút chuyển qua lại hub ↔ DA | **Yếu** | Chỉ có link về hub. DA4 sau bản UI mới **mất** nút "Trang chủ" trên header, chỉ còn link ở chân trang (`moviematch/app/templates/base.html`, footer). Không có thanh chuyển giữa các DA |
| 7 | API mô hình mô-đun, train/triển khai/bảo trì độc lập | **Đạt một phần** | Mỗi DA có repo, service, DB riêng. Chuẩn endpoint không đồng nhất (mục 3f) |
| 8 | Mô-đun CSDL độc lập | **Đạt** | DA1/DA2 có `db_api/` (mount `/db`), DA3 `forecast_app/db/`, DA4 PostgreSQL + `scripts/` |
| 9 | Tối ưu luồng xử lý (điểm cộng) | **Đạt** | DA4 tính similarity offline, runtime chỉ đọc 2 bảng; DA3 model ≤80 MB, buffer deque |
| 10 | Nhẹ, đủ chức năng | **Yếu** | 6 service Render free, cold start nối tiếp (mục 3e) |
| 11 | Bảo trì độc lập (train endpoint) | **Có rủi ro** | `POST /models/train` (DA2) và `/regression/train` (DA1) chỉ yêu cầu *bất kỳ* người dùng đăng nhập, không có scope admin (mục 3f) |

## 2. Kiến trúc hiện tại

```mermaid
flowchart LR
  U[Trình duyệt] --> P[psix-hub-portal\nchỉ link, /api/projects]
  U --> A[psix-hub-auth\n/dang-nhap /login /register\n/.well-known/jwks.json]
  U --> D1[DA1 Iris\nweb + /db]
  U --> D2[DA2 Ung thư vú\nweb + /db]
  U --> D3[DA3 PM2.5\nweb + consumer]
  U --> D4[DA4 MovieMatch\nweb + API]
  D1 & D2 & D3 & D4 -. tải JWKS, tự xác minh .-> A
  A --> PG[(Postgres của DA4\nschema hub_auth)]
  D4 --> PG2[(Postgres DA4\nschema public)]
  PG --- PG2
  D1 --> DB1[(iris-svm-db\nPostgres free)]
  D2 --> DB2[(SQLite, tạo lại mỗi lần chạy)]
  D3 --> DB3[(SQLite/Postgres DA3)]
  D3 --> SIM[Simulator giảng viên\nWS + HTTP]
```

```mermaid
sequenceDiagram
  participant U as Trình duyệt
  participant DA as Một DA (vd DA4)
  participant AU as Hub Auth
  U->>DA: bấm "Đăng nhập"
  DA-->>U: chuyển tới AUTH/dang-nhap?return=DA
  U->>AU: POST /login (username, password)
  AU-->>U: JWT RS256 (12h)
  U->>U: lưu token vào localStorage của AUTH
  AU-->>U: redirect DA#hub_token=JWT
  U->>DA: lưu localStorage của DA, xóa fragment
  U->>DA: API + Authorization: Bearer
  DA->>AU: (lần đầu / xoay khóa) GET JWKS
  DA-->>U: xác minh RS256 tại chỗ, tạo user cục bộ hub-<sub>
```

## 3. Kiểm tra từng điểm

### 3a. Auth dùng chung Postgres với DA4
- **Thực trạng:** `auth/app/db.py:8-13` tạo schema `hub_auth` trên DB do `SHARED_DATABASE_URL` trỏ tới; DB này là `moviematch-db` (gói `basic-256mb` trả phí, `moviematch/render.yaml:63-68`).
  Hệ quả: xóa/tạo lại DB của DA4 (vd hết hạn free, load seed `TRUNCATE`) có thể kéo theo `users` và **`signing_keys`** của SSO; token phát hành trước đó mất hiệu lực khi khóa bị sinh mới (`auth/app/keys.py:active_key`).
- **Sửa nhỏ nhất:** tạo Postgres riêng cho auth (Neon/Supabase free, hoặc Render Postgres riêng) và đặt `DATABASE_URL` cho `psix-hub-auth` (`config.py:5` đã ưu tiên `DATABASE_URL`, nên **không cần sửa code**).
- **Migrate:** (1) `pg_dump --schema=hub_auth` từ DB cũ; (2) restore vào DB mới (bảng `users`, `signing_keys`, `login_events`); (3) đổi env, redeploy; (4) kiểm tra `GET /.well-known/jwks.json` trả cùng `kid` (giữ khóa nên token cũ vẫn hợp lệ); (5) bỏ `fromGroup` khỏi `render.yaml`. Việc tạo DB và đặt env là **việc làm tay**.
- Ưu tiên: **Cao** (vì mất khóa = mất toàn bộ phiên + dính chung vòng đời với DA4). Công sức: 1–2 giờ.

### 3b. Trang login
- **Đã đạt** (xem lưu ý đầu tài liệu). Còn thiếu: token trả về qua **fragment** (`#hub_token=`) và lưu trong `localStorage` của từng DA (khóa khác nhau: DA4 `hub_token`, DA3 `airscope-auth`), nên XSS ở bất kỳ DA nào đọc được token 12h.
- **Đề xuất:** Authorization Code + PKCE: DA chuyển sang `AUTH/authorize?client_id&redirect_uri&code_challenge`, auth trả `?code=`, DA đổi code lấy token qua `POST /token` (backchannel hoặc fetch từ SPA). Whitelist `redirect_uri` đã có (`config.EXTRA_RETURN_ORIGINS`, `ui_config`). Công sức vừa (cần thêm bảng `auth_codes` ngắn hạn + sửa 4 DA).
- Ưu tiên: **Trung bình** (nâng bảo mật, điểm cộng "xác thực tập trung"; không bắt buộc cho chức năng).

### 3c. Logout toàn cục / revoke / refresh
- **Thực trạng:** token 12h (`config.py:8`, `security.py:26`), stateless; không có endpoint logout/refresh/revoke; "Đăng xuất" chỉ `localStorage.removeItem` tại DA đó (`moviematch/app/static/hub.js`, `auth/static/index.html` `$("#out")`). Đăng xuất ở DA4 **không** làm DA1–DA3 mất phiên (đúng như kịch bản E2E bạn muốn kiểm).
- **Đề xuất nhỏ nhất:** (1) auth giữ *session* (cookie `HttpOnly; Secure; SameSite=Lax` trên origin auth) → trang `/authorize` cấp lại token khi có session (silent re-auth bằng redirect); (2) access token **15 phút**, DA gọi lại `/authorize` khi hết hạn; (3) `POST /logout` xóa session và đưa `sid` vào danh sách thu hồi; (4) `GET /logout?return=` + iframe/redirect trên các DA, hoặc DA kiểm `sid` định kỳ qua `GET /session/check`.
  Vì DA verify offline bằng JWKS nên "mất phiên ngay" cần DA hỏi lại auth (hoặc chấp nhận trễ tối đa bằng TTL token ngắn).
- Ưu tiên: **Cao** (đúng điểm yếu đã nêu). Công sức: 1–2 ngày (auth + 4 DA + test).

### 3d. App switcher
- **Thực trạng:** chỉ link về portal (DA4 `base.html` footer; DA3 chưa kiểm lại nút). Portal có nút mở từng DA. Không có thanh dùng chung.
- **Đề xuất:** web component `hub-switcher.js` host trên portal (`portal/static/js/hub-switcher.js`), mỗi DA nhúng `<script src="https://psix-hub-portal.onrender.com/js/hub-switcher.js" defer>` + `<hub-switcher current="da4">`. Nội dung: Hub · DA1 · DA2 · DA3 · DA4 (lấy từ `/api/projects`, CORS cho GET) + trạng thái đăng nhập (đọc token để hiện tên). Đây vẫn là "chỉ link", không phá yêu cầu hub không chứa chức năng.
- Ưu tiên: **Cao** (rẻ, thấy ngay khi demo). Công sức: ~3 giờ (1 file + 4 thẻ script + CSP nếu có).

### 3e. Cold start
- **Thực trạng:** 6 service free (portal, auth, DA1–DA4). Portal README nói "kiểm tra sức khỏe các API song song (cache 25 s)" nhưng **mã hiện tại không làm** (`portal/app/main.py` chỉ có `/health` và `/api/projects`; `app.js` không gọi `health_url`) → README cũ lệch với mã.
  DA3 còn cần ~45 giây sau khi thức để đủ buffer, và phụ thuộc simulator (một service free khác).
- **Đề xuất:** (1) portal gọi song song `health_url` (no-cors `fetch` hoặc proxy `/api/status` phía server với timeout 3s, cache 25s) ngay khi mở trang để **đánh thức** cả 6; hiển thị chấm xanh/xám; (2) cron keep-alive (cron-job.org hoặc GitHub Actions `schedule`) ping `/health` mỗi 10–14 phút trong giờ demo; (3) hoặc dời **auth** sang VPS `iris.iamaris.vip` (không ngủ, cùng lúc giải quyết 3a). Lưu ý: keep-alive liên tục trên Render free làm cạn giờ miễn phí hàng tháng, nên bật có chủ đích trước buổi demo.
- Ưu tiên: **Cao** cho warm-up khi mở portal; keep-alive chỉ bật theo đợt. Công sức: 2–3 giờ.

### 3f. Chuẩn hóa API mô hình

| DA | `/health` | `/ready` | thông tin mô hình | reload/train | Thiếu |
|---|---|---|---|---|---|
| DA1 Iris | `app.py:141` (`healthy/unhealthy`, **không** đổi status code) | không | `/metrics` (`app.py:162`), `/regression/metrics` | `POST /regression/train` chỉ cần đăng nhập (`regression_api.py:72`) | `/ready` (503 khi chưa nạp), `/model/info` (version, ngày train), **scope admin** cho train |
| DA2 Ung thư vú | `app/main.py:166` (503 khi chưa nạp, có `model_version`) | dùng `/health` | `/metadata` (`main.py:176`), `/models/metrics` | `POST /models/train` chỉ cần đăng nhập (`dashboard_api.py:193`) | `/model/info` đồng nhất, **scope admin** cho train |
| DA3 PM2.5 | `forecast_app/main.py:100` | không (có `/api/v1/status`) | `/api/v1/model`, `/api/v1/metrics` | không có reload | `/ready` riêng, `/model/info` chuẩn, reload kiểm scope |
| DA4 MovieMatch | `main.py:164` (database, sso) | không | không (không có mô hình chạy lúc runtime; dữ liệu tính offline) | `scripts/load_to_postgres.py` offline | `/model/info` mô tả dữ liệu (số phim, ngày build, tham số), `/ready` |

- **Rủi ro cần chú ý (an ninh):** hai endpoint train của DA1/DA2 cho phép **bất kỳ tài khoản hub nào** chạy GridSearchCV nặng (chiếm CPU free, ghi đè `artifacts`). Người dùng hub được tạo tự do ở `/register` nên đây là điểm yếu thật. Đề xuất: thêm claim `role=admin`/`scope` vào JWT (đã có `role`, `security.py:25`) và kiểm trong dependency; tài khoản admin do `ensure_admins` đặt.
- Đề xuất chuẩn chung (không đổi logic mô hình): `GET /health` (liveness, luôn 200), `GET /ready` (200/503), `GET /model/info` → `{model_version, trained_at, metrics, data}`; `POST /model/reload` yêu cầu `role=admin`.
- Ưu tiên: **Cao** cho khóa train bằng admin; **Trung bình** cho chuẩn hóa endpoint. Công sức: 3–4 giờ cho 4 DA.

## 4. Các vấn đề khác phát hiện
1. **CORS auth mặc định `*`** (`config.py:11`) nếu quên đặt `CORS_ORIGINS`; `render.yaml` có đặt riêng portal, nhưng DA gọi `/login` trực tiếp cần có trong danh sách. Nên chốt danh sách origin rõ ràng.
2. **Giới hạn đăng nhập sai nằm trong RAM** (`auth/app/main.py:_fail`): reset khi restart/ngủ, đủ cho demo, không bền với nhiều worker.
3. **README portal lệch mã** (health song song) và `scripts/smoke_prod.py` (21 kiểm tra) mình **chưa chạy**; nên chạy lại sau mỗi thay đổi lớn.
4. **Email thật trong lịch sử git:** các commit gần đây của `moviematch`, `portfolio-hub` và `air-quality-forecast-platform` mang email cá nhân (lịch sử cũ đã bị viết lại sang noreply). Cần quyết định có viết lại + force-push không.
5. **DA2 dùng SQLite tạo lại mỗi lần chạy** (render.yaml ghi chú) nên lịch sử/tài khoản cục bộ của DA2 mất khi service ngủ rồi tái tạo; tài khoản hub (`hub-<sub>`) vẫn ổn vì nguồn gốc ở auth.

## 5. Việc ưu tiên (điểm cộng / công sức)

| Thứ tự | Việc | Điểm cộng | Công sức |
|---|---|---|---|
| 1 | Khóa train/reload DA1, DA2 bằng `role=admin` | An ninh, "bảo trì độc lập" | 1–2 giờ |
| 2 | Auth sang Postgres riêng (3a) | "SSO độc lập" (điểm yếu số 1) | 1–2 giờ + việc tay tạo DB |
| 3 | App switcher dùng chung (3d) | Nút qua lại, dễ thấy khi demo | ~3 giờ |
| 4 | Warm-up khi mở portal + chấm trạng thái (3e) | Trải nghiệm demo | 2–3 giờ |
| 5 | Chuẩn `/ready`, `/model/info` cho 4 DA (3f) | Mô-đun hoá, chuẩn hóa | 3–4 giờ |
| 6 | Session + token ngắn + refresh + logout toàn cục (3c) | Xác thực tập trung đúng nghĩa | 1–2 ngày |
| 7 | Authorization Code + PKCE (3b) | Bảo mật, sáng tạo | 1 ngày |
| 8 | Script E2E: login hub → DA3 không login lại → logout ở DA4 → DA1 mất phiên | Kiểm chứng (chỉ đạt hết sau mục 6) | ~3 giờ |

## 6. Cần bạn quyết định trước Phase 1
- Auth chuyển sang **Neon/Supabase** hay **Render Postgres riêng** hay **VPS iris.iamaris.vip**?
- Mức logout: chấp nhận **TTL token ngắn (15 phút)** hay cần mất phiên *ngay* (phải hỏi auth mỗi request/định kỳ)?
- Có làm PKCE ở lần này không, hay để sau mục 1–6?
- Có viết lại email trong lịch sử git (force-push) không?

*Phase 0 dừng tại đây; chưa sửa gì trong 5 repo.*

---
## Trạng thái Phase 1 (cập nhật)
| Việc | Trạng thái | Ghi chú |
|---|---|---|
| Khóa train DA1/DA2 bằng `role=admin` | **Xong, có test** (nhánh `feat/hub-phase1` của `iris-svm-fastapi`, `breast-cancer-svm`) | 403 với tài khoản thường; `username` do người dùng chọn không cho quyền |
| `/ready`, `/model/info` cho DA1–DA4 | **Xong, có test** | DA4 không có mô hình runtime nên trả mô tả dữ liệu/thuật toán |
| App switcher dùng chung | **Xong** (portal + nhúng vào 4 DA) | Đã chạy thử với DA4 cục bộ; chưa thử trên production |
| Warm-up + trạng thái ở portal | **Xong, có test** | `/api/status`, cache 25 s |
| Auth sang Postgres riêng | **Chưa** (cần tạo DB tay) | Đã có `scripts/migrate_auth_db.py` (chạy thử/ghi) |
| Logout toàn cục (sessions, `/session`, `/logout`) | **Xong, có test** | Thu hồi phía trình duyệt qua hub-switcher; backend DA vẫn nhận JWT tới hết hạn |
| Access token 15 phút + refresh | **Chưa** | Cần sửa front-end 4 DA; làm sau khi chốt |
| Authorization Code + PKCE | **Chưa** | |
| E2E logout một nơi → DA khác mất phiên | **Xong** | `scripts/e2e_sso.py` kiểm thu hồi phiên; việc xoá token ở từng DA do hub-switcher thực hiện |
