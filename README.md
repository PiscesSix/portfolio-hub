# Portfolio Hub (DA1–DA4)

Web trung tâm giới thiệu 4 dự án học máy, kèm **dịch vụ xác thực tập trung** dùng chung cho mọi dự án.

| Mô-đun | Thư mục | Vai trò |
|---|---|---|
| Hub Auth | `auth/` | Đăng ký/đăng nhập, cấp JWT **RS256**, công khai khóa tại `/.well-known/jwks.json`; DB riêng (`users`, `signing_keys`, `login_events`) |
| Portal | `portal/` | Giới thiệu bản thân, danh mục DA1–DA4 (`projects.json`), kiểm tra sức khỏe các API song song (cache 25 s), form đăng nhập |
| Client xác minh | `packages/hub_auth_client/` | Một file (PyJWT) để dự án bất kỳ tự xác minh token bằng JWKS, không giữ bí mật dùng chung |

## Luồng đăng nhập (SSO)
1. Ứng dụng gửi người dùng tới `PORTAL/#/dang-nhap?return=<URL ứng dụng>`.
2. Portal gọi Hub Auth (`POST /login`), nhận JWT, rồi chuyển về ứng dụng kèm `#hub_token=…` (fragment, không vào log server).
3. Ứng dụng lưu token, gửi `Authorization: Bearer`, và tự xác minh chữ ký bằng JWKS (đã cache; làm mới khi xoay khóa).
Portal chỉ cho phép `return` về origin có trong `projects.json`.

## Chạy local
```bash
pip install -r auth/requirements.txt -r portal/requirements.txt pytest
python -m pytest tests            # 3 test của Hub Auth
cd auth   && uvicorn app.main:app --port 8001        # SQLite tự tạo (auth_dev.db)
cd portal && HUB_AUTH_URL=http://localhost:8001 uvicorn app.main:app --port 8000
```

## Triển khai (Render)
`render.yaml` tạo `hoa-hub-auth` và `hoa-hub-portal`. `DATABASE_URL` của Hub Auth là **database riêng `hub_auth`** trên
cùng Postgres Render với MovieMatch: chạy `scripts/provision_db.py` một lần (cần External URL, không commit), sau đó dán
Internal URL (đổi tên database thành `hub_auth`) vào Environment của `hoa-hub-auth`.

## Bảo mật
Mật khẩu băm bcrypt (cost 12); khóa riêng RS256 chỉ nằm trong DB của Hub Auth; giới hạn 5 lần đăng nhập sai / 5 phút / (IP, tên);
token 12 giờ; CORS chỉ cho origin của portal (đặt `CORS_ORIGINS`).
