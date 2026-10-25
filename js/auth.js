/**
 * auth.js — Firebase Authentication + Firestore progress
 * SETUP INSTRUCTIONS (đọc trước khi dùng):
 * 1. Vào https://console.firebase.google.com/ → tạo project mới
 * 2. Authentication → Sign-in method → bật "Google"
 * 3. Firestore Database → tạo database (mode test hoặc rules production)
 * 4. Project settings → Your apps → Add web app → copy firebaseConfig bên dưới
 * 5. Thay thế các giá trị placeholder bên dưới bằng config thật của bạn
 */

// ─── FIREBASE CONFIG ───────────────────────────────────────────────────────
// Keep in sync with the inline config in auth.html.
// storageBucket: Firebase SDK v10 expects the legacy "appspot.com" bucket URL.
export const FIREBASE_CONFIG = {
  apiKey:            "AIzaSyAsjVyopkrf_xn2w-2HllGNLiYPoDC_k7I",
  authDomain:        "test-91b93.firebaseapp.com",
  projectId:         "test-91b93",
  storageBucket:     "test-91b93.firebasestorage.app",
  messagingSenderId: "532268191245",
  appId:             "1:532268191245:web:78faa3efab940574b34f44"
};

import { initializeApp }                         from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged }
                                                  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, collection, getDocs, serverTimestamp }
                                                  from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// Init
const app      = initializeApp(FIREBASE_CONFIG);
const auth     = getAuth(app);
const db       = getFirestore(app);
const provider = new GoogleAuthProvider();

// ─── SIGN IN ────────────────────────────────────────────────────────────────
export async function signInWithGoogle() {
  try {
    const result = await signInWithPopup(auth, provider);
    return result.user;
  } catch (err) {
    console.error("Sign-in error:", err);
    throw err;
  }
}

// ─── SIGN OUT ───────────────────────────────────────────────────────────────
export async function signOutUser() {
  try {
    await signOut(auth);
  } catch (err) {
    console.error("Sign-out error:", err);
  }
}

// ─── LISTEN AUTH STATE ──────────────────────────────────────────────────────
export function onAuthChange(callback) {
  return onAuthStateChanged(auth, callback);
}

// ─── SAVE PROGRESS ──────────────────────────────────────────────────────────
/**
 * Lưu tiến độ người dùng lên Firestore.
 * @param {string} uid        — Firebase user ID
 * @param {string} topic      — Tên môn học
 * @param {number} roomNum    — Số phòng
 * @param {object} result     — { score, correct, total, stars, timeUsed }
 */
export async function saveProgress(uid, topic, roomNum, result) {
  const ref = doc(db, "users", uid, "progress", `${topic}_room${roomNum}`);
  await setDoc(ref, {
    topic,
    roomNum,
    score:    result.score,
    correct:  result.correct,
    total:    result.total,
    stars:    result.stars,
    timeUsed: result.timeUsed,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

// ─── LOAD ALL PROGRESS ──────────────────────────────────────────────────────
/**
 * Tải toàn bộ tiến độ của người dùng.
 * @returns {object} map: { "Toán học_room1": { score, stars, ... }, ... }
 */
export async function loadAllProgress(uid) {
  try {
    const snap = await getDocs(collection(db, "users", uid, "progress"));
    const data = {};
    snap.forEach(d => { data[d.id] = d.data(); });
    return data;
  } catch (err) {
    console.error("Load progress error:", err);
    return {};
  }
}

// ─── SAVE/LOAD USER PROFILE ─────────────────────────────────────────────────
export async function saveUserProfile(uid, profile) {
  const ref = doc(db, "users", uid);
  await setDoc(ref, {
    displayName: profile.displayName,
    email:       profile.email,
    photoURL:    profile.photoURL,
    updatedAt:   serverTimestamp(),
  }, { merge: true });
}

export async function getUserProfile(uid) {
  const ref  = doc(db, "users", uid);
  const snap = await getDoc(ref);
  return snap.exists() ? snap.data() : null;
}

// ─── HELPER: get current user ───────────────────────────────────────────────
export function getCurrentUser() {
  return auth.currentUser;
}
