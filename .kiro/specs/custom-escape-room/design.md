# Design — Tự tạo phòng (Custom Escape Room)

## 1. Kiến trúc tổng quan

Tính năng được xây dựng hoàn toàn **bổ sung** vào website tĩnh hiện tại. Không sửa đổi game engine trong `room.html` ngoài phần đọc dữ liệu đầu vào. Luồng tổng quan:

```
index.html / topics.html
    │
    ├─ Nhập mã phòng → joinRoom(code) → room.html?mode=custom&code=XXXXXX
    │
    └─ Nút "Tạo phòng" → create.html
                             │
                             └─ Lưu Firestore → modal mã phòng
                                                   │
                                                   └─ room.html?mode=custom&code=XXXXXX
```

---

## 2. Cấu trúc file mới và file thay đổi

### File mới

| File | Mô tả |
|---|---|
| `create.html` | Trang tạo phòng — form nhập tiêu đề + 5 câu hỏi, nút xuất bản |
| `js/custom-room.js` | ES module — các hàm đọc/ghi Firestore cho phòng custom |

### File thay đổi

| File | Thay đổi |
|---|---|
| `index.html` | Thêm ô nhập mã phòng + nút Tham gia; thêm nút "Tạo phòng" vào nav |
| `topics.html` | Thêm ô nhập mã phòng + nút Tham gia; thêm nút "Tạo phòng" vào nav |
| `room.html` | Thêm khối JS ở đầu `<script>` để detect mode=custom và inject `QB`, `CLUES`, tiêu đề, timer từ Firestore |
| `auth.html` | Thêm section "Phòng tôi đã tạo" vào trang hồ sơ đã đăng nhập |
| `js/auth.js` | Thêm 3 hàm export: `saveCustomRoom`, `loadMyRooms`, `deleteCustomRoom` |

---

## 3. Cấu trúc dữ liệu Firestore

### Collection: `customRooms`

Mỗi document đại diện cho một phòng custom. Document ID = mã phòng 6 ký tự (ví dụ: `AB3X7K`).

```
customRooms/{roomCode}
  ├── roomCode:    string        // "AB3X7K" — trùng với document ID để query dễ
  ├── title:       string        // Tiêu đề phòng, tối đa 60 ký tự
  ├── description: string        // Mô tả ngắn, tối đa 120 ký tự (có thể rỗng)
  ├── timeLimit:   number        // Giây: 420 | 600 | 900
  ├── createdBy:   string        // Firebase UID của người tạo
  ├── createdAt:   Timestamp     // serverTimestamp()
  ├── questions: [               // Array đúng 5 phần tử, thứ tự cố định
  │     {
  │       t: string,             // Nội dung câu hỏi (tối đa 200 ký tự)
  │       c: [string × 4],       // 4 lựa chọn A/B/C/D (mỗi cái tối đa 80 ký tự)
  │       a: "A"|"B"|"C"|"D",   // Đáp án đúng
  │       e: string              // Giải thích (tùy chọn, có thể rỗng)
  │     },
  │     ... (×5)
  │   ]
```

> **Ghi chú về schema:** Trường `questions[i].t`, `.c`, `.a`, `.e` giữ cùng tên với `QB` hardcode trong `room.html` để inject thẳng mà không cần chuyển đổi.

### Sub-collection của user (mở rộng schema hiện tại)

Thêm document vào sub-collection `createdRooms` dưới user để quản lý phòng theo chủ sở hữu:

```
users/{uid}/createdRooms/{roomCode}
  ├── roomCode:  string
  ├── title:     string
  ├── createdAt: Timestamp
```

Collection này chỉ dùng để liệt kê phòng của một user (REQ-07) — tránh phải query toàn bộ `customRooms` với filter.

---

## 4. Hàm Firestore mới trong `js/auth.js`

Ba hàm được thêm vào cuối `auth.js`, sử dụng các import đã có sẵn ở đầu file (`doc`, `setDoc`, `getDoc`, `getDocs`, `collection`, `serverTimestamp`). Cần bổ sung import `deleteDoc`, `query`, `orderBy`, `limit` từ Firebase Firestore CDN.

```js
// Lưu phòng custom lên Firestore
export async function saveCustomRoom(uid, roomCode, roomData) { ... }

// Tải danh sách phòng do user tạo (tối đa 20)
export async function loadMyRooms(uid) { ... }

// Xóa phòng custom (xóa cả customRooms/{code} và users/{uid}/createdRooms/{code})
export async function deleteCustomRoom(uid, roomCode) { ... }
```

Hàm đọc phòng để tham gia chơi không cần export từ `auth.js` — `custom-room.js` tự khởi tạo Firebase app độc lập hoặc import FIREBASE_CONFIG từ `auth.js`.

---

## 5. Module `js/custom-room.js`

ES module riêng để không làm nặng thêm `auth.js`. Dùng `import { FIREBASE_CONFIG } from './auth.js'`.

```js
// Tạo mã phòng ngẫu nhiên 6 ký tự, kiểm tra không trùng Firestore
export async function generateUniqueCode(db) { ... }

// Đọc dữ liệu phòng custom từ Firestore theo roomCode
export async function fetchCustomRoom(roomCode) { ... }
```

---

## 6. Trang `create.html`

### Layout

Dùng cùng layout pattern với `topics.html`:

```
<nav>  (giống các trang khác, có user-widget)
<main class="page-content">
  <div class="page-header">   Tiêu đề trang
  <div class="container">
    <div class="create-layout">   grid 2 cột: form bên trái, preview bên phải
      <form id="createForm">
        <!-- Section 1: Thông tin phòng -->
        <!-- Section 2: 5 khối câu hỏi -->
        <button id="publishBtn" disabled>📤 Xuất bản</button>
      </form>
      <div class="room-preview">   preview realtime
    </div>
  </div>
</main>
```

### Validation client-side

Chạy `validateForm()` mỗi khi user gõ vào bất kỳ input nào (event `input`). Hàm kiểm tra tất cả 5 câu hỏi đầy đủ → enable/disable nút xuất bản.

### Luồng xuất bản

```
publishBtn.click
  → validateForm() → nếu invalid: highlight lỗi, dừng
  → publishBtn.disabled = true, showSpinner()
  → generateUniqueCode(db)
  → saveCustomRoom(uid, code, formData)
  → saveCustomRoom thành công → showSuccessModal(code)
  → saveCustomRoom thất bại   → showError(message)
```

---

## 7. Tích hợp vào `room.html`

Thêm khối sau vào ngay **đầu** `<script>` block hiện tại (trước khai báo `QB`), không sửa bất kỳ dòng nào khác:

```js
// ─── CUSTOM ROOM MODE ────────────────────────────────
(async function injectCustomRoom() {
  const params = new URLSearchParams(location.search);
  const mode   = params.get('mode');
  const code   = params.get('code');
  if (mode !== 'custom' || !code) return;  // chế độ thông thường, không làm gì

  try {
    const { fetchCustomRoom } = await import('./js/custom-room.js');
    const room = await fetchCustomRoom(code);
    if (!room) { alert('Mã phòng không hợp lệ.'); history.back(); return; }

    // Ghi đè QB cho topic đang chạy
    window.__CUSTOM_ROOM__ = room;
  } catch(e) {
    console.error('Custom room load error:', e);
  }
})();
```

Sau đó, tại dòng khởi tạo `allQ`:

```js
// Dòng hiện tại:
const allQ = isRoom2 ? ... : (QB[topic] || QB["Toán học"]);

// Thay thành:
const allQ = window.__CUSTOM_ROOM__
  ? window.__CUSTOM_ROOM__.questions
  : isRoom2 ? ... : (QB[topic] || QB["Toán học"]);
```

Và tại dòng khởi tạo `G.timeLeft`:

```js
// Dòng hiện tại:
timeLeft: ({easy:900,medium:600,hard:420}[diff] || 600)

// Thay thành:
timeLeft: window.__CUSTOM_ROOM__
  ? window.__CUSTOM_ROOM__.timeLimit
  : ({easy:900,medium:600,hard:420}[diff] || 600)
```

> **Phạm vi thay đổi:** Chỉ 3 vị trí trong `room.html`. Không đụng đến SVG, game state, timer logic, keypad, hay door animation.

---

## 8. Tích hợp ô nhập mã phòng vào `index.html` và `topics.html`

Thêm đoạn HTML sau vào section phù hợp (phần hero của `index.html`, phần filter của `topics.html`):

```html
<div class="join-room-bar">
  <input id="joinCodeInput" class="input" type="text" maxlength="6"
         placeholder="Nhập mã phòng (VD: AB3X7K)"
         oninput="this.value=this.value.toUpperCase()" />
  <button id="joinRoomBtn" class="btn btn-primary" onclick="joinRoom()" disabled>
    🚀 Tham gia
  </button>
</div>
```

```js
document.getElementById('joinCodeInput').addEventListener('input', function() {
  document.getElementById('joinRoomBtn').disabled = this.value.length < 6;
});

async function joinRoom() {
  const code = document.getElementById('joinCodeInput').value.trim().toUpperCase();
  // Kiểm tra nhanh độ dài
  if (code.length !== 6) return;
  // Chuyển trang, để room.html tự fetch Firestore
  location.href = `room.html?mode=custom&code=${code}`;
}
```

> Không validate Firestore ở bước này — để `room.html` xử lý. Giữ UX đơn giản: nhập 6 ký tự → vào ngay. Nếu mã sai, `room.html` sẽ hiện alert và back.

---

## 9. Tích hợp vào `auth.html` — Section "Phòng tôi đã tạo"

Trong block đã đăng nhập (`div#loggedInView`), thêm section mới sau phần "Tiến độ học tập":

```html
<div class="section-title mt-3">✏️ Phòng tôi đã tạo</div>
<div id="myRoomsList">
  <!-- Render bởi JS: loadMyRooms(uid) → danh sách card -->
</div>
<a href="create.html" class="btn btn-primary btn-sm mt-1">+ Tạo phòng mới</a>
```

---

## 10. Firestore Security Rules (bổ sung)

Thêm vào rules hiện tại:

```
match /customRooms/{roomCode} {
  // Ai cũng đọc được (để tham gia phòng không cần đăng nhập)
  allow read: if true;
  // Chỉ user đã đăng nhập mới tạo/xóa phòng của mình
  allow create: if request.auth != null
                && request.resource.data.createdBy == request.auth.uid;
  allow delete: if request.auth != null
                && resource.data.createdBy == request.auth.uid;
}

match /users/{uid}/createdRooms/{roomCode} {
  allow read, write: if request.auth != null && request.auth.uid == uid;
}
```

---

## 11. Luồng dữ liệu đầy đủ

```
[create.html] User điền form
      │
      ▼
generateUniqueCode()  →  đọc Firestore: getDoc(customRooms/{code}) để kiểm tra trùng
      │
      ▼
saveCustomRoom(uid, code, data)
  ├─ setDoc(customRooms/{code}, {...})
  └─ setDoc(users/{uid}/createdRooms/{code}, {roomCode, title, createdAt})
      │
      ▼
Modal hiện mã → user copy / nhấn "Chơi thử"
      │
      ▼
room.html?mode=custom&code=AB3X7K
      │
      ▼
injectCustomRoom() → fetchCustomRoom("AB3X7K")
  └─ getDoc(customRooms/AB3X7K) → trả về { title, questions, timeLimit }
      │
      ▼
window.__CUSTOM_ROOM__ = room
QB / timeLeft lấy từ __CUSTOM_ROOM__
Game chạy bình thường với 5 ổ khóa hiện tại
```
