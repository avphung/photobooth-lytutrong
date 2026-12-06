# Photobooth Xuân yêu thương – Trường THCS THSP Lý Tự Trọng

Web photobooth (Chrome/Edge, điện thoại hoặc máy tính): chụp **4 ảnh → chọn 3**, ghép vào 20 khung Xuân, in khổ A5 (2 dải giống nhau) hoặc tải ảnh về, kèm **mã QR** để mở lại ảnh trên Google Drive.

- Trang chụp: `index.html` — cần mật khẩu do quản trị cấp (nhập 1 lần, máy tự nhớ).
- Trang quản trị: `admin.html` — tạo đơn vị (lớp/nhóm), cấp mật khẩu, khoá khi hết chương trình.
- Hướng dẫn: `huong-dan.html`.
- Khung: `assets/frames/xuan20/`, vẽ bằng `tools/gen-xuan.html` (qua máy chủ nội bộ có `POST /save`).
- Lưu ảnh: Google Apps Script `tools/google-drive-apps-script.gs` (triển khai riêng cho chương trình này).

Bản này tách riêng khỏi bản Giáng Sinh (kho `photobooth`): cài đặt trên máy lưu dưới tên `lttx.*`, không lẫn với bản kia.
