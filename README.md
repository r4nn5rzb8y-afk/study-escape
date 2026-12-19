# Study Escape

Website học tập kết hợp mô hình trò chơi Escape Room. Người chơi trả lời câu hỏi để mở khóa và hoàn thành thử thách, qua đó ôn tập kiến thức theo hình thức tương tác.

---

## Đối tượng sử dụng

- **Học sinh** muốn ôn tập kiến thức qua trò chơi.
- **Giáo viên** muốn tổ chức hoạt động học tập tương tác.

---

## Chức năng chính

### Phòng học có sẵn
- 5 môn học: Toán học, Vật lý, Hóa học, Lịch sử, Tiếng Anh.
- Mỗi môn có 3–5 phòng với độ khó tăng dần.
- Hệ thống ổ khóa, mật mã, đồng hồ đếm ngược và chấm sao.
- Gợi ý bổ sung (clue) và giải thích đáp án sau mỗi câu.
- Theo dõi tiến độ và điểm số lưu trên Firestore.

### Custom Escape Room
- Người dùng đã đăng nhập tạo phòng riêng với 5 câu hỏi trắc nghiệm tự soạn.
- Hệ thống sinh mã phòng 6 ký tự ngẫu nhiên (ví dụ: `AB3X7K`).
- Chia sẻ mã phòng cho bất kỳ ai tham gia, kể cả khách chưa đăng nhập.
- Phòng custom chạy trên cùng game engine với phòng có sẵn.
- Quản lý danh sách phòng đã tạo: xem và xóa trong trang tài khoản.

### Tài khoản
- Đăng nhập bằng Google.
- Lưu và đồng bộ tiến độ học tập.
- Xem danh sách phòng custom đã tạo.

---

## Công nghệ sử dụng

| Thành phần | Công nghệ |
|---|---|
| Giao diện | HTML, CSS, JavaScript ES Modules |
| Xác thực | Firebase Authentication (Google Sign-In) |
| Cơ sở dữ liệu | Cloud Firestore |
| Triển khai | Vercel |

---

## Cấu trúc file

```
study-escape/
├── index.html          # Trang chủ
├── auth.html           # Đăng nhập / tài khoản
├── topics.html         # Chọn chủ đề
├── map.html            # Bản đồ phòng chơi
├── room.html           # Phòng chơi
├── result.html         # Kết quả
├── create.html         # Tạo Custom Escape Room
├── css/
│   └── style.css
├── js/
│   ├── auth.js         # Firebase Auth + Firestore helpers
│   ├── custom-room.js  # Logic Custom Escape Room
│   └── user-widget.js  # Widget tài khoản trên nav
└── logo.svg / logo-nav.svg
```

---

## Hướng dẫn sử dụng

1. Truy cập website tại [https://study-escape.vercel.app](https://study-escape.vercel.app/).
2. Chọn chủ đề và phòng học muốn ôn tập.
3. Đăng nhập Google để lưu tiến độ hoặc tạo phòng riêng.
4. Trả lời câu hỏi, mở từng ổ khóa và nhập mật mã để hoàn thành phòng.
5. Để tham gia Custom Escape Room, nhập mã phòng 6 ký tự vào ô "Có mã phòng?" trên trang chủ hoặc trang chủ đề.

---

## Chạy dự án trên localhost

Dự án sử dụng HTML tĩnh và ES Modules, không cần cài npm hay build tool. Chạy bằng Python:

```bash
python3 -m http.server 8080
```

Mở trình duyệt tại:

```
http://localhost:8080/study-escape/index.html
```

> **Lưu ý:** Đường dẫn có thể thay đổi tùy vị trí thư mục dự án trên máy.

---

## Website triển khai

[https://study-escape.vercel.app](https://study-escape.vercel.app/)

---

## Thành viên

Nhóm 2 — Lớp 11

| Mã | Trách nhiệm chính |
|---|---|
| CBL | Firestore backend, auth integration, tích hợp game engine |
| LVN | Trang tạo phòng (create.html), form và luồng xuất bản |
| BHH | index.html, topics.html, UI polish create.html |
| HNK | result.html, auth.html profile section |
| CKV | Kiểm thử toàn bộ tính năng |
