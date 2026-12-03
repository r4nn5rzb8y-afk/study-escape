# Tasks — Tự tạo phòng (Custom Escape Room)

## Phân công thành viên

| Thành viên | Mã | Trách nhiệm chính |
|---|---|---|
| Chung Bách Luân | CBL | Firestore backend, auth integration, tích hợp `room.html` |
| Lê Vũ Nam | LVN | Trang `create.html` — layout, form, luồng xuất bản |
| Bùi Hoàng Hà | BHH | `index.html`/`topics.html`, UI polish `create.html` |
| Hoàng Nguyên Khang | HNK | Tích hợp `result.html`, `auth.html` profile section |
| Chiêm Kiến Văn | CKV | Kiểm thử toàn bộ tính năng |

---

## Kế hoạch 3 tuần

---

## TUẦN 1 — Nền tảng dữ liệu và khung trang tạo phòng

### TASK-01 · CBL · Thêm hàm Firestore vào `auth.js`

**Mô tả:** Đọc toàn bộ `js/auth.js` trước khi sửa. Thêm 2 hàm export mới vào cuối file:

- `loadMyRooms(uid)` — đọc sub-collection `users/{uid}/createdRooms`, sắp xếp theo `createdAt` giảm dần, trả về tối đa 20 phần tử gần nhất (đây là giới hạn hiển thị, không phải giới hạn tạo phòng).
- `deleteCustomRoom(uid, roomCode)` — xóa đồng thời `customRooms/{roomCode}` và `users/{uid}/createdRooms/{roomCode}` bằng `writeBatch` để đảm bảo atomic.

Bổ sung vào dòng import Firestore hiện có (dòng 26): `writeBatch`, `query`, `orderBy`, `limit`.

> **Lý do không thêm `deleteDoc`:** `deleteCustomRoom` dùng `writeBatch.delete()` — không gọi `deleteDoc` trực tiếp, nên không cần import.

**Lưu ý xác thực:** Dự án dùng `sessionStorage.userUID` để truyền UID giữa các trang (xem `auth.html` dòng 432, `user-widget.js` dòng 7). Các hàm này nhận `uid` từ caller — Security Rules là lớp bảo vệ cuối, không cần kiểm tra auth trong hàm.

**Đọc trước khi làm:** `js/auth.js` toàn bộ — tái sử dụng pattern `getDocs`, `serverTimestamp`, `writeBatch` nếu đã có.

**Tiêu chí hoàn thành:**
- [ ] 2 hàm export đúng tên, gọi từ console browser không báo lỗi.
- [ ] `loadMyRooms` trả về array tối đa 20 phần tử, sắp xếp `createdAt` giảm dần.
- [ ] `deleteCustomRoom` xóa đúng 2 document — kiểm tra Firebase Console.
- [ ] Các export cũ (`signInWithGoogle`, `saveProgress`, `loadAllProgress`) không bị ảnh hưởng.

**Ước tính:** 2–3 giờ.

---

### TASK-02 · CBL · Viết module `js/custom-room.js`

**Mô tả:** Tạo file mới `js/custom-room.js` — ES module, dùng named Firebase app `'custom-room'` để tránh xung đột với app default đã khởi tạo trong `auth.js`.

Export 2 hàm:

**`fetchCustomRoom(roomCode)`** — đọc `customRooms/{roomCode}`, phân biệt rõ hai kết quả:
- Document tồn tại → trả về `{ data: snap.data() }`
- Document không tồn tại → trả về `{ notFound: true }`
- Lỗi mạng/Firestore → trả về `{ error: err }`

**`saveCustomRoomWithUniqueCode(uid, roomData)`** — gộp sinh mã và ghi Firestore trong một hàm duy nhất dùng `runTransaction`:
- Sinh mã 6 ký tự từ alphabet `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (loại 0/O, 1/I).
- Trong transaction: đọc `customRooms/{code}` — nếu đã tồn tại thì throw `{ _codeExists: true }` để thoát transaction và thử mã mới.
- Nếu chưa tồn tại: ghi đồng thời `customRooms/{code}` và `users/{uid}/createdRooms/{code}`.
- Thử lại tối đa 10 lần chỉ khi lỗi là mã trùng (`_codeExists`). Các lỗi khác (`permission-denied`, `invalid-argument`, network) không retry — trả về `{ error, type }` với `type` là `'permission'`, `'invalid-data'`, hoặc `'network'`.
- Thành công → trả về `{ roomCode }`.

**Import cần thiết:** `FIREBASE_CONFIG` từ `./auth.js`; `initializeApp`, `getApps` từ firebase-app CDN; `getFirestore`, `doc`, `getDoc`, `runTransaction`, `serverTimestamp` từ firebase-firestore CDN.

**Tiêu chí hoàn thành:**
- [ ] `fetchCustomRoom('ABCDEF')` → `{ data: {...} }` khi document tồn tại.
- [ ] `fetchCustomRoom('KHONGCO')` → `{ notFound: true }`.
- [ ] Ngắt mạng rồi gọi `fetchCustomRoom` → `{ error: ... }` (không phải `notFound`).
- [ ] `saveCustomRoomWithUniqueCode` tạo đúng 2 document trên Firestore — kiểm tra Firebase Console.
- [ ] Mã phòng đúng 6 ký tự, chỉ dùng ký tự trong alphabet quy định.
- [ ] Import vào `create.html` và `room.html` không có lỗi console.

**Ước tính:** 3–4 giờ.

---

### TASK-03 · LVN · Tạo khung HTML cho `create.html`

**Mô tả:** Tạo file `create.html` với:
- Nav giống các trang hiện tại (tham khảo `topics.html`).
- Page header: "✏️ Tạo phòng Escape Room".
- Section 1 — Thông tin phòng: input tiêu đề (max 60 ký tự), textarea mô tả (max 120 ký tự), select thời gian 7/10/15 phút (mặc định 10 phút).
- Section 2 — 5 khối câu hỏi. Mỗi khối: input câu hỏi (max 200 ký tự), 4 input lựa chọn A/B/C/D (mỗi cái max 80 ký tự), radio group chọn đáp án đúng, input giải thích tùy chọn (max 200 ký tự).
- Nút "📤 Xuất bản" (mặc định disabled).
- Dùng `css/style.css` và CSS custom property hiện có; thêm `<style>` block cho layout riêng.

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
- Hàm `validateForm()` — kiểm tra tiêu đề không trống, cả 5 câu hỏi đều có nội dung, 4 lựa chọn, và đáp án được chọn.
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

**Mô tả:** Trong `create.html`, viết hàm `publishRoom()`. TASK-02 phải hoàn thành trước. TASK-01 không bắt buộc vì `saveCustomRoomWithUniqueCode` (trong `custom-room.js`) đã tự xử lý việc tạo cả `customRooms/{code}` lẫn `users/{uid}/createdRooms/{code}` trong cùng transaction.

Luồng thực hiện:
1. Kiểm tra user đã đăng nhập bằng cách đọc `sessionStorage.userUID`. Nếu giá trị là falsy hoặc là `'guest'` → redirect `auth.html`. Lưu ý: `sessionStorage.userUID` được ghi bởi `auth.html` khi đăng nhập thành công (xem `auth.html` dòng 432) — đây là cơ chế xác thực nhất quán trong project, Security Rules là lớp bảo vệ cuối.
2. Disable nút xuất bản và hiển thị spinner.
3. Gọi `saveCustomRoomWithUniqueCode(uid, formData)` từ `custom-room.js`.
4. Xử lý kết quả trả về theo từng loại lỗi:
   - `{ roomCode }` → gọi `showSuccessModal(roomCode)`.
   - `{ type: 'permission' }` → hiện "Không có quyền tạo phòng. Đăng nhập lại."
   - `{ type: 'invalid-data' }` → hiện "Dữ liệu không hợp lệ. Kiểm tra lại câu hỏi."
   - `{ type: 'code-exhausted' }` → hiện "Không thể tạo mã. Thử lại sau."
   - `{ type: 'network' }` → hiện "Lỗi kết nối. Kiểm tra mạng và thử lại."
5. Mọi trường hợp lỗi: re-enable nút xuất bản, giữ nguyên dữ liệu form.

**Tiêu chí hoàn thành:**
- [ ] Điền form đầy đủ, nhấn xuất bản → spinner xuất hiện → modal hiện mã phòng 6 ký tự.
- [ ] Firebase Console → `customRooms/{code}` tồn tại với đúng 5 câu hỏi và `timeLimit`.
- [ ] `users/{uid}/createdRooms/{code}` cũng tồn tại.
- [ ] Chưa đăng nhập → redirect `auth.html` ngay, không gọi Firestore.
- [ ] Lỗi mạng giả lập → hiện thông báo đúng loại, form giữ nguyên.

**Ước tính:** 2–3 giờ.

---

### TASK-06 · LVN · Modal thành công với nút sao chép và chơi thử

**Mô tả:** Trong `create.html`, viết hàm `showSuccessModal(roomCode)`:
- Hiển thị `modal-overlay` với mã phòng nổi bật (font monospace, kích thước lớn).
- Nút "📋 Sao chép mã" → `navigator.clipboard.writeText(roomCode)` → đổi text nút thành "✓ Đã sao chép" trong 2 giây, rồi khôi phục.
- Nút "▶ Chơi thử ngay" → `location.href = 'room.html?mode=custom&code=' + roomCode`.
- Nút "← Tạo phòng khác" → `location.reload()`.

**Tiêu chí hoàn thành:**
- [ ] Modal hiển thị sau khi lưu thành công.
- [ ] Nhấn "Sao chép mã" → paste vào ô text bất kỳ ra đúng mã 6 ký tự.
- [ ] Nhấn "Chơi thử ngay" → chuyển sang `room.html?mode=custom&code=...`.
- [ ] Nhấn "Tạo phòng khác" → trang reload, form về trạng thái trống.

**Ước tính:** 1–2 giờ.

---

### TASK-07A · CBL · Chuẩn bị async entry point và bọc `_initGame()` trong `room.html`

**Mô tả:** Đây là bước đầu của tích hợp Custom Room. Đọc toàn bộ `room.html` và `design.md §6` trước khi bắt đầu. TASK-02 phải hoàn thành trước.

**Bối cảnh kỹ thuật cần nắm:**

Cấu trúc khởi tạo thực tế trong `room.html` (đã xác minh từ source):
- `const allQ` (dòng 1094) — pool câu hỏi đầy đủ trước khi xáo.
- `const QS = shuffle(allQ).slice(0, 5)` (dòng 1096) — 5 câu được chọn ngẫu nhiên. **`QS` là biến game engine thực sự dùng**, không phải `allQ`.
- `loadQ(i)` đọc `QS[i].t`, `QS[i].c` để hiển thị; `confirmAns()` đọc `QS[i].a` để kiểm tra và `QS[i].e` để hiển thị giải thích.
- Câu hỏi Firestore lưu theo schema `{t, c, a, e}` — **khớp hoàn toàn** với cấu trúc game engine đang dùng. Không cần adapter hay chuyển đổi thêm.
- Khi inject câu hỏi custom: gán vào `allQ` trước khi `QS = shuffle(allQ).slice(0,5)` chạy, hoặc bỏ qua `allQ` và gán thẳng `QS` với 5 câu từ Firestore (không xáo lại).

Các biến khai báo bằng `const` không thể reassign — dữ liệu custom phải có sẵn trước khi `const allQ`, `const QS`, `const CLUES`, `const G` chạy.

Hai khối ở cuối script (modal-overlay listener và glow `setInterval`) dùng `G` và `tick` trực tiếp — phải nằm trong `_initGame()`.

**Các thay đổi trong TASK-07A:**

**Bước 1 — Thêm HTML loading overlay** vào `room.html` trước `</body>`. Element có `id="customLoadingOverlay"`, `display:none` mặc định, hiển thị "⏳ Đang tải phòng..." toàn màn hình.

**Bước 2 — Thêm vào đầu `<script>` block** (sau các data constants `QB`, `CLUES_BANK`..., trước `const topic`):
- `let __CUSTOM_ROOM__ = null;`
- Hàm `showLoadError(msg)` — thay `document.body.innerHTML` bằng màn hình lỗi + nút "← Quay lại".
- Async IIFE entry point: nếu `mode=custom` → hiện overlay → `await fetchCustomRoom(code)` → xử lý 3 nhánh (`notFound` / `error` / `data`) → gán `__CUSTOM_ROOM__` → gọi `_initGame()`. Nếu không phải custom → gọi `_initGame()` ngay.

**Bước 3 — Bọc phần còn lại của script vào `function _initGame()`**: từ `const topic = sessionStorage...` đến `setInterval(glow, 1200)` ở cuối. Toàn bộ nội dung **giữ nguyên 100%** — chỉ thêm wrapper function.

**Bước 4 — Thêm vào đầu `_initGame()`** (xóa trạng thái custom cũ nếu là phòng thường):
```
Nếu __CUSTOM_ROOM__ === null:
  sessionStorage.removeItem('isCustomRoom')
  sessionStorage.removeItem('customRoomTitle')
  sessionStorage.removeItem('customRoomCode')
```

**Bước 5 — Expose 12 hàm lên `window`** (thêm vào cuối `_initGame()`, trước `(function init(){...})()`):

Danh sách 12 hàm cần expose — đã xác minh từ source:
- Trong HTML tĩnh (dòng 361, 861–873, 891, 920–921, 933): `openExit`, `kp`, `kpDel`, `kpClr`, `submitCode`, `closeReveal`, `closeClue`, `doUseClue`, `closeExit`.
- Trong HTML inject bởi `loadQ()` (dòng 2003, 2009, 2010): `pickAns`, `confirmAns`, `closeQ`.

Sau khi expose, phòng thường phải hoạt động đầy đủ: tất cả inline `onclick` đều gọi được hàm qua `window`.

**Kiểm tra sau bước này:** Phòng thường vẫn hoạt động bình thường (gồm cả 12 `onclick`) trước khi làm tiếp TASK-07B.

**Tiêu chí hoàn thành:**
- [ ] `room.html` không có URL param → game khởi tạo bình thường, tất cả inline `onclick` hoạt động.
- [ ] `room.html?mode=custom&code=XXXXXX` → overlay xuất hiện → sau vài giây (Firestore fetch) biến mất, `__CUSTOM_ROOM__` được gán (kiểm tra bằng `console.log(__CUSTOM_ROOM__)` trong DevTools — không dùng `window.__CUSTOM_ROOM__`).
- [ ] Mã phòng không tồn tại → `showLoadError` hiển thị, nút "← Quay lại" hoạt động.
- [ ] `sessionStorage.isCustomRoom` không còn tồn tại sau khi vào phòng thường.

**Ước tính:** 2–3 giờ.

---

### TASK-07B · CBL · Inject dữ liệu Custom Room và sửa hàm game

**Mô tả:** Tiếp theo TASK-07A. Sửa logic bên trong `_initGame()` để dùng dữ liệu từ `__CUSTOM_ROOM__`. TASK-07A phải hoàn thành và xác nhận phòng thường vẫn chạy đúng (gồm cả 12 `onclick`) trước khi bắt đầu.

**Bước 6 — Sửa 4 vị trí bên trong `_initGame()`:**

`allQ` (dòng 1094): vì `allQ` được khai báo bằng `const`, không được gán lại sau khi khai báo. Sửa thành khởi tạo bằng biểu thức điều kiện:
```
const allQ = __CUSTOM_ROOM__
  ? __CUSTOM_ROOM__.questions          // 5 câu custom, schema {t,c,a,e}
  : (isRoom2 ? QB_ROOM2 : QB);        // giữ nguyên logic phòng thường hiện tại
```

`QS` (dòng 1096) khi mode custom: vì `__CUSTOM_ROOM__.questions` đã có đúng 5 câu, có thể dùng trực tiếp hoặc xáo ngẫu nhiên — cả hai đều hoạt động vì `loadQ()` và `confirmAns()` chỉ cần `QS[i].t`, `QS[i].c`, `QS[i].a`, `QS[i].e` đúng định dạng.

`CLUES`: thêm điều kiện `__CUSTOM_ROOM__ ? [] : ...` — không có gợi ý trong phòng custom.

`G.timeLeft`: thêm điều kiện `__CUSTOM_ROOM__ ? __CUSTOM_ROOM__.timeLimit : ...`

Thêm `const _initTime = G.timeLeft;` ngay sau khai báo `G`.

**Bước 7 — Sửa `openDoor()` và `autoEnd()`** bên trong `_initGame()`:

`openDoor()`: thay `({easy:900,medium:600,hard:420}[diff]||600)` bằng `_initTime`. Phân nhánh `saveProgress`: nếu `__CUSTOM_ROOM__` dùng key `'__custom__'`; nếu không dùng `topic`/`roomNum` như hiện tại.

`autoEnd()`: thay `({easy:900,medium:600,hard:420}[diff]||600)` bằng `_initTime`. Thêm `sessionStorage.setItem('lastStars', G.stars)` trước khi redirect (hiện tại `autoEnd` đã ghi `lastAnswered` nhưng **thiếu `lastStars`** — xác minh tại dòng 2206–2211 source code).

Không thay đổi bất kỳ phần nào khác của game engine ngoài 4 vị trí trên.

**Bước 8 — Thêm sau `(function init(){...})()`** bên trong `_initGame()`:
- Nếu `__CUSTOM_ROOM__`: override tiêu đề nav badge và `roomTitle`; ẩn `svgClue0`, `svgClue1`; ghi `sessionStorage.isCustomRoom = '1'`, `customRoomTitle`, `customRoomCode`.
- Xóa overlay: `document.getElementById('customLoadingOverlay').style.display = 'none'`.

**Tiêu chí hoàn thành:**
- [ ] `room.html?mode=custom&code=XXXXXX` → 5 câu hỏi là câu đã tạo trên Firestore (không phải QB hardcode), schema `{t,c,a,e}` hiển thị đúng.
- [ ] Tiêu đề phòng trên nav badge là tên custom.
- [ ] Timer đếm ngược theo `timeLimit` đã lưu, không dùng `diff`.
- [ ] Clue spots ẩn hoàn toàn.
- [ ] `sessionStorage.isCustomRoom === '1'` và `customRoomCode` đúng mã sau khi vào phòng custom.
- [ ] Hết giờ → `result.html` nhận đúng params; `sessionStorage.lastAnswered` và `sessionStorage.lastStars` đều được ghi trước khi redirect.
- [ ] Phòng thường vẫn không thay đổi so với TASK-07A.

**Ước tính:** 2–3 giờ.

---

### TASK-08 · HNK · Tích hợp `result.html` cho Custom Room

**Mô tả:** Đọc `result.html` trước khi sửa. TASK-07B phải hoàn thành trước.

Thêm guard `isCustomRoom` để phân tách hành vi phòng custom và phòng thường tại 3 vị trí:

**Vị trí 1 — Tên phòng:** Nếu `isCustomRoom`, hiển thị `sessionStorage.customRoomTitle` tại `#courseTopicName` thay cho `topic`.

**Vị trí 2 — Tiến độ phòng:** Ẩn toàn bộ khu vực tiến độ khi là Custom Room. Selector cần dùng:

Đã xác minh trong `result.html` DOM thực tế (dòng 274): container bao toàn bộ section tiến độ có class `course-progress`. Dùng:
```
document.querySelector('.course-progress').style.display = 'none'
```
Nếu không phải custom, giữ nguyên logic render dots như hiện tại.

**Vị trí 3 — Ghi localStorage và điều hướng:** Nếu `isCustomRoom`:
- Bỏ qua ghi `localStorage['progress_${topic}']` — không ghi đè tiến độ phòng học thường.
- Đổi nút "Phòng tiếp theo" thành "🏠 Về trang chủ" → `index.html`.
- Sửa `replayRoom()`: dùng `sessionStorage.customRoomCode` để redirect `room.html?mode=custom&code=...` thay vì dùng `roomNum`.

**Trường hợp Replay phòng đã bị xóa:** `replayRoom()` redirect về `room.html?mode=custom&code=...` → `room.html` tự gọi `fetchCustomRoom` → phòng không tồn tại → `showLoadError()` hiển thị với nút "← Quay lại".

**Tiêu chí hoàn thành:**
- [ ] Hoàn thành phòng custom → `result.html` hiển thị tên custom tại vị trí tên phòng.
- [ ] Container `.course-progress` ẩn khi là phòng custom; hiển thị bình thường khi là phòng thường.
- [ ] `localStorage['progress_Toán học']` (hoặc môn bất kỳ) không bị thay đổi sau khi chơi phòng custom.
- [ ] Nút "Về trang chủ" → `index.html`.
- [ ] Nhấn Replay → `room.html?mode=custom&code=...` với đúng mã.
- [ ] Hoàn thành phòng thường → tất cả hành vi `result.html` giữ nguyên như trước.

**Ước tính:** 2–3 giờ.

---

### TASK-09 · BHH · Thêm ô nhập mã phòng vào `index.html` và `topics.html`

**Mô tả:** Đọc `index.html` và `topics.html` trước khi sửa. TASK-02 phải hoàn thành trước.

Trên `index.html`: thêm `.join-room-bar` vào section hero (sau 2 nút CTA hiện có).
Trên `topics.html`: thêm `.join-room-bar` vào phía trên `.filter-section`.

Mỗi bar: input text (auto uppercase, maxlength=6, placeholder="Nhập mã phòng"), nút "🚀 Tham gia" (disabled khi < 6 ký tự). Nhấn Tham gia → gọi `fetchCustomRoom(code)` từ `custom-room.js` → nếu `notFound` hoặc `error` hiển thị lỗi inline; nếu có data → `location.href = 'room.html?mode=custom&code=' + code`.

Thêm nút "✏️ Tạo phòng" vào nav của cả hai trang. Điều kiện hiển thị: đọc `sessionStorage.userUID` — hiển thị nếu có giá trị và khác `'guest'`; ẩn nếu không (cùng pattern với `user-widget.js` dòng 7).

**Tiêu chí hoàn thành:**
- [ ] Gõ 6 ký tự vào ô trên `index.html` → nút enable → nhấn → spinner → chuyển `room.html?mode=custom&code=...`.
- [ ] Nhập mã không tồn tại → lỗi inline "Không tìm thấy phòng. Kiểm tra lại mã.", không chuyển trang.
- [ ] Lỗi mạng → lỗi inline "Lỗi kết nối. Thử lại sau."
- [ ] Nút "Tạo phòng" xuất hiện trên nav khi `sessionStorage.userUID` có giá trị hợp lệ.
- [ ] Giao diện bar không phá vỡ layout hiện tại trên mobile (375px).

**Ước tính:** 2–3 giờ.

---

### TASK-10 · HNK · Thêm section "Phòng tôi đã tạo" vào `auth.html`

**Mô tả:** Đọc `auth.html` trước khi sửa, đặc biệt phần `div#loggedInView` và hàm JS hiển thị tiến độ. TASK-01 phải hoàn thành trước.

Thêm sau section tiến độ hiện có:
- Tiêu đề section "✏️ Phòng tôi đã tạo".
- Gọi `loadMyRooms(uid)` từ `auth.js` → render danh sách card, mỗi card hiển thị: tiêu đề phòng, mã phòng (font monospace, nổi bật), ngày tạo, nút "🗑️ Xóa".
- Trạng thái loading (spinner) trong lúc fetch.
- Empty state khi chưa có phòng: "Bạn chưa tạo phòng nào. Tạo phòng đầu tiên →"
- Nút "✏️ Tạo phòng mới" → link `create.html`.

**Tiêu chí hoàn thành:**
- [ ] Đăng nhập vào `auth.html` → section "Phòng tôi đã tạo" xuất hiện bên dưới tiến độ.
- [ ] Nếu chưa có phòng → hiện empty state với link tạo mới.
- [ ] Nếu có phòng → danh sách card hiển thị đúng tiêu đề và mã phòng.
- [ ] Danh sách hiển thị tối đa 20 phòng mới nhất (đây là giới hạn hiển thị — không có thông báo giới hạn tạo phòng).
- [ ] Các chức năng cũ (tiến độ học tập, sign out) không bị ảnh hưởng.

**Ước tính:** 2–3 giờ.

---

### TASK-11 · HNK · Viết logic xóa phòng trong `auth.html`

**Mô tả:** Trong `auth.html`, viết hàm `deleteRoom(uid, roomCode, cardElement)`. TASK-01 phải hoàn thành trước.

1. Hiển thị `confirm()` với nội dung "Xóa phòng này? Mã phòng sẽ hết hiệu lực."
2. Xác nhận → gọi `deleteCustomRoom(uid, roomCode)` từ `auth.js`.
3. Thành công → remove `cardElement` khỏi DOM.
4. Lỗi `permission-denied` → alert "Bạn không có quyền xóa phòng này."
5. Lỗi khác → alert "Xóa thất bại. Thử lại sau."

**Tiêu chí hoàn thành:**
- [ ] Nhấn Xóa → dialog xác nhận xuất hiện.
- [ ] Xác nhận → card biến mất khỏi danh sách; Firebase Console: document đã bị xóa ở cả `customRooms` và `users/{uid}/createdRooms`.
- [ ] Hủy dialog → không có gì thay đổi.

**Ước tính:** 1–2 giờ.

---

## TUẦN 3 — Hoàn thiện UI và kiểm thử

### TASK-12 · BHH · CSS và UI polish cho `create.html`

**Mô tả:** Hoàn thiện visual của `create.html`. TASK-03, TASK-04 và TASK-06 phải hoàn thành trước — đảm bảo LVN đã hoàn tất toàn bộ nội dung và logic `create.html` trước khi BHH thêm lớp UI polish.

- Preview card bên phải (desktop) cập nhật realtime theo tiêu đề và số câu hỏi đã điền.
- Progress bar "X/5 câu hoàn chỉnh" dưới form.
- Khối câu hỏi có accordion (click header để thu gọn/mở rộng) để trang không quá dài trên mobile.
- Trạng thái câu hỏi hoàn chỉnh → hiện badge "✓ Hoàn chỉnh" màu xanh lá trên header khối.

**Tiêu chí hoàn thành:**
- [ ] Gõ tiêu đề → preview card cập nhật ngay.
- [ ] Điền xong câu hỏi 1 → header khối 1 hiện "✓ Hoàn chỉnh".
- [ ] Progress bar hiển thị đúng số câu hoàn chỉnh.
- [ ] Accordion hoạt động đúng trên mobile (375px).

**Ước tính:** 2–3 giờ.

---

### TASK-13 · CKV · Kiểm thử luồng tạo và tham gia phòng (Happy Path)

**Mô tả:** Kiểm thử thủ công luồng chính từ đầu đến cuối. TASK-05, TASK-06, TASK-07, TASK-08, TASK-09 phải hoàn thành trước.

**Checklist kiểm thử:**
- [ ] Đăng nhập → vào `create.html` → điền form đầy đủ 5 câu hỏi → nhấn Xuất bản → nhận mã 6 ký tự.
- [ ] Firebase Console → `customRooms/{code}` tồn tại với đúng 5 câu hỏi và `timeLimit`.
- [ ] Mở tab mới → vào `index.html` → nhập mã → nhấn Tham gia → spinner → `room.html` load đúng phòng custom.
- [ ] Trong `room.html`: 5 ổ khóa hiển thị, câu hỏi đúng là câu đã tạo, timer đếm đúng thời gian đã chọn, clue spots ẩn.
- [ ] Trả lời đúng 5 câu → nhập mật mã → animation mở cửa → chuyển `result.html`.
- [ ] `result.html` hiển thị tên custom, không hiển thị dots tiến độ môn học, có nút "Về trang chủ".
- [ ] `localStorage` không có key `progress_[tên môn]` mới hoặc bị thay đổi.
- [ ] Vào `auth.html` → section "Phòng tôi đã tạo" → phòng vừa tạo xuất hiện trong danh sách.

**Ghi lại kết quả:** Tạo file `test-report-happy-path.md` trong thư mục `.kiro/specs/custom-escape-room/` ghi kết quả từng bước.

**Ước tính:** 2 giờ.

---

### TASK-14 · CKV · Kiểm thử các trường hợp lỗi và edge case

**Mô tả:** Kiểm thử các trường hợp không phải happy path. TASK-13 phải hoàn thành trước (để có phòng custom sẵn để test).

**Checklist kiểm thử:**

*Luồng lỗi:*
- [ ] Nhập mã không tồn tại trên `index.html` → lỗi inline hiển thị, không chuyển trang.
- [ ] Truy cập trực tiếp `room.html?mode=custom&code=KHONGCO` → `showLoadError` hiển thị, nút "← Quay lại" hoạt động.
- [ ] Vào `create.html` chưa đăng nhập → redirect về `auth.html`.
- [ ] Nhấn Xuất bản khi form chưa đầy đủ → field lỗi highlight đỏ, trang scroll đến đó.

*Danh sách phòng:*
- [ ] Tạo nhiều phòng → `auth.html` chỉ hiển thị tối đa 20 phòng mới nhất, sắp xếp từ mới đến cũ.
- [ ] Xóa 1 phòng → card biến mất, kiểm tra Firebase Console: document xóa đúng ở cả hai collection.

*Guest và người đăng nhập:*
- [ ] Guest (không có `userUID`) chơi phòng custom → game chạy bình thường, không lỗi.
- [ ] Guest hoàn thành phòng → `result.html` hiển thị đúng, Firestore không có document kết quả mới.
- [ ] Người đăng nhập hoàn thành → Firestore có document `users/{uid}/progress/__custom___room{code}`.

*Chuyển đổi Custom ↔ Thường:*
- [ ] Chơi phòng custom → hoàn thành → chọn môn học → vào phòng thường → `sessionStorage.isCustomRoom` đã bị xóa, game phòng thường chạy đúng.
- [ ] Tiến độ phòng thường (trong `localStorage`) không bị thay đổi trước và sau khi chơi phòng custom.

*Hết giờ:*
- [ ] Để hết giờ trong phòng custom → `result.html` hiển thị banner hết giờ, tên custom, nút "Về trang chủ".

*Replay:*
- [ ] Hoàn thành phòng custom → `result.html` → nhấn "Chơi lại phòng này" → `room.html?mode=custom&code=...` với đúng mã.
- [ ] Chủ phòng xóa phòng → người khác nhấn Replay → `room.html` hiện `showLoadError`.

**Ghi lại kết quả:** Tạo file `test-report-edge-cases.md` trong thư mục `.kiro/specs/custom-escape-room/`.

**Ước tính:** 3 giờ.

---

### TASK-15 · CKV · Kiểm thử trên mobile và cross-browser

**Mô tả:** Dùng DevTools responsive mode. TASK-13 phải hoàn thành trước.

**Viewport cần kiểm tra:** iPhone SE (375×667), iPad (768×1024), Desktop (1280×800).

**Trên mỗi viewport:**
- [ ] `create.html` — form đọc được, 5 khối câu hỏi không overflow, nút xuất bản trong tầm nhìn.
- [ ] `index.html` — join-room-bar không phá vỡ hero section.
- [ ] `room.html?mode=custom&...` — SVG room hiển thị đúng, câu hỏi panel đọc được, loading overlay hiển thị đúng vị trí.

**Trình duyệt cần test:** Chrome, Firefox, Safari (nếu có macOS).

**Ghi lại kết quả:** Thêm vào report kiểm thử, ghi rõ trình duyệt và viewport.

**Ước tính:** 1–2 giờ.

---

### TASK-16 · CBL · Triển khai Firestore Security Rules

**Mô tả:** Vào Firebase Console → Firestore → Rules. Triển khai rules theo `design.md §12`. TASK-02 phải hoàn thành trước (để có document structure thực tế để test).

Rules cần triển khai:
- `customRooms/{roomCode}`: read công khai; create chỉ khi đã xác thực, `createdBy == uid`, document chưa tồn tại (`!exists(...)`), `title` là string không rỗng ≤ 60 ký tự, `timeLimit` thuộc `[420, 600, 900]`, `questions` là list đúng 5 phần tử; update bị từ chối (`allow update: if false`); delete chỉ khi `createdBy == uid`.
- `users/{uid}/progress/{document}` (đã có rule hiện tại, giữ nguyên — chỉ UID tương ứng được đọc/ghi).
- `users/{uid}/createdRooms/{roomCode}` (**bổ sung mới, không được ghi đè rule progress**):
  - read: chỉ khi `request.auth != null && request.auth.uid == uid` — UID khác không được đọc danh sách phòng của người khác.
  - create: chỉ khi `request.auth != null && request.auth.uid == uid` — UID khác không được tạo document vào sub-collection của người khác.
  - delete: chỉ khi `request.auth != null && request.auth.uid == uid` — UID khác không được xóa document.
  - update: `if false` — không cho phép cập nhật (document này chỉ được tạo và xóa).

**Yêu cầu triển khai:** Viết rules theo cấu trúc lồng nhau (`match /users/{uid}/createdRooms/{roomCode}`) riêng biệt với rule progress hiện có. Không được vô tình xóa hoặc thay thế rule `users/{uid}/progress/{document}` hiện tại — kiểm tra lại Rules Editor trước khi nhấn Publish.

**Publish rules và verify từng case:**
- [ ] Guest đọc `customRooms/{code}` → thành công.
- [ ] Guest tạo document vào `customRooms` → thất bại (PERMISSION_DENIED).
- [ ] Đăng nhập User A, tạo phòng → thành công.
- [ ] Đăng nhập User B, cố xóa phòng của User A → thất bại (PERMISSION_DENIED).
- [ ] Đăng nhập User A, cố sửa phòng của chính mình → thất bại (`update: false`).
- [ ] Đăng nhập User A, xóa phòng của chính mình → thành công.
- [ ] Đăng nhập User A, cố ghi vào `users/{uid_B}/createdRooms/` của User B → thất bại.
- [ ] Đăng nhập User A, đọc `users/{uid_A}/createdRooms/` của chính mình → thành công.
- [ ] Đăng nhập User B, cố đọc `users/{uid_A}/createdRooms/` của User A → thất bại (PERMISSION_DENIED).
- [ ] Đăng nhập User A, cố tạo document vào `users/{uid_B}/createdRooms/` của User B → thất bại.
- [ ] Rule `users/{uid}/progress/{document}` không bị thay đổi — đăng nhập User A, đọc/ghi progress của chính mình vẫn thành công sau khi deploy rules mới.

**Lưu ý:** Dùng Firebase Emulator hoặc tạo test user riêng để kiểm tra cross-user. Không dùng tài khoản thật để kiểm tra case thất bại.

**Ước tính:** 2–3 giờ.

---

## Tóm tắt phân công

| Thành viên | Tasks | Tổng ước tính |
|---|---|---|
| Chung Bách Luân (CBL) | TASK-01, TASK-02, TASK-07A, TASK-07B, TASK-16 | 11–16 giờ |
| Lê Vũ Nam (LVN) | TASK-03, TASK-04, TASK-05, TASK-06 | 8–12 giờ |
| Bùi Hoàng Hà (BHH) | TASK-09, TASK-12 | 4–6 giờ |
| Hoàng Nguyên Khang (HNK) | TASK-08, TASK-10, TASK-11 | 5–8 giờ |
| Chiêm Kiến Văn (CKV) | TASK-13, TASK-14, TASK-15 | 6–7 giờ |

---

## Thứ tự phụ thuộc

```
TASK-01 (CBL) ──────────────────────────┐
                                        ├─→ TASK-10 (HNK)
                                        └─→ TASK-11 (HNK)

TASK-02 (CBL) ──┐
                ├─→ TASK-05 (LVN)   [TASK-01 không bắt buộc: saveCustomRoomWithUniqueCode
                │                    đã xử lý cả hai document trong transaction]
                ├─→ TASK-07A (CBL)
                ├─→ TASK-09 (BHH)
                └─→ TASK-16 (CBL)

TASK-03 (LVN) ──┐
TASK-04 (LVN) ──┴─→ TASK-05 (LVN) ──→ TASK-06 (LVN)

TASK-07A (CBL) ──→ TASK-07B (CBL) ──→ TASK-08 (HNK)

TASK-05, TASK-06, TASK-07B, TASK-08, TASK-09 đều phải xong trước TASK-13 (CKV)
TASK-10, TASK-11 phải xong trước TASK-13 (CKV)
TASK-13 phải xong trước TASK-14 và TASK-15 (CKV)
TASK-06 (LVN) phải xong trước TASK-12 (BHH) — BHH polish sau khi LVN hoàn tất create.html
TASK-12 (BHH) có thể song song với TASK-07–09, không có dependency với CBL hay HNK
TASK-16 (CBL) có thể song song với TASK-07–09, không cần đợi CBL/BHH xong
```
