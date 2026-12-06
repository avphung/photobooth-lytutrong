/* ==========================================================================
   PHOTOBOOTH → GOOGLE DRIVE  (dán toàn bộ file này vào Google Apps Script)

   CÀI 1 LẦN (khoảng 5 phút):
   1. Đăng nhập Google (Gmail của bạn), mở https://script.google.com → "Dự án mới" (New project).
   2. Xoá hết nội dung có sẵn, dán TOÀN BỘ file này vào, bấm 💾 Lưu. Đặt tên dự án: Photobooth Drive.
   3. Chọn hàm "setup" ở thanh trên → bấm ▶ Chạy (Run) → "Xem lại quyền" (Review permissions)
      → chọn tài khoản → (nếu hiện "Google chưa xác minh ứng dụng": bấm "Nâng cao" → "Đi tới Photobooth Drive")
      → Cho phép (Allow). Nhật ký sẽ in ra link thư mục "Anh Photobooth Readathon" trên Drive.
   4. Bấm "Triển khai" (Deploy) → "Tùy chọn triển khai mới" (New deployment) → bánh răng → "Ứng dụng web" (Web app):
        - Thực thi với tư cách (Execute as): Tôi (Me)
        - Người có quyền truy cập (Who has access): Bất kỳ ai (Anyone)
      → Triển khai → chép "URL ứng dụng web" (dạng https://script.google.com/macros/s/.../exec).
   5. Mở photobooth → Cài đặt → dán URL đó + "?k=<KHOÁ>" (khoá in trong nhật ký của setup) vào ô
      "Link Apps Script (Google Drive)" → bấm "Gửi thử 1 ảnh lên Drive".
   6. Trang xem ảnh của khách (v/index.html trên GitHub) cần URL /exec KHÔNG kèm khoá — sửa hằng số EXEC trong file đó
      nếu bạn tạo triển khai mới (URL mới).

   LƯU Ý:
   - Tài khoản Google của trường có thể KHÔNG cho chọn "Bất kỳ ai (Anyone)" ở bước 4, hoặc không cho chia sẻ
     thư mục ra ngoài trường. Khi đó dùng 1 tài khoản Gmail cá nhân (@gmail.com) để cài.
   - Ai có link /exec đều gửi được ảnh vào thư mục này (chỉ ảnh JPG, tối đa 15 MB) — chỉ gửi link cho người tin cậy.
   - Sửa file này sau khi đã triển khai: Triển khai → Quản lý triển khai → ✏ → Phiên bản: "Mới" → Triển khai (URL giữ nguyên).
   ========================================================================== */

const FOLDER_NAME = 'Anh Photobooth Xuan - THCS THSP Ly Tu Trong';

/*
   MỖI KHÁCH CHỈ XEM ĐƯỢC ẢNH CỦA MÌNH (từ bản 1.12.0):
   - Thư mục để RIÊNG TƯ (chỉ bạn xem). Từng ảnh được chia sẻ "ai có link đều xem được".
   - Mỗi lần in, photobooth tạo 1 mã ngẫu nhiên 10 ký tự, gắn vào tên file ảnh, và in mã QR
     https://avphung.github.io/photobooth-lytutrong/v/#<mã> → trang đó hỏi script này ảnh nào có mã đó → hiện đúng 1 ảnh.
   - Gửi ảnh lên cần KHOÁ (UPLOAD_KEY, tạo khi chạy setup): link Apps Script dán vào photobooth có dạng
     https://script.google.com/macros/s/.../exec?k=<khoá>. Link không có khoá chỉ tra được ảnh theo mã, không gửi ảnh được.
*/

/** thư mục lưu ảnh (tự tạo lần đầu) */
function folder_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('FOLDER_ID');
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { /* thư mục bị xoá → tạo lại */ }
  }
  const found = DriveApp.getFoldersByName(FOLDER_NAME);
  const f = found.hasNext() ? found.next() : DriveApp.createFolder(FOLDER_NAME);
  props.setProperty('FOLDER_ID', f.getId());
  return f;
}

function key_() {
  const props = PropertiesService.getScriptProperties();
  let k = props.getProperty('UPLOAD_KEY');
  if (!k) { k = Utilities.getUuid().replace(/-/g, '').slice(0, 20); props.setProperty('UPLOAD_KEY', k); }
  return k;
}

/** chạy tay (sau mỗi lần sửa file này cũng nên chạy lại): cấp quyền, tạo thư mục, khoá thư mục, in ra khoá */
function setup() {
  const f = folder_();
  try { f.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (e) { Logger.log('Khong khoa duoc thu muc: ' + e); }
  const files = f.getFiles();
  while (files.hasNext()) share_(files.next()); // ảnh cũ: vẫn mở được bằng link riêng
  const subs = f.getFolders();
  while (subs.hasNext()) { const s = subs.next(); try { s.setSharing(DriveApp.Access.PRIVATE, DriveApp.Permission.NONE); } catch (e) { /* bỏ qua */ } const fs = s.getFiles(); while (fs.hasNext()) share_(fs.next()); }
  Logger.log('Thu muc anh (rieng tu): ' + f.getUrl());
  Logger.log('Chia se thu muc: ' + f.getSharingAccess());
  Logger.log('KHOA (UPLOAD_KEY): ' + key_());
  Logger.log('Link dan vao photobooth: <URL ung dung web>?k=' + key_());
}

/**
 * Thư mục con theo tên xứ đoàn (từ bản 1.15.0): "Anh Photobooth Readathon/<tên xứ đoàn>".
 * Không có tên → lưu thẳng vào thư mục chính. Khoá (LockService) để 2 ảnh gửi cùng lúc không tạo 2 thư mục trùng tên.
 */
function subfolder_(raw) {
  const root = folder_();
  const name = String(raw || '').replace(/[\\/\u0000-\u001f<>:"|?*]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!name) return root;
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const it = root.getFoldersByName(name);
    return it.hasNext() ? it.next() : root.createFolder(name);
  } finally { lock.releaseLock(); }
}

function share_(file) {
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { /* trường chặn chia sẻ ra ngoài */ }
}

/**
 * GET ?id=<mã 10 ký tự>  → { ok, fileId, name, data } (trang xem ảnh của khách, không cần khoá)
 * GET ?k=<khoá>          → { ok, folderUrl }      (photobooth kiểm tra kết nối)
 */
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.id) {
    const code = String(p.id);
    if (!/^[0-9A-Za-z]{10}$/.test(code)) return json_({ ok: false, error: 'ma khong hop le' });
    // tìm cả trong thư mục con của từng xứ đoàn (mã 10 ký tự ngẫu nhiên → không trùng)
    const it = DriveApp.searchFiles("title contains '" + code + "' and mimeType = 'image/jpeg' and trashed = false");
    if (!it.hasNext()) return json_({ ok: false, notFound: true, error: 'chua co anh' });
    const file = it.next();
    // gửi kèm dữ liệu ảnh (base64): trang xem ảnh hiện + tải về được trên mọi điện thoại, không phụ thuộc đăng nhập Google
    return json_({ ok: true, fileId: file.getId(), name: file.getName(), data: Utilities.base64Encode(file.getBlob().getBytes()) });
  }
  if (p.u) { // mật khẩu đơn vị (từ bản 1.16.0)
    const u = unitByPw_(p.u);
    if (!u) return json_({ ok: false, locked: true, error: closed_() ? 'chuong trinh da ket thuc' : 'sai mat khau' });
    return json_({ ok: true, folderUrl: '', perPhoto: true, unit: u.name });
  }
  if (p.k !== key_()) return json_({ ok: false, error: 'link Apps Script thieu khoa ?k=... (chay lai setup de xem khoa)' });
  return json_({ ok: true, folderUrl: folder_().getUrl(), perPhoto: true, admin: true });
}

/* ================= ĐƠN VỊ SỬ DỤNG (từ bản 1.16.0) =================
   Quản trị (trang admin.html, đăng nhập bằng khoá UPLOAD_KEY) tạo các đơn vị: tên + mật khẩu riêng.
   Người dùng nhập mật khẩu đơn vị trên trang photobooth → ảnh tự vào thư mục con mang tên đơn vị. */
function units_() {
  try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('UNITS') || '[]'); } catch (e) { return []; }
}
function saveUnits_(list) { PropertiesService.getScriptProperties().setProperty('UNITS', JSON.stringify(list)); }
function unitByPw_(pw) {
  pw = String(pw || '').trim().toUpperCase();
  if (!pw || closed_()) return null; // "Kết thúc chương trình" → mọi mật khẩu đơn vị hết hiệu lực
  return units_().find((u) => u.active !== false && String(u.pw).toUpperCase() === pw) || null;
}
function closed_() { return PropertiesService.getScriptProperties().getProperty('CLOSED') === '1'; }
function cleanName_(raw) { return String(raw || '').replace(/[\\/\u0000-\u001f<>:"|?*]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80); }
function newPw_(list) {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  for (;;) {
    let s = ''; for (let i = 0; i < 6; i++) s += abc[Math.floor(Math.random() * abc.length)];
    if (!list.some((u) => String(u.pw).toUpperCase() === s)) return s;
  }
}
function countPhotos_(name) {
  const it = folder_().getFoldersByName(name);
  if (!it.hasNext()) return 0;
  let n = 0; const fs = it.next().getFiles(); while (fs.hasNext()) { fs.next(); n++; }
  return n;
}

/** thao tác quản trị (POST ?k=<khoá> với { action: ... }) */
function admin_(d) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    let list = units_();
    const pick = () => list.find((u) => u.id === d.id);
    if (d.action === 'units') {
      return json_({ ok: true, closed: closed_(), folderUrl: folder_().getUrl(), units: list.map((u) => Object.assign({}, u, { photos: countPhotos_(u.name) })) });
    }
    if (d.action === 'setClosed') { PropertiesService.getScriptProperties().setProperty('CLOSED', d.closed ? '1' : '0'); return json_({ ok: true, closed: !!d.closed }); }
    if (d.action === 'addUnit') {
      const name = cleanName_(d.name);
      if (!name) return json_({ ok: false, error: 'Chưa nhập tên đơn vị' });
      if (list.some((u) => u.name.toLowerCase() === name.toLowerCase())) return json_({ ok: false, error: 'Đã có đơn vị tên này' });
      const pw = String(d.pw || '').trim().toUpperCase() || newPw_(list);
      if (pw.length < 4) return json_({ ok: false, error: 'Mật khẩu tối thiểu 4 ký tự' });
      if (list.some((u) => String(u.pw).toUpperCase() === pw) || pw === key_().toUpperCase()) return json_({ ok: false, error: 'Mật khẩu này đã dùng, chọn mật khẩu khác' });
      const u = { id: Utilities.getUuid().slice(0, 8), name, pw, active: true, created: new Date().toISOString() };
      list.push(u); saveUnits_(list);
      return json_({ ok: true, unit: u });
    }
    const u = pick();
    if (!u) return json_({ ok: false, error: 'Không thấy đơn vị' });
    if (d.action === 'setActive') { u.active = !!d.active; saveUnits_(list); return json_({ ok: true, unit: u }); }
    if (d.action === 'newPw') {
      const pw = String(d.pw || '').trim().toUpperCase() || newPw_(list);
      if (pw.length < 4) return json_({ ok: false, error: 'Mật khẩu tối thiểu 4 ký tự' });
      if (list.some((x) => x !== u && String(x.pw).toUpperCase() === pw)) return json_({ ok: false, error: 'Mật khẩu này đã dùng' });
      u.pw = pw; saveUnits_(list); return json_({ ok: true, unit: u });
    }
    if (d.action === 'delUnit') { list = list.filter((x) => x !== u); saveUnits_(list); return json_({ ok: true }); } // ảnh trên Drive vẫn giữ
    return json_({ ok: false, error: 'thao tac khong hop le' });
  } finally { lock.releaseLock(); }
}

/** photobooth gửi ảnh (POST ?k=<khoá>): { name: '2026-12-05 21.06.55 Ab12Cd34Ef', data: '<base64 JPG>', folder: '<tên xứ đoàn>' } */
function doPost(e) {
  try {
    const p = (e && e.parameter) || {};
    const keyed = p.k === key_();
    const unit = keyed ? null : unitByPw_(p.u);
    if (!keyed && !unit) return json_({ ok: false, error: 'sai khoa / mat khau gui anh' });
    const d = JSON.parse(e.postData.contents);
    if (d.action) return keyed ? admin_(d) : json_({ ok: false, error: 'chi quan tri moi lam duoc' });
    if (unit) d.folder = unit.name; // ảnh của đơn vị luôn vào thư mục đơn vị đó
    if (!d.data || d.data.length > 20 * 1024 * 1024) return json_({ ok: false, error: 'anh rong hoac qua lon' });
    const bytes = Utilities.base64Decode(d.data);
    if (bytes.length < 4 || (bytes[0] & 0xff) !== 0xff || (bytes[1] & 0xff) !== 0xd8) return json_({ ok: false, error: 'khong phai anh JPG' });
    const name = String(d.name || 'anh').replace(/[^0-9A-Za-z .\-()]/g, '').slice(0, 60) || 'anh';
    const file = subfolder_(d.folder).createFile(Utilities.newBlob(bytes, 'image/jpeg', name + '.jpg'));
    share_(file);
    return json_({ ok: true, id: file.getId() });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
