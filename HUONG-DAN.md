# Đưa game Xì dách nhà Lành lên web riêng

Làm xong các bước dưới đây, bạn có một đường link riêng. Ai có link là vào chung một phòng, thấy nhau và chơi cùng nhau. Không cần tài khoản Claude.

Cả hai dịch vụ đều miễn phí cho cỡ một nhóm bạn chơi với nhau. Mất khoảng 15 phút.

**Lưu ý trước khi làm:** trang này công khai. Ai có link cũng thấy ảnh mặt của các bạn trong game. Chỉ gửi link cho người quen, và hỏi các bạn có ảnh trong game trước khi gửi rộng hơn.

---

## Phần 1: Tạo máy chủ đồng bộ ở Firebase

1. Vào https://console.firebase.google.com và đăng nhập bằng tài khoản Google.
2. Bấm **Create a project** (Tạo dự án). Đặt tên, ví dụ `xi-dach-nha-lanh`. Đến bước Google Analytics thì tắt đi (không cần), rồi bấm **Create project**.
3. Ở menu bên trái, bấm **Build** rồi **Realtime Database**, rồi **Create Database**.
   - Vị trí: chọn **Singapore (asia-southeast1)** cho nhanh ở Việt Nam.
   - Chế độ: chọn **Start in locked mode**, rồi bấm **Enable**.
4. Trong trang Realtime Database, mở thẻ **Rules**. Xoá hết chữ trong ô, mở tệp `database.rules.json` trong thư mục game bằng Notepad, chép toàn bộ rồi dán vào ô. Bấm **Publish**.
5. Bấm hình bánh răng cạnh **Project Overview**, chọn **Project settings**. Kéo xuống mục **Your apps**, bấm biểu tượng **</>** (Web).
   - Đặt tên app, ví dụ `xi-dach`. Không cần chọn Firebase Hosting. Bấm **Register app**.
   - Firebase hiện một khối chữ bắt đầu bằng `const firebaseConfig = {`. Chép phần trong dấu ngoặc nhọn `{ ... }`.
6. Trong thư mục game, mở tệp `firebase-config.js` bằng Notepad. Thay phần trong dấu `{ ... }` sau `window.FIREBASE_CONFIG =` bằng phần bạn vừa chép. Lưu lại.
   - Kiểm tra có dòng `databaseURL: "https://...firebasedatabase.app"`. Nếu không có, quay lại thẻ Realtime Database, chép địa chỉ ở đầu trang (dạng `https://ten-du-an-default-rtdb.asia-southeast1.firebasedatabase.app`) và thêm dòng đó vào.

Các mã trong tệp này không phải mật khẩu. Firebase thiết kế để chúng nằm công khai trên trang web; việc bảo vệ dữ liệu nằm ở phần Rules bạn đã dán.

## Phần 2: Đưa game lên mạng bằng Netlify

1. Vào https://app.netlify.com/signup và đăng ký miễn phí (có thể dùng tài khoản Google).
2. Sau khi đăng nhập, vào https://app.netlify.com/drop.
3. Kéo cả thư mục `xi-dach-web` (thư mục có tệp `index.html`) thả vào ô trên trang. Đợi tải lên xong, khoảng 1 phút.
4. Netlify cho bạn một đường link dạng `https://ten-ngau-nhien.netlify.app`. Mở link đó là vào game.
   - Muốn đổi tên link cho dễ nhớ: vào **Site configuration**, **Change site name**.

## Phần 3: Chơi chung

- Gửi link cho các bạn. Mỗi người mở link, chọn nhân vật của mình, hoặc gõ tên ở ô "Không có tên ở trên?".
- Người nào đã có bạn khác chọn thì không chọn được nữa. Dấu chấm xanh trên đầu là người thật, chấm đỏ là máy.
- Muốn mở một phòng riêng cho nhóm khác: thêm `?phong=ten-phong` vào cuối link, ví dụ `https://ten-cua-ban.netlify.app/?phong=nhom-2`. Tên phòng chỉ dùng chữ thường không dấu, số và dấu gạch ngang.
- Tiền trong ví của mỗi người được lưu trên Firebase theo từng phòng.

## Cập nhật game sau này

Khi có bản mới, vào Netlify, mở site của bạn, thẻ **Deploys**, rồi kéo thả thư mục mới vào ô ở cuối trang. Nhớ chép lại tệp `firebase-config.js` đã dán cấu hình vào thư mục mới trước khi kéo thả.

## Nếu có trục trặc

- **Trang báo "Chưa kết nối được máy chủ đồng bộ":** cấu hình trong `firebase-config.js` chưa đúng hoặc thiếu `databaseURL`. Sửa rồi kéo thả lại lên Netlify.
- **Hai người vẫn không thấy nhau:** kiểm tra cả hai mở đúng cùng một link, cùng tên phòng (cùng có hoặc cùng không có `?phong=`).
- **Giới hạn miễn phí của Firebase:** tối đa 100 người mở cùng lúc, đủ cho nhóm bạn. Nếu chơi rất nhiều giờ mỗi ngày, Firebase có thể báo gần hết dung lượng tải xuống trong tháng; khi đó game ngừng đồng bộ đến tháng sau, không tự tính tiền khi bạn không gắn thẻ.

## Ghi công mô hình 3D

Mô hình người "Eric Rigged 001", "Claudia Rigged 002" của Renderpeople; "Clothing Rack" của Darky Vip 3D; "CC0 - Shirt On Hanger" của plaggy (CC BY 4.0, có chỉnh màu và mặt). Đồ vật từ Poly Haven, người dự phòng từ Quaternius (CC0). Dòng ghi công này cũng hiện ở góc dưới màn hình game.
