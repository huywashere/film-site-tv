# NetPhim TV workspace rules

- Never push code unless the user explicitly requests it.
- TV interaction is remote-first. Every interactive element must be reachable by D-pad.
- Preserve a visible focus state and restore focus after navigation.
- Animate only transform and opacity. Honor prefers-reduced-motion.
- Keep the TV client independent from individual movie providers. Use the versioned NetPhim API contract.
- Never commit signing certificates, API secrets, playback tokens, APKs, AABs, WGTs, or IPKs.
- Validate long-running playback on physical devices before calling a release stable.

## Video Playback Guidelines (Netflix-Grade TV Standard)
- Playback controls must be remote-first:
  - `Enter / Space`: Toggle Play/Pause with center visual pulse indicator.
  - `ArrowLeft / ArrowRight`: Seek 10s with scrub preview tooltip; hold to fast seek.
  - `ArrowUp / ArrowDown`: Toggle OSD HUD or open Episodes Drawer.
  - `Escape / Back`: Close active dialogs (PIP, Drawer) or exit player and restore focus to the catalog.
- HLS Engine Tuning: Enforce `maxBufferLength: 30`, `maxMaxBufferLength: 60`, and `startFragPrefetch: true` for zero-stall playback on TV networks.
- Next Episode Transitions: Display seamless PIP countdown card during credits window (last 35s) with automatic advance.
- Zero Push Rule: Never push code to Git without explicit user confirmation.

## Netflix & Apple TV UI Standards (Anti-Slop TV Design)
- **Cấm giao diện generic/AI-slop**: Tuyệt đối không dùng các nút phẳng đơn điệu, thanh gradient thô cứng hay lưới thẻ đồng dạng thiếu nhịp điệu thị giác.
- **Apple TV+ Floating Frosted Glass**:
  - Thanh điều hướng (Top bar) và các thành phần nổi phải dùng kính mờ cao cấp (`backdrop-filter: blur(28px) saturate(180%)`), viền phản quang vi mô (`1px solid rgba(255,255,255,0.12)`).
  - Nút focus có hiệu ứng phát sáng nhẹ (Luminous focus glow) với thời gian chuyển tiếp mượt mà dạng spring (`cubic-bezier(0.19, 1, 0.22, 1)`).
- **Hero Cinematic Spotlight**:
  - Dùng gradient che phủ đa tầng (Multi-layered vignette): tối dần về đáy và cạnh trái để tôn vinh văn bản, nhưng giữ 60% không gian cho ảnh nền điện ảnh chất lượng cao.
  - Dải thông tin bổ trợ bắt buộc: Nhãn thể loại tinh tế, huy hiệu độ nét cao (`4K ULTRA HD`, `Dolby Vision / Atmos`, `5.1`), điểm đánh giá độ phù hợp (Match Score), nhãn giới hạn độ tuổi (`T16`/`18+`).
  - Nút "Xem ngay": Solid white pill sang trọng với chữ đen tương phản cao; Nút phụ: Glass pill trong suốt cao cấp.
- **Card & Rails Đa Nhịp Điệu (Rhythm & Depth)**:
  - Phân loại card: Card 16:9 landscape cho mục "Tiếp tục xem" có thanh tiến trình; Card 2:3 cinematic poster cho các mục danh mục phim.
  - Hàng "Top 10 hôm nay": Sử dụng số thứ tự kim loại lớn (Stylized Metallic Numerals 1-10) đặt cạnh card chuẩn phong cách Netflix.
  - Hiệu ứng Focus Apple TV: Phóng to (`scale(1.08)`), viền trắng 3px tinh khiết, đổ bóng đổ màu theo tone phim (`ambient colored shadow`) và vệt sáng ánh kim (specular sheen) trên bề mặt thẻ.


