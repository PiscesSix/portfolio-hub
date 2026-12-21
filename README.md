# Portfolio Hub (DA1–DA4)

Web trung tâm giới thiệu 4 dự án học máy, kèm **dịch vụ xác thực tập trung** dùng chung cho mọi dự án.

| Mô-đun | Thư mục | Vai trò |
|---|---|---|
| Hub Auth | `auth/` | Đăng ký/đăng nhập, cấp JWT **RS256**, công khai khóa tại `/.well-known/jwks.json`; DB riêng (`users`, `signing_keys`, `login_events`) |
| Portal | `portal/` | Giới thiệu bản thân, danh mục DA1–DA4 (`projects.json`), kiểm tra sức khỏe các API song song (cache 25 s), form đăng nhập |
| Client xác minh | `packages/hub_auth_client/` | Một file (PyJWT) để dự án bất kỳ tự xác minh token bằng JWKS, không giữ bí mật dùng chung |

## Kiến trúc
```mermaid
flowchart LR
  U[Trình duyệt] --> P[Portal: chỉ link + /api/status]
  U --> A[Hub Auth: /dang-nhap, JWKS]
  U --> D1[DA1] & D2[DA2] & D3[DA3] & D4[DA4]
  P -. health song song, cache 25s .-> A & D1 & D2 & D3 & D4
  D1 & D2 & D3 & D4 -. JWKS, xác minh RS256 .-> A
  U -. hub-switcher.js từ portal .-> D1 & D2 & D3 & D4
```

## Luồng đăng nhập (SSO)
1. Ứng dụng gửi người dùng tới `AUTH/dang-nhap?return=<URL ứng dụng>` (trang đăng nhập nằm ở Hub Auth; portal không giữ mật khẩu).
2. Hub Auth xác thực, cấp JWT rồi chuyển về ứng dụng kèm `#hub_token=…` (fragment, không vào log server).
3. Ứng dụng lưu token, gửi `Authorization: Bearer`, và tự xác minh chữ ký bằng JWKS (đã cache; làm mới khi xoay khóa).
Hub Auth chỉ cho phép `return` về origin có trong danh sách ứng dụng (`APPS`) hoặc `EXTRA_RETURN_ORIGINS`.

## Chạy local
```bash
pip install -r auth/requirements.txt -r portal/requirements.txt pytest
python -m pytest tests            # 3 test của Hub Auth
cd auth   && uvicorn app.main:app --port 8001        # SQLite tự tạo (auth_dev.db)
cd portal && HUB_AUTH_URL=http://localhost:8001 uvicorn app.main:app --port 8000
```

## Triển khai (Render)
`render.yaml` tạo `psix-hub-auth` và `psix-hub-portal`. Hub Auth nhận `SHARED_DATABASE_URL` từ env group `moviematch-db-shared`
(do Blueprint của MovieMatch tạo) và chỉ dùng **schema riêng `hub_auth`**: bảng của auth tách hoàn toàn bảng của DA4, không cần dán mật khẩu.

## Bảo mật
Mật khẩu băm bcrypt (cost 12); khóa riêng RS256 chỉ nằm trong DB của Hub Auth; giới hạn 5 lần đăng nhập sai / 5 phút / (IP, tên);
token 12 giờ; CORS chỉ cho origin của portal (đặt `CORS_ORIGINS`).

## Địa chỉ đang chạy
| Thành phần | URL |
|---|---|
| Portal | https://psix-hub-portal.onrender.com |
| Hub Auth (Swagger) | https://psix-hub-auth.onrender.com/docs |
| DA1 Iris | https://iris-svm-fastapi-uvo0.onrender.com (API rút gọn trên VPS: https://iris.iamaris.vip/docs) |
| DA2 Ung thư vú | https://breast-cancer-svm-api-f2qq.onrender.com |
| DA3 PM2.5 realtime | https://air-quality-forecast-platform-uus0.onrender.com |
| DA4 MovieMatch (không realtime) | https://moviematch-api-fqmq.onrender.com |

Kiểm tra toàn hệ thống trên production: `python scripts/smoke_prod.py` (21 kiểm tra).
Hạ tầng Render của Hub Auth/Portal được khai báo trong `render.yaml` của kho `moviematch` (chung PostgreSQL, schema riêng).

## Cấu trúc sau khi tách dịch vụ
- **portal/** – trang giới thiệu bản thân và 4 dự án; chỉ gồm các đường liên kết, không có đăng nhập hay quản trị.
- **auth/** – dịch vụ đăng nhập độc lập (có giao diện riêng tại `/dang-nhap`, API `/login` `/register`, JWKS); ứng dụng chuyển người dùng sang đây qua `?return=` rồi nhận token ở `#hub_token=`.
- Mỗi ứng dụng DA1–DA4 có nút “Trang chủ” trỏ về portal; portal có nút mở từng ứng dụng và dịch vụ đăng nhập.

## Phase 1 (nâng cấp theo AUDIT.md)
- **Thanh chuyển DA dùng chung:** `portal/static/js/hub-switcher.js` (web component, Shadow DOM). Mỗi DA nhúng `<script src="https://psix-hub-portal.onrender.com/js/hub-switcher.js" defer>` và `<hub-switcher current="da4" token-key="hub_token">`. Chỉ là link + chấm trạng thái + trạng thái đăng nhập; không chứa chức năng của DA.
- **Trạng thái & warm-up:** `GET /api/status` của portal kiểm tra song song `/health` của auth + 4 DA (timeout 4 s, cache 25 s). Mở portal là đánh thức cả 5 service; trang hiển thị chấm xanh/cam.
- **Phân quyền train:** DA1 `/regression/train` và DA2 `/models/train` chỉ cho quản trị (403 với tài khoản thường). Quản trị = tài khoản cục bộ trong `SQL_VIEWER_USERS` hoặc tài khoản Hub có claim `role=admin` do Hub Auth ký. Đặt quyền bằng cách `UPDATE users SET role='admin' WHERE username='...'` trong DB của Hub Auth.
- **Chuẩn API mô hình:** cả 4 DA có `GET /ready` (200/503) và `GET /model/info` (`service`, `model_version`, `trained_at`, metrics). `/health` vẫn là liveness cho Render.
- **Auth DB riêng:** chưa chuyển (cần tạo DB tay). Script `scripts/migrate_auth_db.py` giữ nguyên `signing_keys` để token cũ còn hợp lệ; chạy thử không ghi, thêm `--apply` để ghi.
- **Kiểm tra E2E:** `python scripts/e2e_sso.py` (cần mạng, chạy sau khi các repo đã deploy).
- **Logout toàn cục:** token có claim `sid`; `GET /session` (200/401) và `POST /logout` ở Hub Auth. `hub-switcher` hỏi `/session` khi mở trang, khi quay lại tab và mỗi 60 s; phiên bị thu hồi thì xoá token ở DA đó. Giới hạn: backend các DA vẫn nhận JWT tới khi hết hạn (12 h), nên đây là thu hồi phía trình duyệt, chưa phải kiểm tra phía server.
- **Chưa làm:** refresh token / access token 15 phút (cần sửa front-end cả 4 DA) và Authorization Code + PKCE (AUDIT.md 3b).
