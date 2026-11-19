# Tasks — Tự tạo phòng (Custom Escape Room)

## Phân công thành viên

| Thành viên | Mã | Trách nhiệm chính |
|---|---|---|
| Chung Bách Luân | CBL | Firestore backend, auth integration |
| Lê Vũ Nam | LVN | Trang `create.html` — layout & form |
| Bùi Hoàng Hà | BHH | Tích hợp vào `room.html`, trang `index.html`/`topics.html` |
| Hoàng Nguyên Khang | HNK | UI polish, `auth.html` profile section |
| Chiêm Kiến Văn | CKV | Kiểm thử toàn bộ tính năng |

---

## Kế hoạch 3 tuần

---

## TUẦN 1 — Nền tảng dữ liệu và khung trang tạo phòng

### TASK-01 · CBL · Thêm hàm Firestore vào `auth.js`

**Mô tả:** Thêm 3 hàm export mới vào cuối `js/auth.js`:
- `saveCustomRoom(uid, roomCode, roomData)` — ghi `customRooms/{roomCode}` và `users/{uid}/createdRooms/{roomCode}`.
- `loadMyRooms(uid)` — đọc `users/{uid}/createdRooms`, sắp xếp theo `createdAt` giảm dần, giới hạn 20.
- `deleteCustomRoom(uid, roomCode)` — xóa cả hai document trên.

Bổ sung import `deleteDoc`, `query`, `orderBy`, `limit` từ Firebase Firestore CDN vào đầu file.

**Đọc trước khi làm:** `js/auth.js` (toàn bộ) — tái sử dụng pattern `setDoc`, `getDocs` hiện có.

**Tiêu chí hoàn thành:**
- [ ] 3 hàm được export thành công, gọi từ console browser không báo lỗi.
- [ ] `saveCustomRoom` tạo đúng 2 document trên Firestore (kiểm tra trong Firebase Console).
- [ ] `deleteCustomRoom` xóa đúng 2 document.
- [ ] Không phá vỡ các export cũ: `signInWithGoogle`, `saveProgress`, `loadAllProgress` vẫn hoạt động.

**Ước tính:** 2–3 giờ.

---

### TASK-02 · CBL · Viết module `js/custom-room.js`

**Mô tả:** Tạo file `js/custom-room.js` với 2 hàm export:
- `generateUniqueCode(db)` — sinh chuỗi 6 ký tự ngẫu nhiên (A-Z0-9), kiểm tra `getDoc(customRooms/{code})`, thử lại nếu trùng (tối đa 10 lần).
- `fetchCustomRoom(roomCode)` — đọc `customRooms/{roomCode}`, trả về data hoặc `null` nếu không tồn tại.

Import `FIREBASE_CONFIG` từ `./auth.js`. Khởi tạo Firestore trong module này (không dùng lại instance từ `auth.js` vì ES module scope khác nhau).

**Tiêu chí hoàn thành:**
- [ ] `generateUniqueCode` luôn trả về chuỗi 6 ký tự không trùng với document đã có.
- [ ] `fetchCustomRoom('ABCDEF')` trả về đúng object khi document tồn tại, trả về `null` khi không tồn tại.
- [ ] File import được vào `create.html` và `room.html` không có lỗi console.

**Ước tính:** 2 giờ.

---

### TASK-03 · LVN · Tạo khung HTML cho `create.html`

**Mô tả:** Tạo file `create.html` với:
- Nav giống các trang hiện tại (copy từ `topics.html`).
- Page header: "✏️ Tạo phòng Escape Room".
- Section 1 — Thông tin phòng: input tiêu đề (max 60), textarea mô tả (max 120), select thời gian (7/10/15 phút).
- Section 2 — 5 khối câu hỏi, mỗi khối có: input câu hỏi, 4 input lựa chọn A/B/C/D, radio group đáp án đúng, input giải thích (tùy chọn).
- Nút "📤 Xuất bản" (mặc định disabled).
- Dùng `css/style.css` và CSS custom property hiện có; thêm `<style>` block cho layout riêng của trang.

**Đọc trước khi làm:** `topics.html` (cấu trúc nav và layout), `css/style.css` (các class `.card`, `.btn`, `.input`, `.modal-overlay`).

**Tiêu chí hoàn thành:**
- [ ] Trang render đúng trên Chrome, không có lỗi console.
- [ ] Màu sắc và font nhất quán với `topics.html`.
- [ ] 5 khối câu hỏi hiển thị đầy đủ trên desktop và mobile (kiểm tra ở width 375px).
- [ ] Nút "Xuất bản" hiển thị trạng thái disabled.

**Ước tính:** 3–4 giờ.

---

### TASK-04 · LVN · Viết validation form và enable/disable nút xuất bản

**Mô tả:** Trong `create.html`, thêm JavaScript (inline `<script>`) để:
- Hàm `validateForm()` — kiểm tra tiêu đề không trống, 5 câu hỏi đều có nội dung, 4 lựa chọn, và đáp án được chọn.
- Gắn event `input` và `change` vào tất cả field → gọi `validateForm()` → enable/disable nút xuất bản.
- Khi nhấn "Xuất bản" với form chưa hợp lệ: highlight viền đỏ từng field lỗi, scroll đến field lỗi đầu tiên.

**Tiêu chí hoàn thành:**
- [ ] Điền đầy đủ 1 câu hỏi → nút vẫn disabled (vì còn 4 câu chưa điền).
- [ ] Điền đầy đủ 5 câu hỏi → nút enable ngay lập tức.
- [ ] Nhấn xuất bản với 1 câu hỏi thiếu đáp án → field radio highlight đỏ, trang scroll đến đó.
- [ ] Xóa nội dung tiêu đề sau khi đã điền → nút lại disabled.

**Ước tính:** 2–3 giờ.

---

## TUẦN 2 — Luồng xuất bản, tham gia và tích hợp `room.html`

### TASK-05 · LVN · Kết nối form xuất bản với Firestore

**Mô tả:** Trong `create.html`, viết hàm `publishRoom()`:
1. Kiểm tra user đã đăng nhập (đọc `sessionStorage.userUID`). Nếu chưa → redirect `auth.html`.
2. Kiểm tra giới hạn 10 phòng: gọi `loadMyRooms(uid)` → nếu `>= 10` → hiển thị thông báo lỗi inline.
3. Gọi `generateUniqueCode(db)` → `saveCustomRoom(uid, code, formData)`.
4. Hiển thị spinner trong lúc chờ.
5. Thành công → gọi `showSuccessModal(code)`.
6. Thất bại → hiển thị lỗi inline, re-enable nút xuất bản.

**Đọc trước khi làm:** TASK-01, TASK-02 phải hoàn thành trước.

**Tiêu chí hoàn thành:**
- [ ] Điền form đầy đủ, nhấn xuất bản → spinner xuất hiện → modal hiện mã phòng 6 ký tự.
- [ ] Mở Firebase Console → document `customRooms/{code}` tồn tại với đúng 5 câu hỏi.
- [ ] Document `users/{uid}/createdRooms/{code}` cũng tồn tại.
- [ ] Mã phòng trong modal đúng 6 ký tự chữ hoa/số.

**Ước tính:** 2–3 giờ.

---

### TASK-06 · LVN · Modal thành công với nút sao chép và chơi thử

**Mô tả:** Trong `create.html`, viết hàm `showSuccessModal(code)`:
- Hiển thị `modal-overlay` với mã phòng nổi bật.
- Nút "📋 Sao chép mã" → `navigator.clipboard.writeText(code)` → đổi text nút thành "✓ Đã sao chép" trong 2 giây.
- Nút "▶ Chơi thử ngay" → `location.href = 'room.html?mode=custom&code=' + code`.
- Nút "← Tạo phòng khác" → reload `create.html`.

**Tiêu chí hoàn thành:**
- [ ] Modal hiển thị sau khi lưu thành công.
- [ ] Nhấn "Sao chép mã" → paste vào ô text bất kỳ ra đúng mã 6 ký tự.
- [ ] Nhấn "Chơi thử ngay" → chuyển sang `room.html` với URL đúng format.

**Ước tính:** 1–2 giờ.

---

### TASK-07 · BHH · Tích hợp custom room mode vào `room.html`

**Mô tả:** Đọc toàn bộ `room.html` trước khi sửa. Thêm vào đầu `<script>` block (trước `const QB = {...}`):

1. Khối `injectCustomRoom()` async IIFE — đọc URL param `mode=custom&code=XXXXXX`, gọi `fetchCustomRoom(code)`, gán `window.__CUSTOM_ROOM__`.
2. Sửa 3 dòng khởi tạo:
   - `allQ`: ưu tiên `window.__CUSTOM_ROOM__.questions` nếu tồn tại.
   - `G.timeLeft`: ưu tiên `window.__CUSTOM_ROOM__.timeLimit`.
   - `roomTitle` / `navRoom` badge: hiển thị `window.__CUSTOM_ROOM__.title` thay vì tên phòng mặc định.
3. Ẩn clue spots khi mode=custom (`display:none` cho `svgClue0`, `svgClue1`).

**Đọc trước khi làm:** Toàn bộ `room.html`, đặc biệt phần `const QB`, `const allQ`, `G = { ... }`, hàm `init()`.

**Tiêu chí hoàn thành:**
- [ ] Truy cập `room.html?mode=custom&code=AB3X7K` → 5 câu hỏi là câu hỏi của phòng custom (không phải QB hardcode).
- [ ] Tiêu đề phòng trên nav badge và `roomTitle` là tên phòng custom.
- [ ] Timer đếm ngược theo `timeLimit` đã lưu.
- [ ] Clue spots ẩn hoàn toàn.
- [ ] `room.html` không có thay đổi gì trong chế độ thông thường (không có URL param).

**Ước tính:** 3–4 giờ.

---

### TASK-08 · BHH · Thêm ô nhập mã phòng vào `index.html` và `topics.html`

**Mô tả:** Đọc `index.html` và `topics.html` trước khi sửa.

Trên `index.html`: thêm `.join-room-bar` vào section hero (sau đoạn 2 nút CTA hiện có).
Trên `topics.html`: thêm `.join-room-bar` vào phía trên `.filter-section`.

Mỗi bar gồm: input text (auto uppercase, maxlength=6, placeholder="Nhập mã phòng"), nút "🚀 Tham gia" (disabled khi < 6 ký tự). Nhấn Tham gia → `location.href = 'room.html?mode=custom&code=' + code`.

Thêm nút "✏️ Tạo phòng" vào nav của cả hai trang (hiển thị khi đã đăng nhập, kiểm tra `sessionStorage.userUID`).

**Tiêu chí hoàn thành:**
- [ ] Trên `index.html`: gõ 6 ký tự vào ô → nút enable → nhấn → chuyển sang `room.html?mode=custom&code=...`.
- [ ] Trên `topics.html`: tương tự.
- [ ] Nút "Tạo phòng" xuất hiện trên nav khi đã đăng nhập.
- [ ] Giao diện bar không phá vỡ layout hiện tại trên mobile.

**Ước tính:** 2–3 giờ.

---

### TASK-09 · HNK · Thêm section "Phòng tôi đã tạo" vào `auth.html`

**Mô tả:** Đọc `auth.html` trước khi sửa, đặc biệt phần `div#loggedInView` và hàm JS hiển thị tiến độ.

Thêm sau section tiến độ hiện có:
- Tiêu đề section "✏️ Phòng tôi đã tạo".
- Gọi `loadMyRooms(uid)` → render danh sách card, mỗi card hiển thị: tiêu đề phòng, mã phòng (style monospace, nổi bật), ngày tạo, nút "🗑️ Xóa".
- Trạng thái loading (spinner) trong lúc fetch.
- Empty state khi chưa có phòng.
- Nút "✏️ Tạo phòng mới" → link `create.html`.

**Tiêu chí hoàn thành:**
- [ ] Đăng nhập vào `auth.html` → section "Phòng tôi đã tạo" xuất hiện bên dưới tiến độ.
- [ ] Nếu chưa có phòng → hiện empty state với link tạo mới.
- [ ] Nếu có phòng → danh sách card hiển thị đúng tiêu đề và mã phòng.
- [ ] Các chức năng cũ (tiến độ học tập, sign out) không bị ảnh hưởng.

**Ước tính:** 2–3 giờ.

---

### TASK-10 · HNK · Viết logic xóa phòng trong `auth.html`

**Mô tả:** Trong `auth.html`, viết hàm `deleteRoom(uid, roomCode, cardElement)`:
1. Hiển thị `confirm()` browser dialog với nội dung "Xóa phòng này? Mã phòng sẽ hết hiệu lực."
2. Xác nhận → gọi `deleteCustomRoom(uid, roomCode)` (import từ `auth.js`).
3. Thành công → remove `cardElement` khỏi DOM, cập nhật đếm phòng.
4. Thất bại → hiển thị alert "Xóa thất bại. Thử lại sau."

**Tiêu chí hoàn thành:**
- [ ] Nhấn Xóa → dialog xác nhận xuất hiện.
- [ ] Xác nhận → card biến mất khỏi danh sách, kiểm tra Firebase Console: document đã bị xóa.
- [ ] Hủy dialog → không có gì thay đổi.

**Ước tính:** 1–2 giờ.

---

## TUẦN 3 — Hoàn thiện UI và kiểm thử

### TASK-11 · HNK · CSS và UI polish cho `create.html`

**Mô tả:** Hoàn thiện visual của `create.html`:
- Preview card bên phải (desktop) cập nhật realtime theo tiêu đề và số câu hỏi đã điền.
- Progress bar "X/5 câu hoàn chỉnh" dưới form.
- Khối câu hỏi có accordion (click header để thu gọn/mở rộng) để trang không quá dài trên mobile.
- Trạng thái câu hỏi hoàn chỉnh → hiện badge "✓ Hoàn chỉnh" màu xanh lá trên header khối.
- Animation loading spinner khi nhấn xuất bản.

**Tiêu chí hoàn thành:**
- [ ] Gõ tiêu đề → preview card cập nhật ngay.
- [ ] Điền xong câu hỏi 1 → header khối 1 hiện "✓ Hoàn chỉnh".
- [ ] Progress bar hiển thị đúng số câu hoàn chỉnh.
- [ ] Accordion hoạt động đúng trên mobile (375px).

**Ước tính:** 2–3 giờ.

---

### TASK-12 · CKV · Kiểm thử luồng tạo và tham gia phòng (Happy Path)

**Mô tả:** Kiểm thử thủ công toàn bộ luồng chính từ đầu đến cuối.

**Checklist kiểm thử:**
- [ ] Đăng nhập → vào `create.html` → điền form đầy đủ 5 câu hỏi → nhấn Xuất bản → nhận mã 6 ký tự.
- [ ] Mở tab mới → vào `index.html` → nhập mã vừa nhận → nhấn Tham gia → `room.html` load đúng phòng custom.
- [ ] Trong `room.html`: 5 ổ khóa hiển thị, câu hỏi đúng là câu đã tạo, timer đếm đúng thời gian đã chọn.
- [ ] Trả lời đúng 5 câu → 5 chữ số hiện → nhập mật mã → animation mở cửa → chuyển `result.html`.
- [ ] Clue spots không xuất hiện trong phòng custom.
- [ ] Vào `auth.html` → section "Phòng tôi đã tạo" → phòng vừa tạo xuất hiện trong danh sách.

**Ghi lại kết quả:** Tạo file `test-report-happy-path.md` trong thư mục Spec ghi kết quả từng bước.

**Ước tính:** 2 giờ.

---

### TASK-13 · CKV · Kiểm thử các trường hợp lỗi và edge case

**Mô tả:** Kiểm thử các trường hợp không phải happy path.

**Checklist kiểm thử:**
- [ ] Nhập mã phòng sai (6 ký tự không tồn tại) trên `index.html` → `room.html` hiện alert, không crash, có thể back về.
- [ ] Vào `create.html` chưa đăng nhập → redirect về `auth.html`.
- [ ] Nhấn Xuất bản khi form chưa đầy đủ → field lỗi highlight đỏ, trang scroll đến đó.
- [ ] Tạo đúng 10 phòng → thử tạo phòng thứ 11 → hiện thông báo giới hạn.
- [ ] Xóa 1 phòng trong danh sách → phòng biến mất, kiểm tra Firebase Console.
- [ ] Tham gia phòng khi chưa đăng nhập (guest) → vào được `room.html`, chơi bình thường.
- [ ] Phòng custom trên `room.html` trong chế độ thông thường (không có URL param) → game không bị ảnh hưởng.

**Ghi lại kết quả:** Thêm vào `test-report-happy-path.md` hoặc tạo `test-report-edge-cases.md` riêng.

**Ước tính:** 2–3 giờ.

---

### TASK-14 · CKV · Kiểm thử trên mobile và cross-browser

**Mô tả:** Dùng DevTools responsive mode để kiểm thử trên các viewport:
- iPhone SE (375×667)
- iPad (768×1024)
- Desktop (1280×800)

Trên mỗi viewport, kiểm tra:
- [ ] `create.html` — form đọc được, 5 khối câu hỏi không overflow, nút xuất bản trong tầm nhìn.
- [ ] `index.html` — join-room-bar không phá vỡ hero section.
- [ ] `room.html?mode=custom&...` — SVG room hiển thị đúng, câu hỏi panel đọc được.

Trình duyệt cần test: Chrome, Firefox, Safari (nếu có macOS).

**Ghi lại kết quả:** Thêm vào report kiểm thử, ghi rõ trình duyệt và viewport.

**Ước tính:** 1–2 giờ.

---

### TASK-15 · CBL · Cập nhật Firestore Security Rules

**Mô tả:** Vào Firebase Console → Firestore → Rules. Thêm rules cho collection `customRooms` và `users/{uid}/createdRooms` theo spec design (mục 10).

Publish rules và verify:
- [ ] Không đăng nhập, đọc `customRooms/{code}` → thành công (read: true).
- [ ] Không đăng nhập, tạo document vào `customRooms` → thất bại.
- [ ] Đăng nhập user A, tạo phòng → thành công.
- [ ] Đăng nhập user B, xóa phòng của user A → thất bại.

**Ước tính:** 1–2 giờ.

---

## Tóm tắt phân công

| Thành viên | Tasks | Tổng ước tính |
|---|---|---|
| Chung Bách Luân (CBL) | TASK-01, TASK-02, TASK-15 | 5–7 giờ |
| Lê Vũ Nam (LVN) | TASK-03, TASK-04, TASK-05, TASK-06 | 8–12 giờ |
| Bùi Hoàng Hà (BHH) | TASK-07, TASK-08 | 5–7 giờ |
| Hoàng Nguyên Khang (HNK) | TASK-09, TASK-10, TASK-11 | 5–8 giờ |
| Chiêm Kiến Văn (CKV) | TASK-12, TASK-13, TASK-14 | 5–7 giờ |

## Thứ tự phụ thuộc

```
TASK-01 (CBL) ──┐
TASK-02 (CBL) ──┤─→ TASK-05 (LVN) ──→ TASK-06 (LVN)
                │
TASK-03 (LVN) ──┘
TASK-04 (LVN) ──→ TASK-05 (LVN)

TASK-02 (CBL) ──→ TASK-07 (BHH)

TASK-01 (CBL) ──→ TASK-09 (HNK)
                   TASK-10 (HNK) [cần TASK-01]

TASK-05, TASK-07 phải xong trước TASK-12, TASK-13, TASK-14
```
