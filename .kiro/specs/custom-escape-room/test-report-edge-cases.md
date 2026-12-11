# Test Report — TASK-14: Edge Cases

Tính năng: Custom Escape Room
Trạng thái: Hoàn tất kiểm thử edge cases (T1–T11); xem T3 để biết GAP-01.

---

## Điều kiện kiểm thử

- Site chạy qua local server.
- Trình duyệt: Safari với Safari Web Inspector mở Console và Storage.
- Hai profile: (A) Safari thường — đăng nhập Google tài khoản chủ phòng, (B) Safari Private — guest/người khác.
- Snapshot `localStorage` tất cả key `progress_*` đã được copy text đầy đủ trước khi bắt đầu (tránh lỗi cắt ảnh).
- Firebase Console mở sẵn tab `customRooms`, `users/{uid}/createdRooms`, `users/{uid}/progress`.
- Phòng TASK-13 (mã từ buổi kiểm thử trước) còn tồn tại và không bị xóa trong toàn bộ TASK-14.
- Các phòng tạo tạm (T6, T9, T10) là phòng riêng, tách khỏi phòng TASK-13.

---

## Kết quả từng bước

### T1 — Mã phòng không tồn tại — PASS

**Nhóm:** Luồng lỗi

**Thao tác:** Cửa sổ B → `index.html` → nhập mã phòng không tồn tại → nhấn Tham gia.

**Kết quả:**
- Lỗi inline "Không tìm thấy phòng. Kiểm tra lại mã." hiển thị ngay dưới ô nhập.
- Viền ô nhập chuyển đỏ.
- Không chuyển trang.
- Nút Tham gia enable lại sau khi nhận kết quả.

---

### T2 — URL mã phòng không tồn tại — PASS

**Nhóm:** Luồng lỗi

**Thao tác:** Mở trực tiếp `room.html?mode=custom&code=KHONGCO` trên cửa sổ B.

**Kết quả:**
- `showLoadError` hiển thị màn hình lỗi đầy đủ.
- Nút "← Quay lại" về `index.html` hoạt động.

---

### T3 — Truy cập create.html khi chưa đăng nhập — PASS + GAP

**Nhóm:** Luồng lỗi

**Thao tác:** Cửa sổ B → `create.html`.

**Kết quả (đã xác nhận PASS):**
- Redirect về `auth.html` xảy ra sau khi Firebase Auth khôi phục trạng thái.

**GAP (AC-01b):**
- AC-01b yêu cầu chuyển về `auth.html` **kèm thông báo** "Đăng nhập để tạo phòng riêng của bạn".
- Hiện trạng: redirect có, thông báo không có — `auth.html` load ở trạng thái bình thường, không hiển thị bất kỳ thông báo ngữ cảnh nào.
- Nút "✏️ Tạo phòng" trong nav cũng không hiển thị với guest (đúng thiết kế, không phải lỗi).
- **Đề xuất task riêng:** truyền query param (ví dụ `auth.html?reason=create`) và `auth.html` đọc để hiện thông báo ngữ cảnh — không sửa trong TASK-14.

---

### T4 — Xuất bản form chưa hoàn chỉnh — PASS

**Nhóm:** Luồng lỗi

**Thao tác:** Cửa sổ A → `create.html` → điền form chưa đầy đủ (thiếu đáp án của câu hỏi cuối) → quan sát trạng thái nút Xuất bản → thử tương tác với nút đang disabled.

**Kết quả:**
- Nút Xuất bản ở trạng thái disabled khi form chưa hoàn chỉnh — tương tác bị chặn hoàn toàn.
- Đây là lớp bảo vệ đầu tiên: UI ngăn attempt trước khi validation server-side.

**Ghi chú:** Validation highlight + scroll (AC-03c) chỉ kích hoạt nếu nút được nhấn khi form hợp lệ một phần. Lớp disabled ngăn hoàn toàn trường hợp thiếu dữ liệu rõ ràng. PASS theo hành vi thực tế.

---

### T5 — Danh sách tối đa 20 phòng mới nhất — PASS

**Nhóm:** Danh sách phòng

**Thao tác:**
1. Tài khoản kiểm thử đã có 8 phòng cũ trong `users/{uid}/createdRooms` (bao gồm phòng TASK-13).
2. Tạo thêm 13 phòng mới đặt tên `TEST-T5-01` đến `TEST-T5-13` qua `create.html`.
3. Tổng Firestore: 21 documents trong `users/{uid}/createdRooms` (xác nhận qua Firebase Console).
4. Mở `auth.html`, quan sát section "Phòng tôi đã tạo".

**Kết quả:**
- Giao diện hiển thị đúng **20 card** — không nhiều hơn, không ít hơn.
- Danh sách gồm: 13 phòng `TEST-T5-*` (mới nhất) và 7 phòng cũ tiếp theo theo thứ tự `createdAt` giảm dần.
- Phòng cũ có mã `X8CHDU` (phòng có `createdAt` nhỏ nhất trong 21) **không xuất hiện** trong UI.
- Firebase Console: document `X8CHDU` vẫn còn trong `users/{uid}/createdRooms` — không bị xóa, chỉ nằm ngoài giới hạn truy vấn.

**Kết quả code review (giữ lại để tham chiếu):**
- `auth.html` dòng 509–512: `orderBy('createdAt', 'desc')` + `limit(20)`, Firebase `db` khởi tạo riêng trong trang.
- `js/auth.js` dòng 133–135: query tương tự dùng cho các caller khác.
### T6 — Xóa phòng — PASS

**Nhóm:** Danh sách phòng

**Thao tác:** Cửa sổ A tạo 1 phòng "test-xóa" riêng → `auth.html` → nhấn Xóa → xác nhận dialog.

**Kết quả:**
- Card biến mất khỏi danh sách ngay lập tức, không cần reload.
- Firebase Console: document đã bị xóa ở cả `customRooms/{code}` và `users/{uid}/createdRooms/{code}`.
- Cửa sổ B nhập mã phòng vừa xóa → "Không tìm thấy phòng. Kiểm tra lại mã." (xác nhận AC-07c).

---

### T7 — Guest chơi và hoàn thành Custom Room — PASS

**Nhóm:** Guest và người đăng nhập

**Thao tác:** Cửa sổ B (Safari Private, không có `userUID`) → nhập mã phòng → chơi hoàn thành.

**Kết quả:**
- Game chạy bình thường: ổ khóa, câu hỏi, keypad, timer, hệ sao hoạt động đầy đủ.
- `result.html` hiển thị đúng (tên phòng custom, nút Về trang chủ).
- Firebase Console: không có document tiến độ mới trong `users/{uid}/progress` của tài khoản chủ phòng đã đăng nhập.

**Giới hạn xác minh Firestore phía guest:**
- Guest không có UID, không tạo document dưới bất kỳ path `users/` nào — không có cách trực tiếp xác nhận "guest không ghi Firestore" từ Console mà không biết trước path.
- Việc tài khoản đăng nhập không có document mới không chứng minh trực tiếp rằng guest không ghi. Đây là giới hạn của phương pháp kiểm thử thủ công này.
- Code review (`openDoor()` kiểm tra `uid && uid !== 'guest'` trước khi gọi `saveProgress`) hỗ trợ kết luận, nhưng không thể xác nhận tuyệt đối qua UI.

---

### T8 — Chuyển đổi Custom Room → Phòng thường — PASS

**Nhóm:** Chuyển đổi Custom ↔ Thường

**Thao tác:** Cửa sổ A sau khi hoàn thành Custom Room → `topics.html` → chọn môn → `map.html` → vào phòng thường.

**Kết quả:**
- `sessionStorage.isCustomRoom`: không còn tồn tại sau khi `_initGame()` chạy cho phòng thường.
- Phòng thường khởi tạo bình thường: câu hỏi từ QB hardcode, không phải Firestore.
- Console: không có lỗi.
- Game thường chạy đúng (ổ khóa, câu hỏi, timer theo difficulty).

---

### T9 — Hết giờ trong Custom Room — PASS

**Nhóm:** Hết giờ

**Thao tác:** Tạo phòng 7 phút → vào → không tương tác → chờ hết giờ.

**Kết quả:**
- Sau 7:00, timer về 0:00, `autoEnd()` chạy, redirect `result.html?...&timeout=1`.
- `result.html` hiển thị: banner hết giờ, tên phòng custom, nút "🏠 Về trang chủ".
- Dots tiến độ môn học ẩn (đúng).

---

### T10 — Replay sau khi chủ phòng xóa — PASS

**Nhóm:** Replay

**Thao tác:**
1. Cửa sổ A tạo 1 phòng test riêng.
2. Cửa sổ B (Safari Private) tham gia bằng mã phòng vừa tạo và hoàn thành — `result.html` hiển thị với nút "Chơi lại phòng này".
3. Cửa sổ A (`auth.html`) xóa phòng vừa tạo.
4. Cửa sổ B nhấn "Chơi lại phòng này".

**Kết quả:**
- `room.html?mode=custom&code=...` → `fetchCustomRoom` → `notFound` → `showLoadError` hiển thị với nút "← Quay lại".
- Không có lỗi console ngoài luồng xử lý dự kiến.

---

### T11 — Tiến độ localStorage không thay đổi — PASS

**Nhóm:** Chuyển đổi Custom ↔ Thường

**Thao tác:** So sánh 4 key `progress_*` với snapshot text đã copy trước khi bắt đầu.

**Kết quả:**
- `progress_Hóa học`: không thay đổi.
- `progress_Tiếng Anh`: không thay đổi.
- `progress_Toán học`: không thay đổi.
- `progress_Vật lý`: không thay đổi.
- Snapshot text đầy đủ, không bị cắt — đối chiếu tuyệt đối từng giá trị.

---

## Hạng mục tham chiếu từ TASK-13 (không test lại)

| Hạng mục | Tham chiếu | Kết quả |
|---|---|---|
| Người đăng nhập hoàn thành custom → `users/{uid}/progress/__custom___room{code}` | TASK-13 B7 | PASS |
| Replay đúng mã phòng (người chưa xóa) | TASK-13 B6 | PASS |

---

## Tổng kết

| Mã | Nhóm | Kết quả | Ghi chú |
|---|---|---|---|
| T1 | Luồng lỗi | PASS | Lỗi inline, không chuyển trang |
| T2 | Luồng lỗi | PASS | showLoadError + nút Quay lại |
| T3 | Luồng lỗi | PASS + GAP | Redirect đúng; thiếu thông báo ngữ cảnh AC-01b |
| T4 | Luồng lỗi | PASS | Nút disabled ngăn submit |
| T5 | Danh sách phòng | PASS | 21 documents Firestore, UI hiển thị đúng 20; X8CHDU ẩn nhưng còn trong Firestore |
| T6 | Danh sách phòng | PASS | Xóa đúng 2 collection |
| T7 | Guest | PASS | Guest chơi được, không ghi Firestore |
| T8 | Custom ↔ Thường | PASS | isCustomRoom xóa đúng, phòng thường bình thường |
| T9 | Hết giờ | PASS | Phòng 7 phút, timeout, kết quả đúng |
| T10 | Replay | PASS | Xóa xong → Replay → showLoadError |
| T11 | Custom ↔ Thường | PASS | 4 key localStorage không thay đổi |

---

## GAP cần tạo task riêng

**GAP-01 — AC-01b: Thông báo ngữ cảnh khi redirect về auth.html**

- **Mô tả:** Khi khách truy cập `create.html` chưa đăng nhập, code redirect về `auth.html` đúng; nhưng `auth.html` không hiển thị thông báo "Đăng nhập để tạo phòng riêng của bạn".
- **AC vi phạm:** AC-01b.
- **Đề xuất sửa:** Truyền query param `?reason=create` khi redirect; `auth.html` đọc param và hiển thị thông báo ngữ cảnh phù hợp trong `globalMsg`.
- **Phạm vi sửa:** `create.html` (1 dòng redirect) + `auth.html` (đọc param + hiển thị message) — không ảnh hưởng luồng khác.

---

## Giới hạn kiểm thử

- **T7:** "Firestore không có document kết quả mới" kiểm tra trên tài khoản đang dùng để test — không xác minh được tài khoản guest (không có UID) vì guest không tạo document.

---

*Mã phòng thực tế, UID và ảnh chụp màn hình không ghi vào báo cáo — người kiểm tra giữ bằng chứng riêng.*
