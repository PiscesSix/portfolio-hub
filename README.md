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
