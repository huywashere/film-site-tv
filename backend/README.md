# FlexPhim TV - Golang High-Performance Backend

Backend chuyên dụng siêu nhẹ, tốc độ cao được xây dựng bằng **Golang** cho ứng dụng **FlexPhim TV**.

## 🚀 Điểm Nổi Bật

- **Siêu nhẹ & Tiết kiệm tài nguyên**: Tiêu thụ **chỉ ~10MB - 15MB RAM**, một VPS 1GB RAM giá rẻ có thể phục vụ hàng chục nghìn lượt kết nối đồng thời.
- **Tốc độ phản hồi cực nhanh**: Tích hợp bộ nhớ đệm đa tầng trong RAM (In-Memory TTL Caching) với `sync.RWMutex`, giảm tải 95% request ra ngoài.
- **Tương thích 100% chuẩn NetPhim TV API**: Triển khai đầy đủ các endpoint theo hợp đồng `@netphim/tv-contracts` và `@netphim/tv-api-client`.
- **Hỗ trợ Ghép nối thiết bị không dây (OAuth Device Flow)**: Cho phép Smart TV tạo mã QR / mã 6-8 chữ số để người dùng quét camera điện thoại đăng nhập tức thì.
- **CORS mở rộng**: Tự động cấu hình CORS cho phép TV WebView và trình duyệt kết nối trực tiếp.

---

## 📡 Danh Sách API Endpoints

### 1. Trạng thái & Kiểm tra sức khỏe (Health Check)
- `GET /health` hoặc `GET /api/v1/health`

### 2. Dữ liệu Trang chủ & Phim cho Smart TV
- `GET /api/v1/tv/home`: Dữ liệu trang chủ gồm Hero Spotlight và 5 hàng phim theo chuẩn thiết kế Cno.to (`top10`, `split`, `landscape`, `standard`).
- `GET /api/v1/tv/catalog?kind=...&q=...&page=...`: Danh mục phim (phim bộ, phim lẻ, anime, mới cập nhật) và tìm kiếm theo từ khóa.
- `GET /api/v1/tv/movies/{slug}`: Chi tiết phim, danh sách máy chủ, tập phim M3U8/Embed và phim tương tự.

### 3. Ghép Nối Thiết Bị Không Dây (Device Pairing Flow)
- `POST /api/v1/tv/device/start`: TV gọi để lấy `userCode` và `deviceCode`.
- `POST /api/v1/tv/device/poll`: TV thăm dò trạng thái xem người dùng đã phê duyệt chưa.
- `POST /api/v1/tv/device/approve`: Điện thoại/máy tính gọi để xác nhận đăng nhập bằng `userCode`.
- `POST /api/v1/tv/device/refresh`: Làm mới token phiên đăng nhập.

### 4. Tài Khoản & Lịch Sử Xem
- `GET /api/v1/auth/me`: Thông tin người dùng đang đăng nhập.
- `GET /api/v1/users/me/watch-history`: Lấy lịch sử xem dở (kèm số tập, thời lượng, tiến độ giây).
- `PUT /api/v1/users/me/watch-history`: Lưu tiến độ xem từ TV.
- `DELETE /api/v1/users/me/watch-history?movieId=...`: Xóa phim khỏi lịch sử.
- `GET /api/v1/users/me/watchlist`: Lấy danh sách xem sau.
- `PUT /api/v1/users/me/watchlist`: Thêm phim vào xem sau.
- `PUT /api/v1/users/me/watchlist/remove`: Bỏ phim khỏi xem sau.

---

## 🛠️ Hướng Dẫn Sử Dụng

### 1. Chạy trực tiếp trên máy cục bộ (Windows / Linux / macOS)
```bash
cd backend
go run ./cmd/server
```
Server sẽ khởi động tại: `http://localhost:8080`.

### 2. Biên dịch thành 1 file nhị phân độc lập duy nhất (Single Binary)
```bash
cd backend
go build -o bin/flexphim-tv-backend.exe ./cmd/server
```
*(Trên Linux: `go build -o bin/flexphim-tv-backend ./cmd/server`)*.

### 3. Chạy bằng Docker
```bash
cd backend
docker build -t flexphim-tv-backend .
docker run -d -p 8080:8080 --name flexphim-backend flexphim-tv-backend
```

### 4. Chạy kiểm thử tự động (Unit Tests)
```bash
cd backend
go test -v ./...
```
