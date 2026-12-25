# FlexPhim TV cho LG (webOS)

Cùng ứng dụng TV với bản Android (`apps/tv-ui`), đóng gói thành file `.ipk`.

- **TV hỗ trợ:** LG đời 2022 trở lên (webOS 22, Chromium 87+). Máy cũ hơn hiện màn hình báo "TV này chưa chạy được FlexPhim TV".
- **Remote:** phím mũi tên, OK, Back và các phím media (Play/Pause, tua) đều dùng được. Ở màn hình chính, bấm Back hai lần để thoát.
- **Phát phim:** nguồn m3u8 phát bằng player web (hls.js); nguồn embed mở trình phát của nhà cung cấp.

## Tạo file .ipk

```powershell
pnpm build
pnpm package:webos
```

File nằm ở `platforms/lg-webos/out/top.flexphim.tv_<phiên bản>_all.ipk`. Mỗi lần build trên GitHub Actions cũng tạo sẵn `FlexPhim-TV-LG.ipk` trong release.

## Cài lên TV (chế độ nhà phát triển)

1. Tạo tài khoản miễn phí tại [webostv.developer.lge.com](https://webostv.developer.lge.com).
2. Trên TV: mở LG Content Store, cài app **Developer Mode**, đăng nhập bằng tài khoản trên, bật **Dev Mode Status** và **Key Server**, rồi khởi động lại TV.
3. Trên máy tính (cùng mạng Wi-Fi với TV):

   ```powershell
   npx -p @webos-tools/cli ares-setup-device
   ```

   Chọn *add*, nhập IP hiện trong app Developer Mode, cổng `9922`, user `prisoner`. Sau đó lấy khoá:

   ```powershell
   npx -p @webos-tools/cli ares-novacom --device tv --getkey
   ```

   Nhập passphrase hiện trên màn hình TV.
4. Cài và mở:

   ```powershell
   npx -p @webos-tools/cli ares-install --device tv platforms/lg-webos/out/top.flexphim.tv_1.0.0_all.ipk
   npx -p @webos-tools/cli ares-launch --device tv top.flexphim.tv
   ```

Chế độ nhà phát triển hết hạn sau 50 giờ; mở app Developer Mode và bấm **Extend** để gia hạn (app đã cài sẽ bị gỡ nếu để hết hạn). Muốn phát hành cho mọi người cần gửi duyệt lên LG Content Store.
