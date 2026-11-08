# FlexPhim TV

Ứng dụng xem phim chuyên dụng cho Smart TV (Android TV, Google TV, Samsung Tizen và LG webOS) điều khiển Remote-first với giao diện điện ảnh chuẩn Apple TV+ và Netflix.

## Tính năng đã hoàn thiện

- **Giao diện chuẩn Apple TV+ & Netflix**: Kính mờ cao cấp (`backdrop-filter: blur(28px)`), viền phản quang vi mô, Hero Cinematic Spotlight đa tầng và hiệu ứng Focus Luminous Glow mượt mà.
- **Điều khiển Remote-first (Spatial Navigation)**: Tự do điều hướng 100% bằng D-pad 4 hướng trên điều khiển từ xa, ghi nhớ và phục hồi focus chính xác khi đóng mở dialog/drawer/player.
- **Bàn phím ảo trên màn hình (On-Screen Keyboard - OSK)**: Thiết kế 2 cột chuẩn YouTube TV, hỗ trợ phím chữ A-Z, số 0-9, các phím chức năng, thẻ gợi ý tìm kiếm nhanh và Tìm kiếm bằng giọng nói tiếng Việt.
- **Trình phát Video Netflix-Grade**:
  - HLS engine tối ưu bộ đệm TV (`maxBufferLength: 30`, `maxMaxBufferLength: 60`, `startFragPrefetch: true`).
  - Menu Cài đặt phát: Tùy biến cỡ chữ phụ đề (Nhỏ 22px / Vừa 32px / Lớn 44px) kèm nền mờ chống lóa, tỷ lệ khung hình (16:9, Phóng to cắt viền, Kéo đầy), chất lượng video ABR (1080p, 720p...), tốc độ phát (0.75x - 1.5x).
  - Tự động chuyển tập tiếp theo mượt mà kèm PIP đếm ngược 35s cuối phim.
  - Tự động chuyển nguồn khi link phát bị lỗi (Auto-Failover).
- **Lưu trữ phiên bền vững & Guest Mode**:
  - Token đăng nhập tự động lưu trong `localStorage`, không bị mất phiên khi tắt nguồn TV.
  - Người dùng chưa đăng nhập vẫn được lưu lịch sử xem và danh sách xem sau trực tiếp vào bộ nhớ TV.
- **Đóng gói đa nền tảng**:
  - **Android TV / Google TV**: Lớp shell Leanback hoàn chỉnh (`platforms/android-tv`) kèm Banner TV 16:9, App Icon và Splash Screen khởi động ngay tức thì.
  - **Samsung Tizen**: Cấu hình `config.xml` và icon 512x512.
  - **LG webOS**: Cấu hình `appinfo.json`, `icon.png` và `largeIcon.png`.

## Yêu cầu môi trường

- Node.js 22 trở lên
- pnpm 9.5.0

## Phát triển tại máy cục bộ (Local Development)

```bash
cp .env.example .env
pnpm install
pnpm dev
```

Mở trình duyệt tại `http://localhost:4173`. Dùng các phím mũi tên để giả lập Remote TV, phím `Enter` để chọn, phím `Escape` hoặc `Backspace` để quay lại.

## Đóng gói ứng dụng cho Android TV (.apk)

1. **Tạo tài nguyên thương hiệu & đồng bộ mã nguồn:**
   ```bash
   pnpm generate:icons   # Trích xuất icon từ SVG sang tất cả platform
   pnpm build            # Build mã nguồn giao diện TV
   pnpm sync:android      # Đồng bộ assets vào Android TV project
   ```

2. **Xuất file APK:**
   - Mở thư mục `platforms/android-tv` bằng **Android Studio**.
   - Chọn **Build** > **Build Bundle(s) / APK(s)** > **Build APK(s)**.
   - File APK xuất ra tại: `platforms/android-tv/app/build/outputs/apk/debug/app-debug.apk`.

3. **Cài đặt lên TV:**
   - Cắm USB chứa file `.apk` vào TV và bấm Cài đặt.
   - Hoặc đưa link APK lên web và dùng mã 6 chữ số của app **Downloader by AFTVnews** để cài trực tiếp trên TV.

## Kiểm tra chất lượng (Quality Gate)

```bash
# Kiểm tra toàn bộ Lint, Typecheck, Unit tests và Build
pnpm check

# Kiểm tra toàn diện bao gồm cả 16 bài test E2E Playwright
pnpm check:release
```
