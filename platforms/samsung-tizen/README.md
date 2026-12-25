# FlexPhim TV cho Samsung (Tizen)

Cùng ứng dụng TV với bản Android (`apps/tv-ui`), đóng gói thành file `.wgt`.

- **TV hỗ trợ:** Samsung đời 2022 trở lên (Tizen 6.5, Chromium 85+). Máy cũ hơn hiện màn hình báo "TV này chưa chạy được FlexPhim TV".
- **Remote:** phím mũi tên, OK, Back và các phím media (đã đăng ký với `tvinputdevice`). Ở màn hình chính, bấm Back hai lần để thoát.
- **Phát phim:** nguồn m3u8 phát bằng player web (hls.js); nguồn embed mở trình phát của nhà cung cấp.

Samsung chỉ cài file `.wgt` **đã ký bằng chứng chỉ Samsung** gắn với TV của bạn, nên bước ký phải làm trên máy có Tizen Studio.

## Chuẩn bị một lần

1. Cài [Tizen Studio](https://developer.tizen.org/development/tizen-studio/download) (bản có CLI), rồi trong **Package Manager** cài *Samsung Certificate Extension* và *TV Extensions*.
2. Trên TV: vào **Apps**, bấm lần lượt `1 2 3 4 5` trên remote để mở Developer Mode, bật **On**, nhập IP máy tính, khởi động lại TV.
3. Trong Tizen Studio, **Device Manager**: thêm TV theo IP (cổng 26101) và kết nối.
4. **Certificate Manager**: tạo chứng chỉ loại **Samsung** (đăng nhập tài khoản Samsung), chọn TV vừa kết nối để thêm DUID của TV. Đặt tên profile, ví dụ `flexphim`.

## Tạo và ký file .wgt

```powershell
pnpm build
$env:TIZEN_CLI = "C:\tizen-studio\tools\ide\bin\tizen.bat"
$env:TIZEN_SECURITY_PROFILE = "flexphim"
pnpm package:tizen
```

File nằm ở `platforms/samsung-tizen/out/FlexPhim TV.wgt`. Không đặt hai biến trên thì script chỉ chuẩn bị thư mục `platforms/samsung-tizen/build/` (GitHub Actions cũng đưa thư mục này vào release dưới tên `FlexPhim-TV-Samsung-project.zip`); khi đó ký bằng lệnh `tizen package -t wgt -s flexphim -- <thư mục>`.

## Cài lên TV

```powershell
C:\tizen-studio\tools\sdb.exe connect <IP-của-TV>
C:\tizen-studio\tools\ide\bin\tizen.bat install -n "platforms/samsung-tizen/out/FlexPhim TV.wgt"
```

App hiện trong mục Apps của TV. Muốn phát hành cho mọi người cần gửi duyệt lên Samsung Seller Office.
