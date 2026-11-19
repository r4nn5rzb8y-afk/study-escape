# Requirements — Tự tạo phòng (Custom Escape Room)

## Tổng quan tính năng

Cho phép bất kỳ người dùng đã đăng nhập (giáo viên hoặc học sinh) tạo một phòng Escape Room riêng bằng cách nhập tiêu đề phòng, soạn 5 câu hỏi trắc nghiệm (mỗi câu 4 lựa chọn), và xuất bản phòng để chia sẻ bằng mã phòng 6 ký tự. Người khác nhập mã phòng để tham gia chơi bằng game engine hiện tại (5 ổ khóa, bảng mật mã, hẹn giờ, hệ sao).

---

## Yêu cầu chức năng

### REQ-01 — Truy cập trang tạo phòng

**Mô tả:** Người dùng đã đăng nhập có thể truy cập trang tạo phòng từ navigation hoặc trang chủ.

**Tiêu chí chấp nhận:**
- AC-01a: Khi đã đăng nhập, trên nav của `index.html` và `topics.html` xuất hiện nút "✏️ Tạo phòng". Nhấn nút → chuyển sang `create.html`.
- AC-01b: Khi chưa đăng nhập, nhấn nút "✏️ Tạo phòng" → chuyển sang `auth.html` với thông báo "Đăng nhập để tạo phòng riêng của bạn".
- AC-01c: Truy cập trực tiếp `create.html` khi chưa đăng nhập → redirect về `auth.html`.

---

### REQ-02 — Nhập thông tin phòng

**Mô tả:** Người tạo điền tiêu đề, chủ đề tự do và chọn thời gian giới hạn cho phòng.

**Tiêu chí chấp nhận:**
- AC-02a: Form có trường "Tiêu đề phòng" (bắt buộc, tối đa 60 ký tự). Bỏ trống → hiện thông báo lỗi inline.
- AC-02b: Form có trường "Mô tả ngắn" (tùy chọn, tối đa 120 ký tự).
- AC-02c: Form có dropdown chọn thời gian: 7 phút / 10 phút / 15 phút (mặc định 10 phút).
- AC-02d: Tiêu đề phòng hiển thị realtime ở preview phía trên form khi người dùng gõ.

---

### REQ-03 — Soạn 5 câu hỏi trắc nghiệm

**Mô tả:** Người tạo nhập đúng 5 câu hỏi. Mỗi câu có câu hỏi, 4 lựa chọn, và chỉ định đáp án đúng.

**Tiêu chí chấp nhận:**
- AC-03a: Form hiển thị 5 khối câu hỏi đánh số từ 1 đến 5, mỗi khối gồm: ô nhập nội dung câu hỏi (bắt buộc, tối đa 200 ký tự), 4 ô nhập lựa chọn A/B/C/D (mỗi ô tối đa 80 ký tự), và radio button chọn đáp án đúng.
- AC-03b: Nút "📤 Xuất bản" bị vô hiệu hóa (disabled) cho đến khi tất cả 5 câu hỏi có nội dung, 4 lựa chọn đầy đủ, và đáp án đúng được chọn.
- AC-03c: Trường bỏ trống khi nhấn xuất bản → highlight viền đỏ từng trường lỗi kèm thông báo cụ thể.
- AC-03d: Người tạo có thể thêm giải thích (explanation) tùy chọn cho mỗi câu (tối đa 200 ký tự) — hiển thị sau khi trả lời trong game.

---

### REQ-04 — Xuất bản và tạo mã phòng

**Mô tả:** Sau khi điền đầy đủ, người tạo xuất bản phòng và nhận mã phòng 6 ký tự để chia sẻ.

**Tiêu chí chấp nhận:**
- AC-04a: Nhấn "📤 Xuất bản" → hiển thị spinner trong lúc lưu lên Firestore.
- AC-04b: Lưu thành công → hiển thị modal thành công chứa mã phòng 6 ký tự (chữ hoa và số, ví dụ: `AB3X7K`). Mã được sinh ngẫu nhiên và đảm bảo không trùng với mã đã tồn tại trong Firestore.
- AC-04c: Modal thành công có nút "📋 Sao chép mã" — nhấn → mã được copy vào clipboard và nút đổi thành "✓ Đã sao chép".
- AC-04d: Modal có nút "▶ Chơi thử ngay" → chuyển sang `room.html` với phòng vừa tạo.
- AC-04e: Nếu lưu thất bại (lỗi mạng/Firestore) → hiển thị thông báo lỗi inline, không đóng form.

---

### REQ-05 — Tham gia phòng bằng mã

**Mô tả:** Người chơi nhập mã phòng 6 ký tự để tham gia phòng do người khác tạo.

**Tiêu chí chấp nhận:**
- AC-05a: Trên `index.html` và `topics.html` có ô nhập "Nhập mã phòng" và nút "🚀 Tham gia". Ô tự động chuyển thành chữ hoa khi nhập.
- AC-05b: Nhập mã hợp lệ (đúng 6 ký tự, phòng tồn tại trong Firestore) → chuyển sang `room.html` với dữ liệu phòng custom.
- AC-05c: Nhập mã không tồn tại → hiển thị thông báo lỗi "Không tìm thấy phòng. Kiểm tra lại mã." ngay dưới ô nhập, không chuyển trang.
- AC-05d: Nhập mã ngắn hơn 6 ký tự → nút "🚀 Tham gia" vẫn disabled, không gọi Firestore.
- AC-05e: Tham gia phòng custom không yêu cầu đăng nhập (guest cũng chơi được).

---

### REQ-06 — Chơi phòng custom bằng game engine hiện tại

**Mô tả:** Phòng custom chạy hoàn toàn trên `room.html` hiện tại — cùng SVG, cùng 5 ổ khóa, cùng keypad, cùng hệ sao và timer.

**Tiêu chí chấp nhận:**
- AC-06a: Khi vào `room.html` với mode custom, 5 câu hỏi lấy từ Firestore thay vì từ `QB` hardcode. Thứ tự câu hỏi được xáo ngẫu nhiên.
- AC-06b: Tiêu đề phòng trên nav badge và `roomTitle` hiển thị tên phòng custom (thay vì tên phòng mặc định).
- AC-06c: Timer lấy từ thời gian do người tạo chọn (REQ-02c).
- AC-06d: Hệ sao, digit reveal, keypad, door-open animation hoạt động y hệt phòng thông thường — không thay đổi logic.
- AC-06e: Phòng custom không có gợi ý (clue spots) — 2 điểm gợi ý ẩn không xuất hiện; vẫn bắt đầu với 5 sao.
- AC-06f: Kết quả sau khi hoàn thành chuyển sang `result.html` với các tham số URL giống như phòng thông thường.

---

### REQ-07 — Quản lý phòng đã tạo

**Mô tả:** Người tạo có thể xem danh sách phòng của mình và xóa phòng không còn dùng.

**Tiêu chí chấp nhận:**
- AC-07a: Trên `auth.html` (trang hồ sơ, khi đã đăng nhập), có tab hoặc section "Phòng tôi đã tạo" liệt kê các phòng custom với tiêu đề, mã phòng, và ngày tạo.
- AC-07b: Mỗi mục trong danh sách có nút "🗑️ Xóa" — nhấn → hiện confirm dialog "Xóa phòng này? Mã phòng sẽ hết hiệu lực." — xác nhận → xóa document trên Firestore và xóa khỏi danh sách hiển thị.
- AC-07c: Danh sách hiển thị tối đa 20 phòng mới nhất, sắp xếp theo ngày tạo giảm dần.
- AC-07d: Nếu chưa tạo phòng nào → hiển thị empty state "Bạn chưa tạo phòng nào. Tạo phòng đầu tiên →".

---

### REQ-08 — Giới hạn số phòng mỗi người dùng

**Mô tả:** Mỗi tài khoản chỉ được tạo tối đa 10 phòng active cùng lúc để tránh lạm dụng.

**Tiêu chí chấp nhận:**
- AC-08a: Khi người dùng đã có 10 phòng, nhấn "📤 Xuất bản" → hiển thị thông báo "Bạn đã đạt giới hạn 10 phòng. Xóa bớt phòng cũ trước khi tạo mới." — không lưu lên Firestore.
- AC-08b: Sau khi xóa một phòng (REQ-07b), giới hạn giảm xuống 9/10 và người dùng có thể tạo thêm.

---

## Yêu cầu phi chức năng

### NREQ-01 — Tương thích với codebase hiện tại
Không viết lại `room.html`, `auth.js`, hay SVG room. Mọi thay đổi trên `room.html` chỉ được thêm vào đầu `<script>` block để inject dữ liệu custom, không sửa logic game engine.

### NREQ-02 — Không phụ thuộc build tool
Tất cả file mới (`create.html`, `join.html` nếu tách riêng) phải là HTML tĩnh, dùng Firebase SDK từ CDN, không dùng npm hay build step.

### NREQ-03 — Nhất quán giao diện
`create.html` dùng `css/style.css` và các CSS custom property (`--navy`, `--indigo`, font Inter) giống các trang hiện tại.

### NREQ-04 — Hiệu năng
Truy vấn Firestore khi tham gia phòng (REQ-05b) phải hoàn thành trong vòng 3 giây trên kết nối thông thường.
