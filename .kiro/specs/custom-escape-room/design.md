# Design — Tự tạo phòng (Custom Escape Room)

## 1. Kiến trúc tổng quan

Tính năng được xây dựng hoàn toàn **bổ sung** vào website tĩnh hiện tại. Game engine trong `room.html` giữ nguyên — SVG, timer, hệ sao, keypad, door animation, clue system không thay đổi về logic. Chỉ sửa phần đọc dữ liệu đầu vào và phần lưu/điều hướng kết quả.

```
index.html / topics.html
    │
    ├─ Nhập mã phòng → joinRoom(code) → kiểm tra Firestore → room.html?mode=custom&code=XXXXXX
    │
    └─ Nút "Tạo phòng" → create.html
                             │
                             └─ batch write Firestore → modal mã phòng
                                                            │
                                                            └─ room.html?mode=custom&code=XXXXXX
```

---

## 2. Cấu trúc file mới và file thay đổi

### File mới

| File | Mô tả |
|---|---|
| `create.html` | Trang tạo phòng — form nhập tiêu đề + 5 câu hỏi, nút xuất bản |
| `js/custom-room.js` | ES module — đọc phòng custom từ Firestore, sinh mã phòng |

### File thay đổi

| File | Nội dung thay đổi |
|---|---|
| `index.html` | Thêm ô nhập mã phòng + nút Tham gia; thêm nút "Tạo phòng" vào nav |
| `topics.html` | Như `index.html` |
| `room.html` | Thêm async IIFE entry point; bọc phần khởi tạo vào `_initGame()`; expose hàm game lên `window`; sửa 4 vị trí tính toán |
| `result.html` | Thêm guard `isCustomRoom` trước 3 thao tác: ghi localStorage, render dots tiến độ, nút điều hướng |
| `auth.html` | Thêm section "Phòng tôi đã tạo" vào block đã đăng nhập |
| `js/auth.js` | Thêm 3 hàm export; bổ sung import `writeBatch`, `deleteDoc`, `query`, `orderBy`, `limit` |

---

## 3. Cấu trúc dữ liệu Firestore

### 3a. Collection `customRooms` — dữ liệu phòng

Document ID = mã phòng 6 ký tự (ví dụ: `AB3X7K`).

```
customRooms/{roomCode}
  ├── roomCode:    string        // "AB3X7K"
  ├── title:       string        // Tối đa 60 ký tự
  ├── description: string        // Tùy chọn, tối đa 120 ký tự
  ├── timeLimit:   number        // Giây: 420 | 600 | 900
  ├── createdBy:   string        // Firebase UID — KHÔNG lưu tên/email/ảnh
  ├── createdAt:   Timestamp
  └── questions:   array(5)      // Xem §3b
```

> **Bảo mật danh tính:** Document chỉ lưu `createdBy` (UID). Không lưu `displayName`, `email`, hay `photoURL` — người tham gia đọc document không suy ra danh tính người tạo.

### 3b. Schema câu hỏi và hạn chế bảo mật đáp án

```
questions[i]:
  ├── t: string          // Nội dung câu hỏi (tối đa 200 ký tự)
  ├── c: array(4)        // 4 lựa chọn, mỗi cái tối đa 80 ký tự
  ├── a: "A"|"B"|"C"|"D" // Đáp án đúng
  └── e: string          // Giải thích (tùy chọn, tối đa 200 ký tự)
```

Trường `t`, `c`, `a`, `e` giữ cùng tên với object trong `QB` và `QB_ROOM2` hardcode trong `room.html`. `loadQ(i)` đọc `q.t`, `q.c`, `q.a`, `q.e` trực tiếp — dùng cùng schema cho phép inject vào `QS` mà không cần adapter. `confirmAns()` hiển thị `q.e` sau khi trả lời — giải thích custom sẽ hiển thị đúng chỗ, không cần sửa thêm.

**Hạn chế bảo mật đã biết và được nhóm chấp nhận:** Với static site không có API backend, trường `a` được tải về client cùng câu hỏi. Người chơi tinh ý có thể đọc đáp án qua DevTools → Network tab. Giải pháp triệt để (Cloud Function validation) vượt phạm vi MVP. Trường `a` không hiển thị trong UI trước khi trả lời — đây là mức bảo vệ hợp lý cho use case học sinh.

### 3c. Sub-collection `users/{uid}/createdRooms` — index phòng theo chủ sở hữu

```
users/{uid}/createdRooms/{roomCode}
  ├── roomCode:  string
  ├── title:     string
  └── createdAt: Timestamp
```

Dùng để liệt kê phòng của một user trong `auth.html` — tránh query toàn bộ `customRooms` với filter.

---

## 4. Firebase integration trong `js/custom-room.js`

### 4a. Khởi tạo Firebase — tránh trùng lặp app

`js/auth.js` hiện tại khởi tạo Firebase app default với `initializeApp(FIREBASE_CONFIG)` (không có tên). Gọi lại `initializeApp` với config tương tự sẽ throw `"Firebase App named '[DEFAULT]' already exists"`.

`custom-room.js` dùng named app để tránh xung đột:

```js
import { FIREBASE_CONFIG } from './auth.js';
// FIREBASE_CONFIG được export tại dòng 16 của auth.js — đã xác minh.

import { initializeApp, getApps }
  from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import { getFirestore, doc, getDoc, writeBatch, serverTimestamp }
  from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const _existingApp = getApps().find(a => a.name === 'custom-room');
const app = _existingApp || initializeApp(FIREBASE_CONFIG, 'custom-room');
const db  = getFirestore(app);
```

### 4b. `fetchCustomRoom` — phân biệt rõ hai loại lỗi

Hàm trả về union type để caller hiển thị thông báo đúng:

```js
export async function fetchCustomRoom(roomCode) {
  // Trả về: { data: object } | { notFound: true } | { error: Error }
  try {
    const snap = await getDoc(doc(db, 'customRooms', roomCode));
    if (!snap.exists()) return { notFound: true };
    return { data: snap.data() };
  } catch (err) {
    return { error: err };
  }
}
```

**Cách caller xử lý:**
```js
const result = await fetchCustomRoom(code);
if      (result.notFound) showError('Không tìm thấy phòng. Mã có thể không tồn tại hoặc đã bị xóa.');
else if (result.error)    showError('Không thể tải phòng. Kiểm tra kết nối mạng và thử lại.');
else                      proceed(result.data);
```

### 4c. Tạo mã phòng và ghi Firestore — dùng `runTransaction`

**Vấn đề với batch write:** `generateUniqueCode` (kiểm tra mã) và `saveCustomRoom` (ghi document) là hai bước riêng. Nếu dùng `batch.set`, không có gì ngăn hai người dùng cùng sinh mã giống nhau, cùng pass `getDoc` check, rồi cùng ghi — người thứ hai sẽ ghi đè phòng của người thứ nhất nếu Security Rule không chặn kịp.

**Giải pháp: `runTransaction`** — đọc và ghi trong cùng một atomic operation. Nếu document đã tồn tại tại thời điểm commit, transaction tự động fail. Client thử mã khác và lặp lại, tối đa 10 lần:

```js
// Cần thêm import: runTransaction từ firebase-firestore CDN
import { getFirestore, doc, getDoc, runTransaction, serverTimestamp }
  from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // loại 0/O, 1/I tránh nhầm

function _genCode() {
  let code = '';
  for (let i = 0; i < 6; i++) code += CHARS[Math.floor(Math.random() * CHARS.length)];
  return code;
}

export async function saveCustomRoomWithUniqueCode(uid, roomData) {
  // Trả về: { roomCode } khi thành công | { error, type } khi thất bại
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = _genCode();
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(doc(db, 'customRooms', code));
        if (snap.exists()) {
          // Mã đã tồn tại — throw để thoát transaction, vòng lặp thử mã mới
          throw { _codeExists: true };
        }
        tx.set(doc(db, 'customRooms', code), {
          roomCode:    code,
          title:       roomData.title,
          description: roomData.description || '',
          timeLimit:   roomData.timeLimit,
          createdBy:   uid,
          createdAt:   serverTimestamp(),
          questions:   roomData.questions,
        });
        tx.set(doc(db, 'users', uid, 'createdRooms', code), {
          roomCode:  code,
          title:     roomData.title,
          createdAt: serverTimestamp(),
        });
      });
      return { roomCode: code }; // thành công
    } catch (err) {
      if (err._codeExists) continue; // thử mã mới
      // Lỗi khác (permission-denied, dữ liệu không hợp lệ, mạng...): không retry
      return { error: err, type: _classifyError(err) };
    }
  }
  return { error: new Error('Không thể sinh mã duy nhất sau 10 lần thử.'), type: 'code-exhausted' };
}

function _classifyError(err) {
  if (err.code === 'permission-denied') return 'permission';
  if (err.code === 'invalid-argument')  return 'invalid-data';
  return 'network';
}
```

**Cách caller trong `create.html` xử lý từng loại lỗi:**

```js
const result = await saveCustomRoomWithUniqueCode(uid, formData);

if (result.roomCode) {
  showSuccessModal(result.roomCode);
} else {
  switch (result.type) {
    case 'permission':
      showError('Không có quyền tạo phòng. Đăng nhập lại và thử lại.');
      break;
    case 'invalid-data':
      showError('Dữ liệu không hợp lệ. Kiểm tra lại nội dung câu hỏi.');
      break;
    case 'code-exhausted':
      showError('Không thể tạo mã phòng. Thử lại sau.');
      break;
    default:
      showError('Lỗi kết nối. Kiểm tra mạng và thử lại.');
  }
  // Dữ liệu form giữ nguyên — re-enable nút xuất bản
  publishBtn.disabled = false;
  hideSpinner();
}
```

**Lý do không dùng `batch.set` cho bước tạo phòng:** `writeBatch` không có cơ chế đọc-rồi-ghi trong cùng transaction. Transaction đảm bảo "nếu `customRooms/{code}` đã tồn tại thì toàn bộ write không thực hiện" — đây là điều `writeBatch` không làm được.

**`deleteCustomRoom` vẫn dùng `writeBatch`** vì xóa không cần kiểm tra điều kiện trước.

> **Điều chỉnh import:** `custom-room.js` cần thêm `runTransaction` vào import từ firestore CDN. `auth.js` vẫn thêm `writeBatch`, `deleteDoc`, `query`, `orderBy`, `limit` cho các hàm khác như đã thiết kế.

---

## 5. Hàm Firestore mới trong `js/auth.js`

Thêm vào cuối `auth.js`. Import hiện có tại dòng 26: `doc`, `getDoc`, `setDoc`, `collection`, `getDocs`, `serverTimestamp`. Cần **bổ sung** vào dòng import đó: `writeBatch`, `deleteDoc`, `query`, `orderBy`, `limit`.

### `saveCustomRoom` — đã được thay thế bởi `saveCustomRoomWithUniqueCode`

Hàm `saveCustomRoom(uid, roomCode, roomData)` trong thiết kế cũ nhận `roomCode` từ bên ngoài và dùng `writeBatch`. Thiết kế mới gộp sinh mã và ghi vào một hàm duy nhất `saveCustomRoomWithUniqueCode(uid, roomData)` dùng `runTransaction` — xem §4c.

`auth.js` chỉ cần export `saveCustomRoomWithUniqueCode` (đặt trong `custom-room.js` vì dùng transaction trên `db` của module đó), `loadMyRooms`, và `deleteCustomRoom`.
```

### `loadMyRooms`

```js
export async function loadMyRooms(uid) {
  try {
    const q = query(
      collection(db, 'users', uid, 'createdRooms'),
      orderBy('createdAt', 'desc'),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs.map(d => d.data());
  } catch (err) {
    console.error('loadMyRooms error:', err);
    return [];
  }
}
```

### `deleteCustomRoom` — batch delete đảm bảo nhất quán

```js
export async function deleteCustomRoom(uid, roomCode) {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'customRooms', roomCode));
  batch.delete(doc(db, 'users', uid, 'createdRooms', roomCode));
  await batch.commit();
  // Atomic: nếu commit fail, cả hai document đều còn nguyên
}
```

---

## 6. Tích hợp vào `room.html`

### 6a. Bản đồ biến — đã xác minh từ source code

Script block nằm từ dòng 942 đến 2274. Tất cả khai báo top-level thuộc global scope. Các biến cần điều chỉnh cho mode custom:

| Biến | Dòng | Hàm sử dụng | Điều chỉnh cần thiết |
|---|---|---|---|
| `allQ` → `QS` | 1094–1096 | `loadQ()`, `confirmAns()` | Nguồn từ `__CUSTOM_ROOM__.questions` nếu custom |
| `CLUES` | 1099 | `init()`, `renderRoom2SVG()`, `openClue()`, `doUseClue()` | `[]` nếu custom |
| `G.timeLeft` | 1117 | `tick()`, `updateTimer()`, `openDoor()` | Từ `__CUSTOM_ROOM__.timeLimit` nếu custom |
| `topic` | 1085 | `init()`, `openDoor()`, `autoEnd()`, `renderRoom2SVG()` | Giữ nguyên; `openDoor()` phân nhánh riêng |
| `diff` | 1087 | `init()`, `openDoor()`, `autoEnd()` | Thay bằng `_initTime` trong `openDoor`/`autoEnd` |

**Biến không thay đổi:** `DIGITS`, `LNAMES`, `rNames`, `rIcons`, `rIdx`, `roomNum`, `isRoom2`, `pendingClue`.

> `LNAMES` được dùng trong `loadQ()` để hiển thị tên ổ khóa (Giường, Kệ sách…). Phòng custom dùng tên mặc định này — không cần override.

### 6b. Hai khối global scope cuối script dùng `G` và `tick`

Đây là phát hiện quan trọng từ xác minh source code. Hai khối **không nằm trong hàm nào** ở cuối script (dòng 2255–2272):

```js
// Khối 1 — gắn click listener trên .modal-overlay (dùng G.timer, tick)
document.querySelectorAll('.modal-overlay').forEach(o => {
  o.addEventListener('click', e => {
    if (e.target === o) {
      o.classList.remove('open');
      if (o.id === 'exitModal') { G.timer = setInterval(tick, 1000); }
    }
  });
});

// Khối 2 — glow animation setInterval (dùng G.solved, G.activeLock)
setInterval(() => {
  for (let i = 0; i < 5; i++) {
    if (!G.solved.has(i) && i !== G.activeLock) { ... }
  }
}, 1200);
```

Cả hai khối này tham chiếu `G` và `tick` — những thứ chỉ tồn tại sau khi `_initGame()` chạy. Nếu giữ chúng ở global scope, chúng sẽ chạy ngay lúc script load (trước khi `_initGame()` được gọi từ async IIFE) và gây `ReferenceError`. **Cả hai khối phải nằm bên trong `_initGame()`.**

### 6c. Cấu trúc mới của script block

```
Thứ tự thực thi mới trong <script> (dòng 942–2274):

[Giữ nguyên, không di chuyển]
  const QB = { ... }
  const CLUES_BANK = { ... }
  const QB_ROOM2 = { ... }
  ... (các const data lớn)
  function shuffle(a) { ... }

[Thêm mới — 1 dòng]
  let __CUSTOM_ROOM__ = null;

[Thêm mới — ~8 dòng]
  function showLoadError(msg) {
    document.body.innerHTML = `...thông báo lỗi + nút "← Quay lại"...`;
  }

[Thêm mới — async IIFE entry point, ~20 dòng]
  (async function () {
    const params = new URLSearchParams(location.search);
    if (params.get('mode') === 'custom') {
      const code = params.get('code') || '';
      if (!code) { showLoadError('Mã phòng không hợp lệ.'); return; }
      const { fetchCustomRoom } = await import('./js/custom-room.js');
      const result = await fetchCustomRoom(code);
      if (result.notFound) {
        showLoadError('Không tìm thấy phòng. Mã có thể không tồn tại hoặc đã bị xóa.');
        return;
      }
      if (result.error) {
        showLoadError('Không thể tải phòng. Kiểm tra kết nối mạng và thử lại.');
        return;
      }
      __CUSTOM_ROOM__ = result.data;
    }
    _initGame();   // ← chỉ gọi sau khi __CUSTOM_ROOM__ đã được điền (hoặc null)
  })();

[Bọc toàn bộ phần còn lại trong function _initGame()]
  function _initGame() {

    // --- Xóa trạng thái custom cũ nếu đây là phòng thông thường ---
    if (!__CUSTOM_ROOM__) {
      sessionStorage.removeItem('isCustomRoom');
      sessionStorage.removeItem('customRoomTitle');
      sessionStorage.removeItem('customRoomCode');
    }

    // --- Giữ nguyên từ dòng 1085 ---
    const topic   = sessionStorage.getItem('topic') || 'Toán học';
    const roomNum = parseInt(sessionStorage.getItem('roomNum') || '1');
    const diff    = sessionStorage.getItem('difficulty') || 'medium';
    const isRoom2 = roomNum === 2 && ...;
    function shuffle(a) { ... }  // đã khai báo ở trên nhưng cũng OK nếu còn ở đây

    // [SỬA] allQ: thêm điều kiện custom
    const allQ = __CUSTOM_ROOM__
      ? __CUSTOM_ROOM__.questions
      : isRoom2 ? (QB_ROOM2[topic] || QB[topic] || QB['Toán học'])
                : (QB[topic] || QB['Toán học']);

    const QS     = shuffle(allQ).slice(0, 5);

    // [SỬA] CLUES: rỗng cho custom room
    const CLUES  = __CUSTOM_ROOM__ ? [] :
      (isRoom2 ? (CLUES_BANK_ROOM2[topic] || CLUES_BANK[topic] || [])
               : (CLUES_BANK[topic] || []));

    const _boardSrc = isRoom2 ? BOARD_TXT_ROOM2 : BOARD_TXT;
    const _lockSrc  = isRoom2 ? LOCK_NAMES_ROOM2 : LOCK_NAMES;
    const DIGITS  = QS.map(() => Math.floor(Math.random() * 9) + 1);
    const LNAMES  = _lockSrc[topic] || _lockSrc['Toán học'];
    const rNames  = ROOM_NAMES_MAP[topic]  || ROOM_NAMES_MAP['Toán học'];
    const rIcons  = ROOM_ICONS_MAP[topic]  || ROOM_ICONS_MAP['Toán học'];
    const rIdx    = Math.min(roomNum - 1, rNames.length - 1);

    // [SỬA] G.timeLeft: dùng timeLimit của custom room
    let G = {
      stars: 5, activeLock: -1, solved: new Set(),
      selAns: null, answered: false,
      code: [], usedClueQ: new Set(), log: [], timer: null,
      timeLeft: __CUSTOM_ROOM__
        ? __CUSTOM_ROOM__.timeLimit
        : ({ easy: 900, medium: 600, hard: 420 }[diff] || 600),
    };

    // [THÊM] _initTime: lưu thời gian ban đầu — dùng trong openDoor() và autoEnd()
    const _initTime = G.timeLeft;

    // --- Tất cả hàm game giữ nguyên nội dung ---
    // tick(), updateTimer(), renderRoom2SVG(), clickDoorLock(), clickLock(),
    // loadQ(), pickAns(), confirmAns(), closeQ(), updateLock(), updateProg(),
    // showReveal(), closeReveal(), renderKpInp(), kp(), kpDel(), kpClr(),
    // submitCode(), openDoor(), autoEnd(), openClue(), closeClue(), doUseClue(),
    // loseStar(), openExit(), closeExit()
    // → không thay đổi nội dung, chỉ nằm trong _initGame() thay vì global

    // --- Hai khối global scope cũ (phải nằm trong _initGame) ---
    // Khối modal-overlay listener
    // Khối setInterval glow animation

    // --- Expose hàm cần inline onclick lên window ---
    // (xem §6d)

    // --- Khởi tạo game ---
    (function init() { ... })();  // giữ nguyên nội dung

    // --- Override tiêu đề và ẩn clue nếu custom ---
    // (xem §6e)
  }
```

### 6d. Expose hàm lên `window` — danh sách đầy đủ

Các hàm được gọi từ HTML inline `onclick`. Phân thành hai loại:

**Trong HTML tĩnh** (phải tồn tại tại thời điểm trang render):

| Hàm | HTML dòng |
|---|---|
| `openExit()` | 361 |
| `kp(n)` | 861–869, 871 |
| `kpDel()` | 870 |
| `kpClr()` | 872 |
| `submitCode()` | 873 |
| `closeReveal()` | 891 |
| `closeClue()` | 920 |
| `doUseClue()` | 921 |
| `closeExit()` | 933 |

**Trong HTML được inject bởi `loadQ()` lúc runtime** (phải tồn tại tại thời điểm user click):

| Hàm | Nguồn |
|---|---|
| `pickAns(el, letter)` | dòng 2003 — string template trong `loadQ()` |
| `confirmAns()` | dòng 2009 |
| `closeQ()` | dòng 2010 |

**Gán vào `window` ở cuối `_initGame()`, trước `init()`:**

```js
// Phải đặt trước (function init(){...})() để inline onclick trong HTML tĩnh
// tìm thấy hàm ngay khi DOM ready
window.kp          = kp;
window.kpDel       = kpDel;
window.kpClr       = kpClr;
window.submitCode  = submitCode;
window.closeReveal = closeReveal;
window.openExit    = openExit;
window.closeExit   = closeExit;
window.closeClue   = closeClue;
window.doUseClue   = doUseClue;
// pickAns, confirmAns, closeQ được inject vào DOM sau khi game load
// nên chỉ cần có trên window trước khi user click — cũng đặt ở đây
window.pickAns     = pickAns;
window.confirmAns  = confirmAns;
window.closeQ      = closeQ;
```

### 6e. Override tiêu đề và trạng thái sau `init()`

Thêm ngay sau `(function init(){...})()`:

```js
if (__CUSTOM_ROOM__) {
  // Override tiêu đề
  document.getElementById('navRoom').textContent   = `🎮 ${__CUSTOM_ROOM__.title}`;
  document.getElementById('roomTitle').textContent = `🎮 ${__CUSTOM_ROOM__.title}`;
  // Ẩn clue spots — CLUES=[] đã xử lý event listener, nhưng SVG element vẫn hiển thị
  ['svgClue0', 'svgClue1'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  });
  // Ghi trạng thái vào sessionStorage cho result.html đọc
  sessionStorage.setItem('isCustomRoom', '1');
  sessionStorage.setItem('customRoomTitle', __CUSTOM_ROOM__.title);
  sessionStorage.setItem('customRoomCode', __CUSTOM_ROOM__.roomCode);
}
```

> `CLUES = []` đã xử lý đúng: `init()` lặp `for(let i=0; i<CLUES.length && i<2; i++)` → không gắn event listener nào. Vòng lặp ẩn clue: `for(let i=CLUES.length; i<2; i++)` → ẩn cả `svgClue0` và `svgClue1`. Hai dòng ẩn ở trên là lớp backup phòng trường hợp SVG room 2 được render lại bởi `renderRoom2SVG()`.

### 6f. Tính thời gian — `_initTime` thống nhất

**Vấn đề:** `openDoor()` và `autoEnd()` tính `initTime` bằng `({easy:900,medium:600,hard:420}[diff]||600)`. Với phòng custom, `diff` không liên quan đến `timeLimit`.

**Giải pháp:** `_initTime` được khai báo ngay sau `G`, nắm giá trị `G.timeLeft` tại thời điểm khởi tạo. Cả `openDoor()` và `autoEnd()` dùng `_initTime` thay vì tự tính lại từ `diff`:

```js
// Trong _initGame(), sau khi khai báo G:
const _initTime = G.timeLeft;

// Trong openDoor() — SỬA dòng hiện tại:
// const initTime = ({easy:900,medium:600,hard:420}[diff]||600);  ← xóa
const initTime = _initTime;  // ← thay thế

// Trong autoEnd() — SỬA dòng hiện tại:
// const initTime = ({easy:900,medium:600,hard:420}[diff]||600);  ← xóa
// window.location.href = `...&time=${initTime}&...`
// thay thành:
window.location.href = `result.html?score=...&time=${_initTime}&...`;
```

### 6g. `openDoor()` — phân nhánh lưu kết quả và thiết lập trạng thái

```js
// Trong openDoor(), thay thế toàn bộ đoạn saveProgress hiện tại:
sessionStorage.setItem('lastAnswered', JSON.stringify(G.log));
sessionStorage.setItem('lastStars',    G.stars);

const uid = sessionStorage.getItem('userUID');
if (uid && uid !== 'guest') {
  import('./js/auth.js').then(m => {
    if (__CUSTOM_ROOM__) {
      // Lưu riêng, không ghi vào tiến độ môn học
      m.saveProgress(uid, '__custom__', __CUSTOM_ROOM__.roomCode, {
        score:    correct * 200 + G.stars * 60,
        correct,  total: 5,  stars: G.stars,  timeUsed
      }).catch(() => {});
    } else {
      m.saveProgress(uid, topic, roomNum, {
        score:    correct * 200 + G.stars * 60,
        correct,  total: 5,  stars: G.stars,  timeUsed
      }).catch(() => {});
    }
  }).catch(() => {});
}
// Guest: không gọi saveProgress

// Sau setTimeout redirect — không thay đổi
```

> `saveProgress` tạo Firestore path `users/{uid}/progress/__custom___room{roomCode}`. Key `__custom__` không va chạm với các key hiện tại dạng `Toán học_room1`.

### 6h. `autoEnd()` — đầy đủ sessionStorage và trạng thái Custom Room

`autoEnd()` hiện tại (đã xác minh từ source dòng 2206–2211):
```js
function autoEnd(){
  sessionStorage.setItem('lastAnswered', JSON.stringify(G.log));
  const correct=G.log.filter(a=>a.isCorrect).length;
  const initTime=({easy:900,medium:600,hard:420}[diff]||600);
  window.location.href=`result.html?score=...&time=${initTime}&stars=${G.stars}&timeout=1`;
}
```

Cần thêm hai điều:

1. **Ghi `lastStars`** — `openDoor()` hiện ghi `sessionStorage.setItem('lastStars', G.stars)` nhưng `autoEnd()` không ghi. Nếu `result.html` đọc `stars` từ URL param (đã có), không lỗi, nhưng `lastStars` nên nhất quán.

2. **Dùng `_initTime`** — thay `({easy:900,...}[diff]||600)` bằng `_initTime`.

Trạng thái `isCustomRoom`, `customRoomTitle`, `customRoomCode` đã được ghi vào sessionStorage tại `§6e` ngay sau `init()` hoàn tất, trước khi timer bắt đầu. `autoEnd()` không cần ghi lại — các key này đã có sẵn khi `result.html` load.

**Nội dung `autoEnd()` sau khi sửa (bên trong `_initGame()`):**

```js
function autoEnd() {
  sessionStorage.setItem('lastAnswered', JSON.stringify(G.log));
  sessionStorage.setItem('lastStars',    G.stars);
  const correct = G.log.filter(a => a.isCorrect).length;
  window.location.href = `result.html?score=${correct*200+G.stars*60}&correct=${correct}&total=5&time=${_initTime}&stars=${G.stars}&timeout=1`;
}
```

**Hai dòng sửa so với bản hiện tại:**
- Thêm `sessionStorage.setItem('lastStars', G.stars)`.
- Thay `({easy:900,medium:600,hard:420}[diff]||600)` bằng `_initTime`.

**Bảo đảm không hiển thị câu hỏi ôn tập cũ:** `lastAnswered` được ghi từ `G.log` ngay trước redirect — không còn dữ liệu cũ từ lần chơi trước vì `G.log` được khởi tạo là `[]` trong `_initGame()` cho mỗi lần chơi mới.

### 6i. Loading state — ẩn game trong khi tải Custom Room

Khi mode=custom, có khoảng thời gian async IIFE đang `await fetchCustomRoom()` — trong thời gian này, `_initGame()` chưa chạy và game chưa sẵn sàng. HTML tĩnh của `room.html` đã render sẵn `.game-wrap`, `.hud`, nav với nút "✕ Thoát" — người dùng có thể nhấn nút trong khi game chưa khởi tạo.

**Giải pháp: spinner overlay che toàn bộ game, chỉ xóa khi `_initGame()` hoàn tất.**

Thêm vào HTML của `room.html` (ngay trước `</body>`):

```html
<!-- Custom room loading overlay — chỉ hiển thị khi mode=custom -->
<div id="customLoadingOverlay" style="
  display: none; position: fixed; inset: 0; z-index: 9999;
  background: #0d0816;
  align-items: center; justify-content: center;
  flex-direction: column; gap: 1rem;
  font-family: var(--font); color: var(--light);
">
  <div style="font-size: 2rem">⏳</div>
  <div style="font-size: 1rem; font-weight: 700">Đang tải phòng...</div>
</div>
```

Trong async IIFE entry point:

```js
(async function () {
  const params = new URLSearchParams(location.search);
  if (params.get('mode') === 'custom') {
    // Hiện overlay ngay lập tức
    const overlay = document.getElementById('customLoadingOverlay');
    if (overlay) overlay.style.display = 'flex';

    const code = params.get('code') || '';
    if (!code) { showLoadError('Mã phòng không hợp lệ.'); return; }

    const { fetchCustomRoom } = await import('./js/custom-room.js');
    const result = await fetchCustomRoom(code);

    if (result.notFound) {
      showLoadError('Không tìm thấy phòng. Mã có thể không tồn tại hoặc đã bị xóa.');
      return;
    }
    if (result.error) {
      showLoadError('Không thể tải phòng. Kiểm tra kết nối mạng và thử lại.');
      return;
    }
    __CUSTOM_ROOM__ = result.data;
    // Overlay sẽ bị xóa bởi _initGame() sau khi game sẵn sàng
  }
  _initGame();
})();
```

Ở cuối `_initGame()`, sau khi `init()` hoàn tất và `window.xxx` được gán:

```js
// Xóa loading overlay — game đã sẵn sàng để tương tác
const overlay = document.getElementById('customLoadingOverlay');
if (overlay) overlay.style.display = 'none';
```

**Với phòng thường:** `mode !== 'custom'` → overlay không bao giờ được hiển thị (`display: none` mặc định). `_initGame()` được gọi đồng bộ ngay sau `if` block → không có độ trễ.

**`showLoadError()` cũng xóa overlay** (thay toàn bộ `document.body.innerHTML`) nên overlay tự mất khi lỗi hiển thị.

---

## 7. Trạng thái Custom Room trong sessionStorage

### 7a. Vòng đời của các key nhận diện

| Key | Ghi khi nào | Giá trị | Xóa khi nào |
|---|---|---|---|
| `isCustomRoom` | `_initGame()` → sau `init()`, nếu `__CUSTOM_ROOM__` tồn tại | `'1'` | `_initGame()` đầu hàm, nếu `__CUSTOM_ROOM__ === null` |
| `customRoomTitle` | Như trên | Tiêu đề phòng | Như trên |
| `customRoomCode` | Như trên | Mã phòng 6 ký tự | Như trên |

**Luồng quan trọng: phòng thường sau khi chơi custom**

Người dùng chơi custom → vào `result.html` → nhấn "Về trang chủ" → chọn môn học → vào `room.html` (không có URL param):
1. Async IIFE: `mode !== 'custom'` → `__CUSTOM_ROOM__` vẫn là `null`.
2. `_initGame()` chạy → đầu hàm: `removeItem('isCustomRoom')`, `removeItem('customRoomTitle')`, `removeItem('customRoomCode')`.
3. `init()` → game khởi tạo bình thường với `QB` hardcode.
4. `result.html` đọc `isCustomRoom` → `null` → không có guard nào kích hoạt.

**Không có trạng thái cũ ảnh hưởng lần chơi phòng thường tiếp theo.**

### 7b. Trường hợp người dùng vào `result.html` trực tiếp (không qua game)

`isCustomRoom` không được ghi → `result.html` hoạt động như phòng thường. Đây là hành vi chấp nhận được.

---

## 8. Thay đổi trong `result.html`

### 8a. Dữ liệu `result.html` đọc — đã xác minh từ source code

| Nguồn | Key / Param | Dùng để |
|---|---|---|
| URL params | `score`, `correct`, `total`, `time`, `stars`, `timeout` | Điểm số, thống kê — hoạt động đúng cho cả phòng thường và custom |
| sessionStorage | `lastAnswered` | Render phần ôn tập kiến thức (`knowledgeList`) |
| sessionStorage | `lastStars` | Fallback nếu URL param `stars` thiếu |
| sessionStorage | `topic` | Tên môn, tra `ROOM_NAMES_RESULT`, tính `maxRooms` |
| sessionStorage | `roomNum` | Render dots tiến độ, tính `nextRoom` |
| sessionStorage | `isCustomRoom` | [MỚI] Guard cho 3 thao tác |
| sessionStorage | `customRoomTitle` | [MỚI] Tên phòng custom |

### 8b. Ba thao tác cần guard

**Thao tác 1 — Ghi localStorage (hiện ghi vô điều kiện):**

```js
// Hiện tại (dòng 505–515):
const progressKey = `progress_${topic}`;
const existingProgress = JSON.parse(localStorage.getItem(progressKey) || '{}');
existingProgress[roomNum] = { completed: true, score, stars, correct, total };
localStorage.setItem(progressKey, JSON.stringify(existingProgress));
```

Nếu `topic = 'Toán học'` và `roomNum = 1` còn trong sessionStorage từ lần chơi trước, đoạn này sẽ ghi đè tiến độ phòng 1 Toán học. Với guard:

```js
if (!isCustomRoom) {
  const progressKey = `progress_${topic}`;
  const existingProgress = JSON.parse(localStorage.getItem(progressKey) || '{}');
  existingProgress[roomNum] = { completed: true, score, stars, correct, total };
  localStorage.setItem(progressKey, JSON.stringify(existingProgress));
}
```

**Thao tác 2 — Render dots tiến độ và tên phòng:**

Đã xác minh DOM thực tế trong `result.html`:

```html
<!-- Dòng 274–287, đã kiểm tra -->
<div class="course-progress anim-fadeInUp anim-delay-3">
  <div class="course-progress-title">
    🗺 Tiến độ toàn khóa — <span id="courseTopicName">Toán học</span>
  </div>
  <div class="rooms-dots" id="roomsDots"><!-- JS --></div>
  <div class="mt-2">
    <div class="hud-progress-label">...</div>
    <div class="progress-bar-wrap">...</div>
  </div>
</div>
```

Container là `div.course-progress`. Selector đúng để ẩn toàn bộ section này:

```js
const isCustomRoom     = sessionStorage.getItem('isCustomRoom') === '1';
const customRoomTitle  = sessionStorage.getItem('customRoomTitle') || 'Phòng tùy chỉnh';

if (isCustomRoom) {
  // Hiển thị tên custom thay cho tên môn
  document.getElementById('courseTopicName').textContent = customRoomTitle;
  // Ẩn toàn bộ container tiến độ (đã xác minh class "course-progress")
  const courseProgressEl = document.querySelector('.course-progress');
  if (courseProgressEl) courseProgressEl.style.display = 'none';
} else {
  document.getElementById('courseTopicName').textContent = topic;
  // ... render roomsDotsEl như hiện tại ...
}
```

> `document.querySelector('.rooms-dots')` ở dòng 397 hiện tại trả về `div#roomsDots` bên trong `div.course-progress`. Ẩn `div.course-progress` ẩn toàn bộ section — không cần `closest()` hay selector phức tạp hơn.

**Thao tác 3 — Nút điều hướng:**

```js
if (isCustomRoom) {
  // Ẩn "Phòng tiếp theo"
  const nb = document.getElementById('nextRoomBtn');
  if (nb) {
    nb.textContent = '🏠 Về trang chủ';
    nb.onclick = () => { window.location.href = 'index.html'; };
  }
}
```

### 8c. `replayRoom()` cho phòng custom

`replayRoom()` hiện tại:
```js
function replayRoom() {
  sessionStorage.setItem('roomNum', roomNum);  // roomNum từ sessionStorage — giá trị cũ
  window.location.href = 'room.html';          // không có URL param → phòng thường
}
```

Với phòng custom, cần replay đúng phòng Firestore:

```js
function replayRoom() {
  if (isCustomRoom) {
    const code = sessionStorage.getItem('customRoomCode');
    if (!code) { window.location.href = 'index.html'; return; }
    window.location.href = `room.html?mode=custom&code=${code}`;
    // room.html sẽ fetch lại Firestore — nếu phòng bị xóa sẽ hiện showLoadError
  } else {
    sessionStorage.setItem('roomNum', roomNum);
    window.location.href = 'room.html';
  }
}
```

**Trường hợp phòng bị xóa trước khi Replay:** `room.html` async IIFE gọi `fetchCustomRoom` → `notFound` → `showLoadError('Không tìm thấy phòng. Mã phòng có thể không tồn tại hoặc đã bị xóa.')` với nút "← Quay lại". Người chơi nhấn quay lại về `result.html` hoặc dùng browser back.

### 8d. `lastAnswered` và câu hỏi ôn tập custom

`confirmAns()` ghi vào `G.log` với format `{ text: q.t, explanation: q.e, isCorrect: ok }`. `openDoor()` ghi `G.log` vào `sessionStorage.lastAnswered`. `result.html` đọc `lastAnswered` và render `item.text`, `item.explanation` — không phụ thuộc `topic`/`roomNum`.

**Vì `q.e` trong câu hỏi custom dùng cùng field name**, giải thích custom được truyền đúng qua `G.log` → `lastAnswered` → `result.html` mà không cần thay đổi thêm. Guest cũng thấy phần ôn tập kiến thức vì dữ liệu này đến từ sessionStorage, không từ Firestore.

---

## 9. Trang `create.html`

### Layout

```
<nav>  (giống các trang khác, có user-widget)
<main class="page-content">
  <div class="page-header">   "✏️ Tạo phòng Escape Room"
  <div class="container">
    <div class="create-layout">   grid 2 cột trên desktop, 1 cột trên mobile
      <form id="createForm">
        <!-- Section 1: Thông tin phòng (title, description, timeLimit) -->
        <!-- Section 2: 5 khối câu hỏi (accordion, có badge "✓ Hoàn chỉnh") -->
        <div id="createError" style="display:none"></div>
        <button id="publishBtn" disabled>📤 Xuất bản</button>
      </form>
      <aside class="room-preview">   preview realtime (desktop only)
    </div>
  </div>
</main>
```

### Luồng xuất bản

```
publishBtn.click
  → validateForm() → nếu invalid: highlight field lỗi, scroll đến lỗi đầu, dừng
  → publishBtn.disabled = true; showSpinner()
  → import('./js/custom-room.js')
  → saveCustomRoomWithUniqueCode(uid, formData)
      → { roomCode }:          showSuccessModal(roomCode)
      → { type: 'permission' }: showError('Không có quyền tạo phòng. Đăng nhập lại.')
      → { type: 'invalid-data'}: showError('Dữ liệu không hợp lệ. Kiểm tra lại câu hỏi.')
      → { type: 'code-exhausted'}: showError('Không thể tạo mã. Thử lại sau.')
      → { type: 'network' }:    showError('Lỗi kết nối. Kiểm tra mạng và thử lại.')
      → mọi trường hợp lỗi: re-enable publishBtn, giữ nguyên form
```

---

## 10. Ô nhập mã phòng trên `index.html` và `topics.html`

Validation Firestore được thực hiện tại bước nhập mã (trước khi chuyển trang):

```js
async function joinRoom() {
  const code = document.getElementById('joinCodeInput').value.trim().toUpperCase();
  if (code.length !== 6) return;
  const btn = document.getElementById('joinRoomBtn');
  btn.disabled = true; btn.textContent = '⏳ Đang kiểm tra...';
  try {
    const { fetchCustomRoom } = await import('./js/custom-room.js');
    const result = await fetchCustomRoom(code);
    if (result.notFound) {
      showJoinError('Không tìm thấy phòng. Kiểm tra lại mã.');
    } else if (result.error) {
      showJoinError('Lỗi kết nối. Thử lại sau.');
    } else {
      location.href = `room.html?mode=custom&code=${code}`;
      return;
    }
  } catch (err) {
    showJoinError('Lỗi không xác định. Thử lại sau.');
  }
  btn.disabled = false; btn.textContent = '🚀 Tham gia';
}
```

`room.html` vẫn tự xử lý lỗi (defense in depth — người dùng có thể vào URL trực tiếp).

---

## 11. Section "Phòng tôi đã tạo" trong `auth.html`

Thêm sau block tiến độ học tập trong `div#loggedInView`:

```html
<div class="section-title mt-3">✏️ Phòng tôi đã tạo</div>
<div id="myRoomsList">
  <div class="text-center text-muted" style="padding:1rem">⏳ Đang tải...</div>
</div>
<a href="create.html" class="btn btn-primary btn-sm mt-1">+ Tạo phòng mới</a>
```

**Luồng xóa:**

```js
async function deleteRoom(uid, roomCode, cardElement) {
  if (!confirm('Xóa phòng này? Mã phòng sẽ hết hiệu lực.')) return;
  try {
    const { deleteCustomRoom } = await import('./js/auth.js');
    await deleteCustomRoom(uid, roomCode);
    cardElement.remove();
  } catch (err) {
    if (err.code === 'permission-denied') {
      alert('Bạn không có quyền xóa phòng này.');
    } else {
      alert('Xóa thất bại. Thử lại sau.');
    }
  }
}
```

---

## 12. Firestore Security Rules

```js
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    // ── Rules hiện tại — giữ nguyên ──────────────────
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }

    // ── Phòng custom ─────────────────────────────────
    match /customRooms/{roomCode} {
      // Ai cũng đọc được (guest tham gia không cần đăng nhập)
      allow read: if true;

      // Chỉ user đã đăng nhập mới tạo phòng:
      // - createdBy phải khớp UID của chính mình
      // - document không được đã tồn tại (chặn ghi đè — xử lý race condition ở server)
      // - kiểm tra kiểu và ràng buộc dữ liệu cơ bản
      allow create: if request.auth != null
        && !exists(/databases/$(database)/documents/customRooms/$(roomCode))
        && request.resource.data.createdBy == request.auth.uid
        && request.resource.data.title is string
        && request.resource.data.title.size() > 0
        && request.resource.data.title.size() <= 60
        && request.resource.data.description is string
        && request.resource.data.timeLimit is int
        && request.resource.data.timeLimit in [420, 600, 900]
        && request.resource.data.questions is list
        && request.resource.data.questions.size() == 5;

      // Không cho phép sửa nội dung phòng sau khi xuất bản (MVP)
      allow update: if false;

      // Chỉ chủ phòng mới được xóa
      allow delete: if request.auth != null
        && resource.data.createdBy == request.auth.uid;
    }
  }
}
```

**Giới hạn của Security Rules với `questions` array:** Firestore Rules v2 không hỗ trợ duyệt từng phần tử trong array. Rule chỉ kiểm tra được `questions.size() == 5`. Validation từng câu hỏi (trường `a` hợp lệ, `c` có đúng 4 phần tử, độ dài ký tự) chỉ ở client-side trong `create.html`. Đây là known limitation.

---

## 13. Xử lý lỗi — toàn cảnh

| Tình huống | Nơi xử lý | Hành vi |
|---|---|---|
| Mã phòng < 6 ký tự | `index.html` / `topics.html` | Nút "Tham gia" disabled, không gọi Firestore |
| Mã phòng không tồn tại | `index.html` / `topics.html` | Lỗi inline "Không tìm thấy phòng..." |
| Lỗi mạng khi tham gia | `index.html` / `topics.html` | Lỗi inline "Lỗi kết nối. Thử lại sau." |
| Mã phòng không tồn tại (URL trực tiếp) | `room.html` async IIFE | `showLoadError()` thay body, nút "← Quay lại" |
| Lỗi mạng khi load game | `room.html` async IIFE | `showLoadError('Kiểm tra kết nối...')` |
| Phòng bị xóa trong khi đang chơi | `openDoor()` / `autoEnd()` | Game tiếp tục; lưu Firestore fail silently |
| Phòng bị xóa trước khi Replay | `room.html` async IIFE | `showLoadError()` với nút "← Quay lại" |
| Lỗi mạng khi xuất bản | `create.html` | Lỗi inline theo loại (`type`); re-enable nút xuất bản |
| Lỗi quyền khi xuất bản | `create.html` | "Không có quyền tạo phòng. Đăng nhập lại." |
| Dữ liệu không hợp lệ khi xuất bản | `create.html` | "Dữ liệu không hợp lệ. Kiểm tra lại câu hỏi." |
| Sinh mã thất bại 10 lần | `create.html` | "Không thể tạo mã. Thử lại sau."; form giữ nguyên |
| User không có quyền xóa | `auth.html` | Alert "Bạn không có quyền xóa phòng này." |
| Phòng thường sau khi chơi custom | `_initGame()` | Xóa `isCustomRoom`, `customRoomTitle`, `customRoomCode` |
| Guest hoàn thành phòng custom | `openDoor()` | Không gọi `saveProgress`; `result.html` hiển thị bình thường |
| Guest replay phòng custom | `result.html` `replayRoom()` | Redirect `room.html?mode=custom&code=...` |

---

## 14. Checklist kiểm tra tích hợp trước phát hành

### Nhóm A — Phòng thường không bị ảnh hưởng

- [ ] Vào `room.html` không có URL param → game khởi tạo bình thường, `QB` hardcode được dùng.
- [ ] Timer chạy đúng theo `diff` từ sessionStorage (Easy 15 / Medium 10 / Hard 7 phút).
- [ ] Tiêu đề phòng hiển thị đúng tên và môn.
- [ ] Clue spots xuất hiện và hoạt động (mất 1 sao khi dùng).
- [ ] Trả lời 5 câu → nhập mật mã → door open → redirect `result.html` với params đúng.
- [ ] `result.html`: hiển thị đúng tên môn, render dots tiến độ, ghi `localStorage['progress_${topic}']`.
- [ ] Mở `localStorage` trong DevTools sau khi hoàn thành → key `progress_Toán học` (hoặc môn tương ứng) tồn tại với đúng dữ liệu.

### Nhóm B — Phòng custom — luồng chính

- [ ] Tạo phòng trên `create.html` → nhận mã 6 ký tự → kiểm tra document trên Firestore Console.
- [ ] Nhập mã trên `index.html` → spinner → chuyển `room.html?mode=custom&code=...`.
- [ ] Nhập mã sai → lỗi inline, không chuyển trang.
- [ ] Vào `room.html?mode=custom&code=...` → 5 câu hỏi là câu đã tạo, không phải QB hardcode.
- [ ] Tiêu đề phòng trên nav badge là tên custom.
- [ ] Timer đếm đúng thời gian do người tạo chọn.
- [ ] Clue spots ẩn hoàn toàn.
- [ ] Giải thích (`e`) xuất hiện sau khi trả lời đúng/sai.
- [ ] Hoàn thành (mở cửa) → `result.html` hiển thị tên custom thay cho tên môn, không có dots tiến độ môn học, có nút "Về trang chủ".
- [ ] Mở `localStorage` trong DevTools → không có key `progress_Toán học` mới hoặc bị thay đổi.

### Nhóm C — Hết giờ trong Custom Room

- [ ] Để hết giờ trong phòng custom → `autoEnd()` chạy → redirect `result.html?...&timeout=1`.
- [ ] `result.html` hiển thị banner hết giờ, tên custom, không ghi localStorage progress.
- [ ] Nút "Về trang chủ" hoạt động đúng.

### Nhóm D — Luồng Replay

- [ ] Hoàn thành phòng custom → `result.html` → nhấn "🔄 Chơi lại phòng này" → `room.html?mode=custom&code=...` với đúng mã.
- [ ] Phòng load lại từ Firestore, 5 câu hỏi xáo ngẫu nhiên lại.
- [ ] Chủ phòng xóa phòng trên `auth.html` → người khác nhấn Replay → `room.html` hiện `showLoadError('Không tìm thấy phòng...')` với nút "← Quay lại".

### Nhóm E — Chuyển đổi giữa phòng thường và custom

- [ ] Chơi phòng custom → hoàn thành → chọn môn học → vào phòng thường → game chạy đúng với QB hardcode, không bị ảnh hưởng bởi `isCustomRoom` cũ.
- [ ] Mở DevTools → Application → sessionStorage: `isCustomRoom` không còn tồn tại sau khi vào phòng thường.
- [ ] `result.html` của phòng thường hiển thị dots tiến độ đúng, ghi localStorage đúng.
- [ ] Chạy chuỗi: phòng thường → custom → phòng thường → custom trong cùng tab → không lẫn state ở bất kỳ bước nào.

### Nhóm F — Guest và người đăng nhập

- [ ] Guest (không có `userUID` trong sessionStorage) chơi phòng custom → `result.html` hiển thị bình thường.
- [ ] Mở Firestore Console sau khi Guest hoàn thành → không có document `progress/__custom__...` mới.
- [ ] Người đăng nhập hoàn thành phòng custom → Firestore Console có document `users/{uid}/progress/__custom___room{code}`.
- [ ] Người đăng nhập hoàn thành phòng thường → Firestore Console có document `users/{uid}/progress/{topic}_room{roomNum}`, không có document `__custom__`.

### Nhóm G — Kiểm tra tiến độ phòng thường không bị xóa

- [ ] Chơi và hoàn thành phòng Toán học phòng 1 → `localStorage['progress_Toán học']` có `{1: { completed: true, ... }}`.
- [ ] Chơi phòng custom bất kỳ → hoàn thành.
- [ ] Kiểm tra lại `localStorage['progress_Toán học']` → vẫn có `{1: {...}}`, không bị thay đổi hoặc xóa.

---

## 15. Điểm cần nhóm xác nhận

1. **`result.html` cần sửa:** Nhóm đồng ý thêm ~20 dòng JS không? Nếu không sửa, phòng custom vẫn chơi được nhưng trang kết quả hiển thị sai tên và ghi nhầm localStorage tiến độ phòng thường.

2. **Lưu kết quả custom vào Firestore:** Key `'__custom__'` trong `saveProgress` tạo path `users/{uid}/progress/__custom___room{code}`. Nhóm có muốn hiển thị kết quả này ở `auth.html` profile không, hay bỏ qua cho MVP?

3. **`window.xxx = xxx` trong `_initGame()`:** Nhóm cần test thực tế sau khi implement — đặc biệt `pickAns` được inject dynamically vào DOM bởi `loadQ()`. Cần verify bằng cách nhấn vào ổ khóa và chọn đáp án trong cả hai chế độ.

4. **`runTransaction` trong `custom-room.js`:** `runTransaction` có sẵn trong Firebase SDK v10 nhưng chưa có trong import của bất kỳ file nào hiện tại. Người implement cần bổ sung vào import statement của `custom-room.js`, không phải `auth.js`.

5. **Trùng tên `shuffle` trong `_initGame()`:** `shuffle` hiện được khai báo ở global scope (trước `_initGame`). Giữ nguyên ở global scope, không khai báo lại bên trong `_initGame()` để tránh shadowing.
