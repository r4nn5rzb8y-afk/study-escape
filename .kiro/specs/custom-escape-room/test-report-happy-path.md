# Test Report — TASK-13: Happy Path

Tính năng: Custom Escape Room
Trạng thái: Hoàn tất — tất cả các bước B1–B8 PASS

---

## Điều kiện kiểm thử

- Site chạy qua local server.
- Trình duyệt: Chrome, DevTools mở Console và Application.
- Đăng nhập Google (bước B1, B8). B3 thực hiện ở trạng thái tab riêng.
- Giá trị `localStorage['progress_*']` đã được chụp mốc trước khi chơi Custom Room (xem B6 — ảnh chụp bị cắt một phần giá trị dài).

---

## Kết quả từng bước

### B1 — Đăng nhập và tạo phòng — PASS

**Thao tác:** Vào `create.html` khi chưa đăng nhập → redirect `auth.html` → đăng nhập Google → quay lại `create.html` → điền form đầy đủ 5 câu → nhấn Xuất bản.

**Kết quả:**
- Tạo phòng thành công, modal hiển thị mã phòng 6 ký tự.
- Chức năng Copy hoạt động (nút đổi trạng thái "Đã sao chép").

**Ghi chú:**
- Không quan sát thấy spinner trong lúc lưu lúc kiểm thử trực tiếp.
- **Xác minh bằng code (đã kiểm tra source):** Spinner đã được triển khai đầy đủ — CSS `.spinner` với `@keyframes spin` (create.html), bật tại `publishRoom()` sau khi validation hợp lệ (`publishBtn.innerHTML = '<span class="spinner"></span> Đang xuất bản...'`), tắt khi lỗi, giữ nguyên khi thành công. Không quan sát được vì Firestore ghi xong quá nhanh trên mạng local. AC-04a: **đạt về mặt triển khai**, quan sát trực quan cần throttle mạng nếu cần bằng chứng mắt.

---

### B2 — Kiểm tra Firestore — PASS

**Thao tác:** Firebase Console → Firestore → kiểm tra document.

**Kết quả:**
- `customRooms/{code}` tồn tại, có đủ trường dữ liệu và 5 câu hỏi.
- `users/{uid}/createdRooms/{code}` tồn tại, có đủ `roomCode`, `title`, `createdAt`.

---

### B3 — Tham gia bằng mã — PASS

**Kết quả:**
- Nút "Tạo phòng" hiển thị khi đã đăng nhập (nav).
- Nhập mã tự uppercase.
- Kiểm tra độ dài 5/6 ký tự đúng (nút disabled dưới 6 ký tự).
- Tham gia phòng thành công, chuyển sang `room.html?mode=custom&code=...`.

---

### B4 — Chơi phòng custom — PASS

**Kết quả:**
- Loading overlay hoạt động.
- Tên phòng hiển thị đúng (nav badge và roomTitle).
- Timer đếm ngược từ 10:00.
- Clue spots ẩn hoàn toàn.
- 5 câu hỏi là câu đã tạo.
- 5 ổ khóa click hoạt động.
- Bắt đầu với 5 sao.

---

### B5 — Hoàn thành phòng — PASS

**Kết quả:**
- Trả lời đúng 5 câu, nhận đủ 5 số bí mật.
- Nhập keypad thành công.
- Animation mở cửa chạy.
- Tự chuyển trang kết quả.

---

### B6 — Trang kết quả — PASS

**Đã xác minh PASS:**
- Tên phòng hiển thị đúng (không phải tên môn học).
- Giao diện kết quả đúng (dots tiến độ ẩn, nút điều hướng đúng).
- Điều hướng và Replay hoạt động (quay lại đúng phòng qua URL param).

**Kiểm tra Local Storage (TASK-13 checklist mục 7):**
- Đã chụp mốc Local Storage **trước** khi chơi Custom Room.
- Sau khi hoàn thành phòng, kiểm tra lại 4 key: `progress_Hóa học`, `progress_Tiếng Anh`, `progress_Toán học`, `progress_Vật lý`.
- **Không xuất hiện key tiến độ Custom Room riêng** — đúng spec (phòng custom không ghi tiến độ vào localStorage).
- Các giá trị hiển thị đối chiếu được đều **khớp với dữ liệu trước khi chơi**.

**Giới hạn đối chiếu (ghi rõ):**
- Ảnh chụp ban đầu bị cắt một phần các giá trị dài, nên việc đối chiếu chỉ dựa trên **phần giá trị hiển thị được**. Không tuyên bố đã xác minh tuyệt đối từng trường của từng key.
- Điểm đã xác minh chắc chắn: danh sách 4 key giữ nguyên, không có key mới, không có key biến mất, phần giá trị nhìn thấy được không đổi.

---

### B7 — Kiểm tra lưu Firestore khi đăng nhập hoàn thành — PASS

**Thao tác:** Hoàn thành phòng custom ở tab đã đăng nhập Google → kiểm tra Firestore Console → collection `users/{uid}/progress`.

**Kết quả:**
- Tìm thấy document tiến độ Custom Room trong `users/{uid}/progress`.
- Xác nhận có đủ 3 trường: `score`, `stars`, `timeUsed`.
- Không ghi UID hay thông tin cá nhân vào báo cáo này.

---

### B8 — Danh sách phòng đã tạo — PASS

**Kết quả:**
- Section "Phòng tôi đã tạo" hiển thị đúng vị trí (dưới tiến độ học tập).
- Card hiển thị đúng: tiêu đề, mã phòng, ngày tạo.
- Nút Xóa hiển thị.
- Không thực hiện xóa phòng trong buổi test này (tránh mất dữ liệu phòng đang dùng cho các bước khác).

---

## Tổng kết

| Bước | Kết quả | Ghi chú |
|---|---|---|
| B1 | PASS | Spinner đã xác minh bằng code; không quan sát trực quan do Firestore ghi nhanh |
| B2 | PASS | Đủ trường dữ liệu cả 2 collection |
| B3 | PASS | Join bar + auth nav hoạt động |
| B4 | PASS | Game custom chạy đúng spec AC-06 |
| B5 | PASS | Hoàn thành và chuyển result đúng |
| B6 | PASS | 4 key `progress_*` đối chiếu khớp, không có key custom; giới hạn: ảnh chụp trước bị cắt phần giá trị dài |
| B7 | PASS | Document `__custom___room{code}` có đủ `score`, `stars`, `timeUsed` |
| B8 | PASS | Danh sách đúng, không xóa |

## Kết luận TASK-13

Tất cả các bước kiểm thử happy path đã hoàn tất (B1–B8 đều PASS). Ghi chú duy nhất còn lại: việc đối chiếu Local Storage ở B6 dựa trên phần giá trị hiển thị được của ảnh chụp — không xác minh tuyệt đối từng trường. TASK-13 có thể chốt.

---

*Ký hiệu mã phòng, UID thực tế và ảnh chụp màn hình không được ghi trong báo cáo này theo yêu cầu — người kiểm tra bổ sung bằng chứng trực quan khi cần.*
