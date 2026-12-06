param([int]$Port = 8686, [string]$Printer = '', [switch]$NoRun)
# ==========================================================
#  TRAM IN PHOTOBOOTH
#  - Phuc vu app cho dien thoai qua Wi-Fi: http://<IP-laptop>:8686
#  - Nhan anh tu dien thoai (POST /api/print) va IN NGAY ra may in
#    mac dinh cua Windows, khong hien hop thoai.
#  - Anh da in duoc luu trong thu muc prints\
#  Lan dau chay, Windows co the hoi cho phep PowerShell qua tuong lua:
#  chon "Allow" (Cho phep) cho mang Private.
# ==========================================================
$root = [IO.Path]::GetFullPath((Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) '..'))
if (-not $NoRun) {
  try { $null = Invoke-WebRequest -UseBasicParsing "http://localhost:$Port/api/status" -TimeoutSec 2; Write-Host "Tram in da chay san (cong $Port)."; Start-Sleep 2; return } catch { }
}
$src = @"
using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Printing;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class TramIn {
  // ---- khai báo khổ giấy tự đặt trực tiếp với driver (DEVMODE) ----
  [System.Runtime.InteropServices.DllImport("winspool.drv", CharSet = System.Runtime.InteropServices.CharSet.Unicode, SetLastError = true)]
  static extern bool OpenPrinter(string name, out IntPtr h, IntPtr def);
  [System.Runtime.InteropServices.DllImport("winspool.drv")] static extern bool ClosePrinter(IntPtr h);
  [System.Runtime.InteropServices.DllImport("winspool.drv", CharSet = System.Runtime.InteropServices.CharSet.Unicode)]
  static extern int DocumentProperties(IntPtr hwnd, IntPtr hPrinter, string name, IntPtr outDm, IntPtr inDm, int mode);
  [System.Runtime.InteropServices.DllImport("kernel32.dll")] static extern IntPtr GlobalLock(IntPtr h);
  [System.Runtime.InteropServices.DllImport("kernel32.dll")] static extern bool GlobalUnlock(IntPtr h);
  [System.Runtime.InteropServices.DllImport("kernel32.dll")] static extern IntPtr GlobalFree(IntPtr h);

  /** Đặt khổ giấy rộng x dài (đơn vị 0,1 mm) cho máy in, để driver tự kiểm tra; trả về khổ driver thực sự nhận */
  public static string SetPaper(PrinterSettings ps, PageSettings pg, short widthTenthMm, short lengthTenthMm) {
    IntPtr hDev = ps.GetHdevmode(pg);
    IntPtr p = GlobalLock(hDev);
    IntPtr hPr = IntPtr.Zero, outBuf = IntPtr.Zero;
    try {
      int fields = Marshal.ReadInt32(p, 72);
      fields |= 0x1 | 0x2 | 0x4 | 0x8;                   // ORIENTATION | PAPERSIZE | PAPERLENGTH | PAPERWIDTH
      Marshal.WriteInt32(p, 72, fields);
      Marshal.WriteInt16(p, 76, 1);                      // dọc (khổ tự đặt đã là rộng x dài)
      Marshal.WriteInt16(p, 78, 256);                    // DMPAPER_USER = khổ tự đặt
      Marshal.WriteInt16(p, 80, lengthTenthMm);          // chiều dài giấy (theo chiều chạy qua máy)
      Marshal.WriteInt16(p, 82, widthTenthMm);           // chiều rộng giấy
      if (!OpenPrinter(ps.PrinterName, out hPr, IntPtr.Zero)) return "khong mo duoc may in";
      int size = DocumentProperties(IntPtr.Zero, hPr, ps.PrinterName, IntPtr.Zero, IntPtr.Zero, 0);
      outBuf = Marshal.AllocHGlobal(size);
      int r = DocumentProperties(IntPtr.Zero, hPr, ps.PrinterName, outBuf, p, 8 | 2); // IN_BUFFER | OUT_BUFFER: driver kiểm tra
      if (r < 0) return "driver tu choi";
      ps.SetHdevmode(outBuf); pg.SetHdevmode(outBuf);
      return "paper=" + Marshal.ReadInt16(outBuf, 78) + " w=" + Marshal.ReadInt16(outBuf, 82) + " l=" + Marshal.ReadInt16(outBuf, 80) + " orient=" + Marshal.ReadInt16(outBuf, 76);
    } finally {
      GlobalUnlock(hDev); GlobalFree(hDev);
      if (outBuf != IntPtr.Zero) Marshal.FreeHGlobal(outBuf);
      if (hPr != IntPtr.Zero) ClosePrinter(hPr);
    }
  }

  /** Giấy A5 nạp NGANG: khổ tự đặt rộng 210 x dài 148 mm → máy chỉ kéo 148 mm giấy (in nhanh, không bị cụt) */
  public static string UseLandscapeA5(PrintDocument pd) {
    string r = SetPaper(pd.PrinterSettings, pd.DefaultPageSettings, 2100, 1480);
    // .NET mặc định gửi mã khổ 0 (không hợp lệ) cho khổ tự đặt → driver bỏ qua, in A5 dọc. Phải gửi mã 256 (DMPAPER_USER).
    var cps = new PaperSize("A5 ngang 210x148", 827, 583);
    cps.RawKind = 256;
    pd.DefaultPageSettings.PaperSize = cps;
    return r;
  }

  public static bool IsEpson(string name) { return name != null && name.IndexOf("EPSON", StringComparison.OrdinalIgnoreCase) >= 0; }

  static readonly System.Text.RegularExpressions.Regex Virtual = new System.Text.RegularExpressions.Regex("PDF|OneNote|XPS|Fax|Send To|Snagit|Adobe|Virtual", System.Text.RegularExpressions.RegexOptions.IgnoreCase);

  /**
   * Tự chọn máy in MỖI LẦN IN (cắm máy in sau khi mở trạm in vẫn nhận):
   * máy cố định (-Printer) → máy mặc định của Windows nếu là máy thật → máy in thật đầu tiên. null = chưa có máy in.
   */
  public static string ResolvePrinter() {
    if (!string.IsNullOrEmpty(PrinterName)) return PrinterName;
    string def = new PrinterSettings().PrinterName;
    if (!string.IsNullOrEmpty(def) && !Virtual.IsMatch(def)) return def;
    foreach (string p in PrinterSettings.InstalledPrinters) if (!Virtual.IsMatch(p)) return p;
    return null;
  }

  /**
   * Chọn khổ giấy theo máy in:
   * - Epson (đã thử với L1250): ảnh ngang → khổ tự đặt A5 nạp ngang 210 x 148 (in nhanh).
   * - Máy khác: khổ A5 chuẩn của máy (giấy A5 đặt DỌC như thường) — ảnh tự xoay cho vừa tờ.
   * Không có A5 → giữ khổ mặc định, ảnh thu cho vừa trang.
   */
  public static string ApplyPaper(PrintDocument pd, bool land) {
    string name = pd.PrinterSettings.PrinterName;
    if (land && IsEpson(name)) { UseLandscapeA5(pd); return "A5 nap ngang (Epson)"; }
    foreach (PaperSize ps in pd.PrinterSettings.PaperSizes)
      if (ps.Kind == PaperKind.A5 || ps.RawKind == 11) { pd.DefaultPageSettings.PaperSize = ps; return "A5 doc"; }
    foreach (PaperSize ps in pd.PrinterSettings.PaperSizes)
      if (ps.PaperName.IndexOf("A5", StringComparison.OrdinalIgnoreCase) >= 0) { pd.DefaultPageSettings.PaperSize = ps; return ps.PaperName; }
    return "kho mac dinh (" + pd.DefaultPageSettings.PaperSize.PaperName + ") - may in khong co A5";
  }

  /** Mô tả máy in cho trang web: tên, khổ sẽ dùng */
  public static string PrinterInfoJson() {
    string p = null; string paper = "";
    try {
      p = ResolvePrinter();
      if (p != null) { var pd = new PrintDocument(); pd.PrinterSettings.PrinterName = p; paper = pd.PrinterSettings.IsValid ? ApplyPaper(pd, true) : "may in khong san sang"; }
    } catch (Exception e) { paper = "loi: " + e.Message; }
    Func<string, string> js = v => (v ?? "").Replace("\\", "/").Replace("\"", "'");
    return "\"printer\":\"" + js(p) + "\",\"paper\":\"" + js(paper) + "\",\"hasPrinter\":" + (p != null ? "true" : "false");
  }

  [System.Runtime.InteropServices.DllImport("kernel32.dll")] static extern UIntPtr GlobalSize(IntPtr h);

  /**
   * Chọn chất lượng in theo cách driver Epson hiểu (PrintTicket), chỉ cho lệnh in này — không đổi cài đặt máy in của Windows.
   * q = "Standard" (nhanh hơn) hoặc "HighQuality" (chậm, nét nhất). Loại giấy (Epson Photo Paper Glossy) và khổ giấy giữ nguyên.
   */
  public static string SetQuality(PrintDocument pd, string q) {
    if (q != "Standard" && q != "HighQuality") return "giu nguyen";
    string name = pd.PrinterSettings.PrinterName;
    // Epson dùng tên riêng (ns0000:Standard/HighQuality); máy in khác dùng tên chuẩn Windows (psk:Normal/High)
    string opt = IsEpson(name) ? "ns0000:" + q : (q == "Standard" ? "psk:Normal" : "psk:High");
    IntPtr h = pd.PrinterSettings.GetHdevmode(pd.DefaultPageSettings);
    byte[] dm;
    try { IntPtr p = GlobalLock(h); dm = new byte[(int)GlobalSize(h).ToUInt32()]; Marshal.Copy(p, dm, 0, dm.Length); GlobalUnlock(h); }
    finally { GlobalFree(h); }
    string xml = "<?xml version=\"1.0\" encoding=\"UTF-8\"?><psf:PrintTicket xmlns:psf=\"http://schemas.microsoft.com/windows/2003/08/printing/printschemaframework\" " +
      "xmlns:psk=\"http://schemas.microsoft.com/windows/2003/08/printing/printschemakeywords\" xmlns:ns0000=\"http://schema.epson.net/printschema/business/v100\" version=\"1\">" +
      "<psf:Feature name=\"psk:PageOutputQuality\"><psf:Option name=\"" + opt + "\"/></psf:Feature></psf:PrintTicket>";
    using (var conv = new System.Printing.Interop.PrintTicketConverter(name, System.Printing.Interop.PrintTicketConverter.MaxPrintSchemaVersion))
    using (var srv = new System.Printing.LocalPrintServer())
    using (var queue = srv.GetPrintQueue(name)) {
      var baseT = conv.ConvertDevModeToPrintTicket(dm);
      var delta = new System.Printing.PrintTicket(new MemoryStream(Encoding.UTF8.GetBytes(xml)));
      var merged = queue.MergeAndValidatePrintTicket(baseT, delta).ValidatedPrintTicket;
      byte[] dm2 = conv.ConvertPrintTicketToDevMode(merged, System.Printing.Interop.BaseDevModeType.UserDefault);
      IntPtr nb = Marshal.AllocHGlobal(dm2.Length);
      try { Marshal.Copy(dm2, 0, nb, dm2.Length); pd.PrinterSettings.SetHdevmode(nb); pd.DefaultPageSettings.SetHdevmode(nb); }
      finally { Marshal.FreeHGlobal(nb); }
      return q;
    }
  }

  /** Đọc lại cài đặt thật sẽ gửi cho driver (để kiểm tra, không in) */
  public static string Describe(PrintDocument pd) {
    string name = pd.PrinterSettings.PrinterName;
    IntPtr h = pd.PrinterSettings.GetHdevmode(pd.DefaultPageSettings);
    byte[] dm;
    try { IntPtr p = GlobalLock(h); dm = new byte[(int)GlobalSize(h).ToUInt32()]; Marshal.Copy(p, dm, 0, dm.Length); GlobalUnlock(h); }
    finally { GlobalFree(h); }
    using (var conv = new System.Printing.Interop.PrintTicketConverter(name, System.Printing.Interop.PrintTicketConverter.MaxPrintSchemaVersion)) {
      string x = Encoding.UTF8.GetString(conv.ConvertDevModeToPrintTicket(dm).GetXmlStream().ToArray());
      Func<string, string> opt = f => { var m = System.Text.RegularExpressions.Regex.Match(x, "name=\"" + f + "\">\\s*<psf:Option name=\"([^\"]+)\""); return m.Success ? m.Groups[1].Value : "?"; };
      return "chat luong=" + opt("psk:PageOutputQuality") + " giay=" + opt("psk:PageMediaType") + " kho=" + BitConverter.ToInt16(dm, 78) + " " + BitConverter.ToInt16(dm, 82) + "x" + BitConverter.ToInt16(dm, 80);
    }
  }

  /** Kiểm tra KHÔNG IN: dựng trang qua driver (in nháp ảo) và đọc kích thước trang thật driver sẽ in */
  public static string TestLandscapeA5(string printer) {
    var pd = new PrintDocument();
    if (printer != null) pd.PrinterSettings.PrinterName = printer;
    string r = UseLandscapeA5(pd);
    pd.DefaultPageSettings.Landscape = false;
    pd.DefaultPageSettings.Margins = new Margins(0, 0, 0, 0);
    string seen = "";
    pd.PrintController = new PreviewPrintController();   // chỉ dựng hình, không gửi tới máy in
    pd.PrintPage += (o, e) => {
      seen = "trang that " + e.PageBounds.Width + "x" + e.PageBounds.Height + " (1/100 inch), le may " + e.PageSettings.HardMarginX + "/" + e.PageSettings.HardMarginY;
      e.HasMorePages = false;
    };
    pd.Print();
    return r + " | " + seen;
  }

  static string Root, PrintDir; static string[] Ips; static int Port;
  public const string StationVersion = "2";
  /** Bản tải về (không có code web bên cạnh): lấy trang web từ Remote (github.io), lưu bản sao trong CacheDir để chạy được khi mạng chập chờn */
  public static string Remote, CacheDir;
  public static string ViewDir;     // thư mục OneDrive chứa ảnh xem lại (khách quét mã QR)
  public static string PrinterName; // máy in cố định cho trạm in (không phụ thuộc máy mặc định của Windows)
  static readonly object PrintLock = new object();
  static readonly Dictionary<string, string> Mime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
    {".html","text/html; charset=utf-8"},{".js","text/javascript; charset=utf-8"},{".css","text/css; charset=utf-8"},
    {".json","application/json; charset=utf-8"},{".png","image/png"},{".jpg","image/jpeg"},{".jpeg","image/jpeg"},
    {".svg","image/svg+xml"},{".ico","image/x-icon"},{".woff2","font/woff2"},{".pdf","application/pdf"}
  };

  public static void Log(string s) { Console.WriteLine(DateTime.Now.ToString("HH:mm:ss") + "  " + s); }

  public static void Run(string root, int port, string[] ips) {
    Root = root; Port = port; Ips = ips; PrintDir = Path.Combine(root, "prints"); Directory.CreateDirectory(PrintDir);
    var l = new TcpListener(IPAddress.Any, port);
    l.Start();
    while (true) {
      var c = l.AcceptTcpClient();
      ThreadPool.QueueUserWorkItem(_ => Handle(c));
    }
  }

  static int IndexOf(byte[] b, int len, byte[] pat) {
    for (int i = 0; i <= len - pat.Length; i++) { int k = 0; while (k < pat.Length && b[i + k] == pat[k]) k++; if (k == pat.Length) return i; }
    return -1;
  }

  static void Handle(TcpClient c) {
    try {
      using (c) {
        c.ReceiveTimeout = 60000; c.SendTimeout = 60000;
        var s = c.GetStream();
        var buf = new byte[65536]; int len = 0, he = -1;
        var sep = new byte[] { 13, 10, 13, 10 };
        while (he < 0) {
          if (len == buf.Length) { Send(s, 431, "text/plain", Encoding.UTF8.GetBytes("header qua dai")); return; }
          int n = s.Read(buf, len, buf.Length - len); if (n <= 0) return; len += n; he = IndexOf(buf, len, sep);
        }
        var head = Encoding.ASCII.GetString(buf, 0, he).Split(new[] { "\r\n" }, StringSplitOptions.None);
        var rl = head[0].Split(' '); if (rl.Length < 2) return;
        string method = rl[0], target = rl[1];
        long clen = 0;
        foreach (var h in head) if (h.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase)) long.TryParse(h.Substring(15).Trim(), out clen);
        string path = target, query = "";
        int qi = target.IndexOf('?'); if (qi >= 0) { path = target.Substring(0, qi); query = target.Substring(qi + 1); }
        path = Uri.UnescapeDataString(path);

        // trang trên web (github.io) hỏi xem laptop có trạm in không → cho phép đọc /api/status (chỉ đường này)
        if (method == "OPTIONS" && path == "/api/status") {
          Send(s, 204, "text/plain", new byte[0], "no-store", -1,
            "Access-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET\r\nAccess-Control-Allow-Headers: *\r\nAccess-Control-Allow-Private-Network: true\r\n");
          return;
        }
        if (method == "GET" && path == "/api/status") {
          var ipj = new StringBuilder(); foreach (var ip in Ips) ipj.Append((ipj.Length > 0 ? "," : "") + "\"" + ip + "\"");
          Send(s, 200, "application/json; charset=utf-8", Encoding.UTF8.GetBytes("{\"ok\":true," + PrinterInfoJson() + ",\"station\":\"" + StationVersion + "\",\"port\":" + Port + ",\"ips\":[" + ipj + "]}"),
            "no-store", -1, "Access-Control-Allow-Origin: *\r\nAccess-Control-Allow-Private-Network: true\r\n");
          return;
        }
        if (method == "GET" && path == "/api/share") {
          // link thư mục OneDrive (đọc từ tools\share-link.txt trên laptop, không đưa lên web) → in mã QR
          string link = "";
          try { string lf = Path.Combine(Root, "tools", "share-link.txt"); if (File.Exists(lf)) link = File.ReadAllText(lf).Trim(); } catch { }
          if (!link.StartsWith("https://")) link = "";
          // link Apps Script mặc định (tools\gd-link.txt trên laptop, không đưa lên web) → mọi máy mở app qua trạm in tự gửi ảnh lên Drive
          string gd = "";
          try { string gf = Path.Combine(Root, "tools", "gd-link.txt"); if (File.Exists(gf)) gd = File.ReadAllText(gf).Trim(); } catch { }
          if (!gd.StartsWith("https://script.google.com/")) gd = "";
          SendJson(s, 200, "{\"ok\":true,\"shareUrl\":\"" + link.Replace("\\", "").Replace("\"", "") + "\",\"gdUrl\":\"" + gd.Replace("\\", "").Replace("\"", "") + "\"}");
          return;
        }
        if (method == "POST" && path == "/api/open-prints") {
          // chỉ mở thư mục khi bấm từ chính laptop (không cho điện thoại mở cửa sổ trên laptop)
          if (!IPAddress.IsLoopback(((IPEndPoint)c.Client.RemoteEndPoint).Address)) { SendJson(s, 403, "{\"ok\":false,\"error\":\"chi mo duoc tren laptop\"}"); return; }
          System.Diagnostics.Process.Start("explorer.exe", "\"" + PrintDir + "\"");
          int count = Directory.GetFiles(PrintDir, "*.jpg").Length;
          SendJson(s, 200, "{\"ok\":true,\"count\":" + count + "}");
          return;
        }
        if (method == "POST" && path == "/api/save-view") {
          // bản xem lại (khách quét mã QR trên ảnh in) → thư mục OneDrive đã chia sẻ
          if (clen <= 0 || clen > 20 * 1024 * 1024) { SendJson(s, 400, "{\"ok\":false,\"error\":\"anh rong hoac qua lon\"}"); return; }
          var body = new byte[clen]; int have = len - (he + 4);
          Array.Copy(buf, he + 4, body, 0, Math.Min(have, (int)clen));
          while (have < clen) { int n = s.Read(body, have, (int)clen - have); if (n <= 0) break; have += n; }
          if (have < clen) { SendJson(s, 400, "{\"ok\":false,\"error\":\"nhan anh bi dut\"}"); return; }
          string name = "";
          foreach (var kv in query.Split('&')) if (kv.StartsWith("name=")) name = Uri.UnescapeDataString(kv.Substring(5).Replace('+', ' '));
          if (!System.Text.RegularExpressions.Regex.IsMatch(name, "^[0-9][0-9 .\\-]{5,30}$")) name = DateTime.Now.ToString("yyyy-MM-dd HH.mm.ss");
          Directory.CreateDirectory(ViewDir);
          string vf = Path.Combine(ViewDir, name + ".jpg");
          for (int i = 2; File.Exists(vf); i++) vf = Path.Combine(ViewDir, name + " (" + i + ").jpg");
          File.WriteAllBytes(vf, body);
          Log("LUU ANH XEM LAI " + Path.GetFileName(vf));
          SendJson(s, 200, "{\"ok\":true}");
          return;
        }
        if (method == "POST" && path == "/api/print") {
          if (clen <= 0 || clen > 60 * 1024 * 1024) { SendJson(s, 400, "{\"ok\":false,\"error\":\"anh rong hoac qua lon\"}"); return; }
          var body = new byte[clen]; int have = len - (he + 4);
          Array.Copy(buf, he + 4, body, 0, Math.Min(have, (int)clen));
          while (have < clen) { int n = s.Read(body, have, (int)clen - have); if (n <= 0) break; have += n; }
          if (have < clen) { SendJson(s, 400, "{\"ok\":false,\"error\":\"nhan anh bi dut\"}"); return; }
          int copies = 1; string quality = null;
          foreach (var kv in query.Split('&')) {
            if (kv.StartsWith("copies=")) int.TryParse(kv.Substring(7), out copies);
            if (kv == "quality=std") quality = "Standard";
            if (kv == "quality=high") quality = "HighQuality";
          }
          copies = Math.Max(1, Math.Min(10, copies));
          string file = Path.Combine(PrintDir, DateTime.Now.ToString("yyyyMMdd-HHmmss-fff") + ".jpg");
          File.WriteAllBytes(file, body);
          try {
            var sw = System.Diagnostics.Stopwatch.StartNew();
            string pr = Print(file, copies, quality);
            Log("DA IN " + Path.GetFileName(file) + " x" + copies + " [" + (quality == "Standard" ? "nhanh" : quality == "HighQuality" ? "cao" : "mac dinh") + ", gui " + sw.Elapsed.TotalSeconds.ToString("0.0") + "s] -> " + pr + "  (tu " + ((IPEndPoint)c.Client.RemoteEndPoint).Address + ")");
            SendJson(s, 200, "{\"ok\":true,\"printer\":\"" + pr.Replace("\"", "'") + "\",\"file\":\"" + Path.GetFileName(file) + "\"}");
          } catch (Exception e) {
            Log("LOI IN: " + e.Message);
            SendJson(s, 500, "{\"ok\":false,\"error\":\"" + e.Message.Replace("\"", "'").Replace("\\", "/") + "\"}");
          }
          return;
        }
        if (method != "GET" && method != "HEAD") { Send(s, 405, "text/plain", Encoding.UTF8.GetBytes("405")); return; }

        // file tĩnh
        string rel = path.TrimStart('/'); if (rel == "" || rel.EndsWith("/")) rel += "index.html";
        if (rel.StartsWith("prints") || rel.StartsWith("tools") || rel.Contains("..")) { Send(s, 404, "text/plain", Encoding.UTF8.GetBytes("404")); return; }
        string full = Path.GetFullPath(Path.Combine(Root, rel.Replace('/', Path.DirectorySeparatorChar)));
        string ext = Path.GetExtension(rel), ct; if (!Mime.TryGetValue(ext, out ct)) ct = "application/octet-stream";
        // ảnh khung ít đổi → cho trình duyệt nhớ lâu; code/trang/danh sách → luôn lấy bản mới
        bool img = ext.Equals(".png", StringComparison.OrdinalIgnoreCase) || ext.Equals(".jpg", StringComparison.OrdinalIgnoreCase);
        string cache = rel.StartsWith("assets/") && img ? "public, max-age=604800" : "no-cache";
        if (Remote == null && full.StartsWith(Root, StringComparison.OrdinalIgnoreCase) && File.Exists(full)) {
          var data = method == "HEAD" ? new byte[0] : File.ReadAllBytes(full);
          Send(s, 200, ct, data, cache, method == "HEAD" ? new FileInfo(full).Length : -1);
          return;
        }
        byte[] rd = Remote != null ? GetRemote(rel, !img) : null;
        if (rd == null) { Send(s, 404, "text/plain", Encoding.UTF8.GetBytes("404")); return; }
        Send(s, 200, ct, method == "HEAD" ? new byte[0] : rd, cache, method == "HEAD" ? rd.Length : -1);
      }
    } catch (Exception e) { if (!(e is IOException)) Log("loi ket noi: " + e.Message); }
  }

  /**
   * Lấy 1 file của trang web từ Remote (github.io) và lưu bản sao. fresh = true (trang, code): ưu tiên bản mới trên mạng,
   * mất mạng thì dùng bản đã lưu; ảnh: dùng bản đã lưu nếu có.
   */
  static byte[] GetRemote(string rel, bool fresh) {
    string cf = Path.GetFullPath(Path.Combine(CacheDir, rel.Replace('/', Path.DirectorySeparatorChar)));
    if (!cf.StartsWith(CacheDir, StringComparison.OrdinalIgnoreCase)) return null;
    if (!fresh && File.Exists(cf)) return File.ReadAllBytes(cf);
    try {
      var rq = (HttpWebRequest)WebRequest.Create(Remote + rel);
      rq.Timeout = fresh && File.Exists(cf) ? 4000 : 15000;
      rq.Headers.Add("Cache-Control", "no-cache");
      using (var rs = (HttpWebResponse)rq.GetResponse())
      using (var ms = new MemoryStream()) {
        rs.GetResponseStream().CopyTo(ms);
        var b = ms.ToArray();
        Directory.CreateDirectory(Path.GetDirectoryName(cf));
        File.WriteAllBytes(cf, b);
        return b;
      }
    } catch (Exception) {
      return File.Exists(cf) ? File.ReadAllBytes(cf) : null;
    }
  }

  static void SendJson(Stream s, int code, string json) { Send(s, code, "application/json; charset=utf-8", Encoding.UTF8.GetBytes(json), "no-store", -1); }
  static void Send(Stream s, int code, string ct, byte[] data) { Send(s, code, ct, data, "no-cache", -1); }
  static void Send(Stream s, int code, string ct, byte[] data, string cache, long lenOverride) { Send(s, code, ct, data, cache, lenOverride, ""); }
  static void Send(Stream s, int code, string ct, byte[] data, string cache, long lenOverride, string extra) {
    string status = code == 200 ? "OK" : code == 204 ? "No Content" : code == 404 ? "Not Found" : code == 400 ? "Bad Request" : code == 405 ? "Method Not Allowed" : "Error";
    var h = "HTTP/1.1 " + code + " " + status + "\r\nContent-Type: " + ct + "\r\nContent-Length: " + (lenOverride >= 0 ? lenOverride : data.Length) +
            "\r\nCache-Control: " + cache + "\r\n" + extra + "Connection: close\r\n\r\n";
    var hb = Encoding.ASCII.GetBytes(h);
    s.Write(hb, 0, hb.Length); if (data.Length > 0) s.Write(data, 0, data.Length); s.Flush();
  }

  /**
   * Vẽ ảnh lên trang. Máy in không in được sát mép (Epson L1250: ~3 mm) → thu ảnh vào VỪA VÙNG IN ĐƯỢC,
   * giữ nguyên tỉ lệ, căn giữa → logo / chữ sát mép không bị mất.
   * pb: cả trang, pa: vùng in được (đơn vị 1/100 inch, tính từ mép giấy).
   */
  public static void DrawPage(Graphics g, RectangleF pb, RectangleF pa, float hx, float hy, Image img, bool land) {
    g.InterpolationMode = InterpolationMode.HighQualityBicubic;
    g.PixelOffsetMode = PixelOffsetMode.HighQuality; g.SmoothingMode = SmoothingMode.HighQuality;
    g.TranslateTransform(-hx, -hy);                        // gốc toạ độ = mép tờ giấy
    if (pa.Width <= 0 || pa.Height <= 0) pa = pb;
    const float safe = 4f;                                 // chừa thêm ~1 mm cho chắc
    var r = new RectangleF(pa.X + safe, pa.Y + safe, pa.Width - 2 * safe, pa.Height - 2 * safe);
    bool rotate = (pb.Width > pb.Height) != land;          // máy in không nhận khổ nạp ngang → xoay cho vừa tờ
    float iw = rotate ? img.Height : img.Width, ih = rotate ? img.Width : img.Height;
    float k = Math.Min(r.Width / iw, r.Height / ih);
    float dw = iw * k, dh = ih * k, dx = r.X + (r.Width - dw) / 2, dy = r.Y + (r.Height - dh) / 2;
    if (rotate) {
      g.TranslateTransform(dx + dw, dy); g.RotateTransform(90);
      g.DrawImage(img, new RectangleF(0, 0, dh, dw));
    } else {
      g.DrawImage(img, new RectangleF(dx, dy, dw, dh));
    }
  }

  /** Kiểm tra KHÔNG IN: dựng trang qua driver và vẽ lại ra ảnh PNG đúng như máy sẽ in (phần ngoài vùng in = xám) */
  public static string PreviewToPng(string printer, string imageFile, string outPng) {
    using (var img = Image.FromFile(imageFile)) {
      var pd = new PrintDocument();
      pd.PrinterSettings.PrinterName = string.IsNullOrEmpty(printer) ? ResolvePrinter() : printer;
      bool land = img.Width > img.Height;
      ApplyPaper(pd, land);
      pd.DefaultPageSettings.Landscape = false;
      pd.DefaultPageSettings.Margins = new Margins(0, 0, 0, 0);
      RectangleF pb = RectangleF.Empty, pa = RectangleF.Empty; float hx = 0, hy = 0;
      pd.PrintController = new PreviewPrintController();
      pd.PrintPage += (o, e) => { pb = e.PageBounds; pa = e.PageSettings.PrintableArea; hx = e.PageSettings.HardMarginX; hy = e.PageSettings.HardMarginY; e.HasMorePages = false; };
      pd.Print();
      float s = 2f; // 2 px mỗi 1/100 inch
      using (var bmp = new Bitmap((int)(pb.Width * s), (int)(pb.Height * s)))
      using (var g = Graphics.FromImage(bmp)) {
        g.Clear(Color.FromArgb(200, 200, 200));            // phần máy KHÔNG in được
        g.FillRectangle(Brushes.White, pa.X * s, pa.Y * s, pa.Width * s, pa.Height * s);
        g.ScaleTransform(s, s);
        g.TranslateTransform(hx, hy);                      // giống gốc toạ độ của máy in
        DrawPage(g, pb, pa, hx, hy, img, land);
        bmp.Save(outPng, System.Drawing.Imaging.ImageFormat.Png);
      }
      return "trang " + pb.Width + "x" + pb.Height + ", vung in " + pa;
    }
  }

  /** in 1 ảnh phủ kín trang A5 trên máy in mặc định, không hộp thoại */
  public static string Print(string file, int copies) { return Print(file, copies, PrinterName, null, null); }
  public static string Print(string file, int copies, string quality) { return Print(file, copies, PrinterName, null, quality); }
  public static string Print(string file, int copies, string printer, string toFile) { return Print(file, copies, printer, toFile, null); }

  /** Dựng lệnh in giống hệt lúc in thật rồi đọc lại cài đặt (KHÔNG in) */
  public static string DryRun(string printer, bool land, string quality) {
    var pd = new PrintDocument();
    pd.PrinterSettings.PrinterName = string.IsNullOrEmpty(printer) ? ResolvePrinter() : printer;
    string qn = "";
    try { qn = SetQuality(pd, quality); } catch (Exception e) { qn = "loi: " + e.Message; }
    string paper = ApplyPaper(pd, land);
    pd.DefaultPageSettings.Landscape = false;
    return pd.PrinterSettings.PrinterName + " | quality=" + qn + " | paper=" + paper + " | " + Describe(pd) + " | PaperSize.RawKind=" + pd.DefaultPageSettings.PaperSize.RawKind;
  }

  /** printer = null: máy in mặc định. toFile: in ra file (dùng để thử với "Microsoft Print to PDF"). quality: Standard / HighQuality / null (theo máy in) */
  public static string Print(string file, int copies, string printer, string toFile, string quality) {
    lock (PrintLock) {
      using (var img = Image.FromFile(file)) {
        string name = "";
        for (int k = 0; k < copies; k++) {
          var pd = new PrintDocument();
          string pn = !string.IsNullOrEmpty(printer) ? printer : (toFile == null ? ResolvePrinter() : null);
          if (pn == null && toFile == null) throw new Exception("chua co may in - cam may in, bat nguon va dat lam may in mac dinh cua Windows");
          if (pn != null) pd.PrinterSettings.PrinterName = pn;
          if (!pd.PrinterSettings.IsValid) throw new Exception("khong tim thay may in '" + pn + "'");
          if (toFile != null) { pd.PrinterSettings.PrintToFile = true; pd.PrinterSettings.PrintFileName = toFile; }
          pd.DocumentName = "Photobooth " + Path.GetFileName(file);
          pd.PrintController = new StandardPrintController();
          // chất lượng in đặt TRƯỚC khổ giấy (khổ A5 ngang đặt sau để không bị ghi đè)
          if (quality != null) { try { SetQuality(pd, quality); } catch (Exception e) { Log("khong doi duoc chat luong in: " + e.Message); } }
          bool land = img.Width > img.Height;
          ApplyPaper(pd, land);
          pd.DefaultPageSettings.Landscape = false;
          pd.DefaultPageSettings.Margins = new Margins(0, 0, 0, 0);
          pd.PrintPage += (o, e) => {
            DrawPage(e.Graphics, e.PageBounds, e.PageSettings.PrintableArea, e.PageSettings.HardMarginX, e.PageSettings.HardMarginY, img, land);
            e.HasMorePages = false;
          };
          pd.Print();
          name = pd.PrinterSettings.PrinterName;
        }
        return name;
      }
    }
  }
}
"@
Add-Type -AssemblyName ReachFramework, System.Printing
Add-Type -TypeDefinition $src -ReferencedAssemblies System.Drawing, ReachFramework, System.Printing, WindowsBase
if ($NoRun) { return }   # chỉ nạp code (để kiểm thử)

# địa chỉ IP của laptop trong mạng Wi-Fi / LAN
$ips = @(Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' -and $_.PrefixOrigin -ne 'WellKnown' } |
  Sort-Object { if ($_.InterfaceAlias -match 'Wi-?Fi|Wireless|WLAN') { 0 } elseif ($_.InterfaceAlias -match 'Ethernet') { 1 } else { 2 } } |
  ForEach-Object { $_.IPAddress })
# chọn máy in: tham số -Printer (cố định); không có → trạm in tự chọn MỖI LẦN IN:
#   máy mặc định của Windows (nếu là máy thật), không thì máy in thật đầu tiên (bỏ qua PDF, OneNote, XPS, Fax)
if ($Printer) { [TramIn]::PrinterName = $Printer }
$printer = [TramIn]::ResolvePrinter()

# bản tải về (không có code web cạnh bên): lấy trang web từ github.io, lưu bản sao trong web-cache
$remote = $false
if (-not (Test-Path (Join-Path $root 'index.html'))) {
  $remote = $true
  $root = Split-Path -Parent $MyInvocation.MyCommand.Path
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  [TramIn]::Remote = 'https://avphung.github.io/photobooth-lytutrong/'
  [TramIn]::CacheDir = Join-Path $root 'web-cache'
  New-Item -ItemType Directory -Force ([TramIn]::CacheDir) | Out-Null
}

# ảnh xem lại qua mã QR khi KHÔNG dùng Google Drive: thư mục trong OneDrive
#   tools\view-dir.txt (chỉ trên laptop) ghi đường dẫn thư mục đã đồng bộ; không có thì dùng OneDrive mặc định
$od = $env:OneDrive; if (-not $od) { $od = Join-Path $env:USERPROFILE 'OneDrive' }
[TramIn]::ViewDir = Join-Path $od 'Anh Photobooth Readathon'
$vdf = Join-Path $PSScriptRoot 'view-dir.txt'
if (Test-Path $vdf) { $vd = (Get-Content $vdf -Raw -Encoding UTF8).Trim(); if ($vd) { [TramIn]::ViewDir = $vd } }
if (-not $remote) { New-Item -ItemType Directory -Force ([TramIn]::ViewDir) | Out-Null }

Write-Host ""
Write-Host "  ==============  TRAM IN PHOTOBOOTH  ==============" -ForegroundColor Yellow
if ($printer) {
  $pd = New-Object System.Drawing.Printing.PrintDocument; $pd.PrinterSettings.PrinterName = $printer
  Write-Host "  May in          : $printer  (kho giay: $([TramIn]::ApplyPaper($pd, $true)))" -ForegroundColor Green
} else {
  Write-Host "  May in          : CHUA THAY MAY IN - cam may in, bat nguon; tram in tu nhan khi in." -ForegroundColor Red
}
if ($remote) { Write-Host "  Trang photobooth: http://localhost:$Port  (lay tu avphung.github.io)" -ForegroundColor Green }
foreach ($ip in $ips) { Write-Host "  Dien thoai mo   : http://${ip}:$Port" -ForegroundColor Green }
Write-Host "  Anh da in luu o : $root\prints"
if (-not $remote) { Write-Host "  Anh xem lai (QR): $([TramIn]::ViewDir)" }
Write-Host "  (De cua so nay mo trong suot su kien. Dong cua so = tat tram in.)"
Write-Host ""
[TramIn]::Run($root, $Port, [string[]]$ips)
