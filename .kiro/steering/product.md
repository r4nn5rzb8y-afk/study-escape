# Study Escape — Product Overview

## 1. Tên và mục tiêu dự án

**Study Escape** là một game học tập dạng trình duyệt dành cho học sinh lớp 6 Việt Nam. Người chơi vào một căn phòng escape room dạng isometric, trả lời câu hỏi kiến thức để thu thập mật mã, rồi nhập mật mã vào bàn phím cửa để thoát phòng.

Mục tiêu: giúp học sinh ôn tập kiến thức 5 môn học (Toán, Vật lý, Hóa học, Lịch sử, Tiếng Anh) thông qua hình thức chơi game có tính tương tác và cạnh tranh.

---

## 2. Đối tượng sử dụng

- **Học sinh lớp 6:** người chơi chính — chọn môn học, chơi các phòng, tích lũy điểm và sao.
- **Giáo viên:** người tạo nội dung — sẽ có khả năng tạo bộ câu hỏi tùy chỉnh và chia sẻ phòng escape riêng cho học sinh của mình.

---

## 3. Công nghệ hiện tại

| Thành phần | Chi tiết |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript (ES Modules) |
| Xác thực | Firebase Authentication v10 — Google Sign-In và Email/Password |
| Cơ sở dữ liệu | Firebase Cloud Firestore — lưu tiến độ và hồ sơ người dùng |
| Hosting | Static site — không dùng build tool, không dùng npm hay framework |
| SDK | Firebase v10 tải qua CDN (`gstatic.com/firebasejs/10.12.0/`) |

Dự án **không dùng** Node.js, Webpack, Vite, hay bất kỳ framework JS nào (React, Vue…).

---

## 4. Các trang chính và chức năng hiện tại

| Trang | Chức năng |
|---|---|
| `index.html` | Landing page — giới thiệu game, hướng dẫn chơi |
| `auth.html` | Đăng nhập Google / email, đăng ký, quên mật khẩu, hồ sơ người dùng |
| `topics.html` | Chọn môn học (5 môn) và độ khó (Easy / Medium / Hard) |
| `map.html` | Bản đồ phòng theo môn — hiển thị trạng thái khóa/mở/boss |
| `room.html` | Màn hình game chính — phòng SVG isometric, ổ khóa, bảng mật mã, hẹn giờ |
| `result.html` | Kết quả sau phòng — điểm, sao, ôn lại kiến thức từng câu |

**State liên trang** được truyền qua `sessionStorage` với các key: `topic`, `roomNum`, `difficulty`, `userUID`, `userName`, `userEmail`, `userPhoto`, `lastAnswered`, `lastStars`.

---

## 5. Cơ chế chơi Escape Room

1. **5 ổ khóa SVG** đặt trong phòng isometric — người chơi click vào từng ổ để mở câu hỏi.
2. **Trả lời đúng** → lộ 1 chữ số mật mã; **sai** → không lộ, có thể thử lại.
3. **Bảng mật mã 5 ô (keypad)** trên cửa — nhập đủ 5 chữ số đúng thứ tự → animation mở cửa, hoàn thành phòng.
4. **Hệ sao:** bắt đầu 5 ⭐, mỗi lần dùng gợi ý trừ 1 ⭐ (tối thiểu 0). Mỗi phòng có 2 điểm gợi ý ẩn.
5. **Hẹn giờ theo độ khó:** Easy 15 phút / Medium 10 phút / Hard 7 phút — hết giờ tự kết thúc.
6. **Lưu tiến độ:** khi hoàn thành phòng, kết quả (`score`, `correct`, `stars`, `timeUsed`) được ghi lên Firestore tại `users/{uid}/progress/{topic}_room{roomNum}`.
7. **Bank câu hỏi:** 7 câu/môn, chọn ngẫu nhiên 5 câu mỗi lần chơi (hiện hardcode trong `room.html`).

---

## 6. Nguyên tắc phát triển

### Bổ sung, không viết lại
Mọi tính năng mới phải được thêm vào codebase hiện tại. Không được viết lại `room.html`, `auth.js`, phòng SVG, hay bất kỳ phần đã hoàn thiện nào từ đầu.

### Giữ nguyên giao diện và chức năng cũ
Màu sắc (`--navy`, `--indigo`, `--success`), font (Inter), layout, và UX của các trang hiện tại phải được bảo toàn. Tính năng mới phải nhất quán với design system trong `css/style.css`.

### Bảo vệ Firebase Auth và Firestore
Không thay đổi cấu trúc Firestore hiện tại (`users/{uid}/progress/…`) trừ khi mở rộng có kiểm soát. Không sửa `js/auth.js` nếu không có lý do rõ ràng. Không expose Firebase credentials ra public.

### Không tự ý xóa hoặc sửa file cũ
Trước khi sửa bất kỳ file nào đã có, phải đọc nội dung file đó. Không xóa file cũ. Mọi thay đổi phải có lý do cụ thể và được ghi rõ.

### Ưu tiên tái sử dụng code
Trước khi viết logic mới, kiểm tra xem `auth.js`, `user-widget.js`, hay `style.css` đã có thành phần phù hợp chưa. Tái sử dụng các export có sẵn thay vì tạo bản sao.
