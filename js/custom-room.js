/**
 * custom-room.js — Firestore helpers cho tính năng Custom Escape Room
 *
 * Dùng DEFAULT Firebase app — đã được auth.js khởi tạo cùng Auth instance.
 * Không tạo named app riêng để tránh tách biệt Auth context.
 *
 * Export:
 *   fetchCustomRoom(roomCode)                     — đọc phòng custom từ Firestore
 *   saveCustomRoomWithUniqueCode(uid, roomData)   — sinh mã phòng và lưu Firestore
 */

import { FIREBASE_CONFIG }                from './auth.js';
import { getApp }                         from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js';
import { getFirestore, doc, getDoc,
         writeBatch, serverTimestamp }    from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js';

// ─── FIREBASE INIT ───────────────────────────────────────────────────────────
// db được lấy lazy bên trong mỗi hàm (không phải module-level) để đảm bảo
// getApp() được gọi sau khi Auth state đã được restore đầy đủ.
// auth.js import ở trên đảm bảo DEFAULT app tồn tại trước khi hàm nào chạy.
function _getDb() {
  return getFirestore(getApp());
}

// ─── ALPHABET ────────────────────────────────────────────────────────────────
// Loại bỏ 0/O và 1/I để tránh nhầm lẫn khi đọc mã phòng.
const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function _genCode() {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CHARS[Math.floor(Math.random() * CHARS.length)];
  }
  return code;
}

// ─── ERROR CLASSIFIER ────────────────────────────────────────────────────────
/**
 * Phân loại lỗi Firestore để caller hiển thị thông báo phù hợp.
 * @returns {'permission'|'invalid-data'|'network'}
 */
function _classifyError(err) {
  if (err.code === 'permission-denied') return 'permission';
  if (err.code === 'invalid-argument')  return 'invalid-data';
  return 'network';
}

// ─── fetchCustomRoom ─────────────────────────────────────────────────────────
/**
 * Đọc dữ liệu phòng custom từ collection `customRooms`.
 * Phân biệt rõ ba trường hợp để caller hiển thị thông báo đúng:
 *
 * @param {string} roomCode — Mã phòng 6 ký tự
 * @returns {Promise<
 *   { data: object } |
 *   { notFound: true } |
 *   { error: Error }
 * >}
 *
 * - { data }     — Document tồn tại, trả về toàn bộ dữ liệu.
 * - { notFound } — Document không tồn tại (mã sai hoặc phòng đã bị xóa).
 * - { error }    — Lỗi mạng hoặc Firestore (phân biệt với notFound để caller
 *                  hiển thị "kiểm tra kết nối" thay vì "mã không đúng").
 */
export async function fetchCustomRoom(roomCode) {
  try {
    const db   = _getDb();
    const snap = await getDoc(doc(db, 'customRooms', roomCode));
    if (!snap.exists()) return { notFound: true };
    return { data: snap.data() };
  } catch (err) {
    return { error: err };
  }
}

// ─── saveCustomRoomWithUniqueCode ────────────────────────────────────────────
/**
 * Sinh mã phòng ngẫu nhiên và lưu đồng thời vào hai collection bằng writeBatch.
 *   - customRooms/{code}              — dữ liệu phòng công khai
 *   - users/{uid}/createdRooms/{code} — index phòng theo chủ sở hữu
 *
 * Trước mỗi lần ghi, kiểm tra mã chưa tồn tại bằng getDoc. Nếu trùng mã,
 * thử lại tối đa 10 lần. Các lỗi thật (quyền, dữ liệu, mạng) không retry.
 *
 * writeBatch không có cơ chế đọc-ghi atomic như runTransaction. Race condition
 * giữa getDoc và batch.commit() cực hiếm (32^6 ≈ 1 tỷ mã) và được Firestore
 * Security Rules ("allow create: !exists(...)") chặn ở server-side.
 *
 * @param {string} uid      — Firebase UID của người tạo phòng
 * @param {object} roomData — {
 *   title:       string,        // tối đa 60 ký tự
 *   description: string,        // tùy chọn, tối đa 120 ký tự
 *   timeLimit:   number,        // giây: 420 | 600 | 900
 *   questions:   array(5),      // schema [{t, c, a, e}, ...]
 * }
 * @returns {Promise<
 *   { roomCode: string } |
 *   { error: Error, type: 'permission'|'invalid-data'|'network'|'code-exhausted' }
 * >}
 */
export async function saveCustomRoomWithUniqueCode(uid, roomData) {
  const db = _getDb();
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = _genCode();

    // Kiểm tra mã chưa tồn tại trước khi ghi (best-effort — race condition cực hiếm).
    // Rules server-side là lớp bảo vệ cuối.
    try {
      const existing = await getDoc(doc(db, 'customRooms', code));
      if (existing.exists()) {
        console.warn(`[saveCustomRoom] code collision on attempt ${attempt + 1}: ${code}`);
        continue; // thử mã mới ngay, không tốn batch.commit()
      }
    } catch (err) {
      // getDoc thất bại (mạng, permission) — không thể tiếp tục
      return { error: err, type: _classifyError(err) };
    }

    // Ghi đồng thời cả hai document bằng writeBatch
    const batch = writeBatch(db);
    batch.set(doc(db, 'customRooms', code), {
      roomCode:    code,
      title:       roomData.title,
      description: roomData.description || '',
      timeLimit:   roomData.timeLimit,
      createdBy:   uid,
      createdAt:   serverTimestamp(),
      questions:   roomData.questions,
    });
    batch.set(doc(db, 'users', uid, 'createdRooms', code), {
      roomCode:  code,
      title:     roomData.title,
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      return { roomCode: code };
    } catch (commitErr) {
      console.warn(`[saveCustomRoom] batch.commit failed attempt ${attempt + 1} code=${code}`,
                   'err.code:', commitErr.code, 'message:', commitErr.message);

      if (commitErr.code === 'already-exists') {
        // Mã trùng rõ ràng — thử mã mới
        continue;
      }

      if (commitErr.code === 'permission-denied') {
        // permission-denied có hai nguyên nhân:
        //   (a) Race condition: document bị người khác tạo giữa getDoc và commit
        //       → !exists() fail ở server → thử mã mới
        //   (b) Lỗi quyền thật: uid sai, payload không hợp lệ, v.v.
        //       → không retry, trả lỗi ngay
        // Phân biệt bằng cách đọc lại document:
        try {
          const recheck = await getDoc(doc(db, 'customRooms', code));
          if (recheck.exists()) {
            // (a) Document đã được người khác tạo — race condition
            console.warn(`[saveCustomRoom] race condition on code=${code}, retrying`);
            continue;
          }
          // (b) Document vẫn chưa tồn tại — lỗi quyền thật
          return { error: commitErr, type: 'permission' };
        } catch (recheckErr) {
          // Không đọc được document để xác nhận — không giả định là race condition
          console.warn('[saveCustomRoom] recheck getDoc failed:', recheckErr.code);
          return { error: recheckErr, type: _classifyError(recheckErr) };
        }
      }

      // Các lỗi khác (mạng, dữ liệu không hợp lệ...) — không retry
      return { error: commitErr, type: _classifyError(commitErr) };
    }
  }
  return {
    error: new Error('Không thể sinh mã duy nhất sau 10 lần thử.'),
    type:  'code-exhausted',
  };
}
