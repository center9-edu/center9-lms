# Logic nghiệp vụ — Center9Edu LMS

Tài liệu mô tả **hệ thống làm gì và theo quy tắc nào**, không đi vào code. Chi tiết kỹ thuật (khoá dòng, migration, lý do chọn công nghệ) nằm ở [`architecture/README.md`](architecture/README.md) và [`architecture/database.md`](architecture/database.md).

Cập nhật lần cuối: 2026-12-03, theo code trên nhánh `dev` (commit `91a5b3e`).

---

## 1. Bức tranh tổng thể

Center9Edu dạy công nghệ cho trẻ em và thiếu niên, học **trực tiếp tại trung tâm**. LMS hỗ trợ việc vận hành lớp:

```text
Tài khoản ─▶ Hồ sơ (học sinh, giáo viên, phụ huynh)
Khoá học ─▶ Chương ─▶ Bài (chia thành nhiều phần) ─▶ Tệp bài giảng (PDF/DOCX)
Lớp học (theo 1 khoá) ─▶ Giáo viên + Học sinh ─▶ Lịch buổi học ─▶ Điểm danh
Học sinh / Phụ huynh ─▶ xem lớp, lịch, bài đã mở, điểm danh của mình
Trang luyện tập code (công khai, không lưu dữ liệu)
```

Nguyên tắc xuyên suốt:

- **Không xoá người.** Tài khoản chỉ bị khoá/vô hiệu hoá, để lịch sử "ai làm gì" luôn còn.
- **Lịch sử không đổi.** Buổi học đã diễn ra được "chốt" lại; sửa chương trình sau đó không làm thay đổi những gì đã dạy.
- **Mọi thay đổi quan trọng đều ghi nhật ký** (audit log), nhưng nhật ký **không chứa dữ liệu cá nhân** (tên, SĐT, email…), chỉ chứa mã, vai trò, trạng thái, số lượng.
- **Không tiết lộ sự tồn tại.** Ai không có quyền xem một lớp/tệp/buổi sẽ nhận "không tìm thấy" (404), giống hệt như khi mã không tồn tại.

---

## 2. Vai trò và quyền

Một tài khoản có thể giữ **nhiều vai trò** cùng lúc. Vai trò được đọc lại ở **mỗi request**, nên đổi vai trò có hiệu lực ngay, không cần đăng xuất.

| Vai trò | Tên hiển thị | Việc chính |
| --- | --- | --- |
| `SUPER_ADMIN` | Quản trị hệ thống | Toàn quyền, kể cả cấp/thu quyền admin |
| `CENTER_ADMIN` | Quản lý trung tâm | Quản lý tài khoản (trừ admin), lớp, giáo viên, lịch |
| `SALES` | Tư vấn tuyển sinh | Hồ sơ học sinh, phụ huynh, ghi danh học sinh vào lớp; xem khoá học, lớp |
| `TEACHER` | Giáo viên | Soạn chương trình, xem lớp mình dạy, điểm danh, cho nghỉ buổi |
| `STUDENT` | Học sinh | Xem lớp của mình |
| `PARENT` | Phụ huynh | Xem lớp của con |

"Trợ giảng" không phải vai trò riêng: đó là một `TEACHER` được gán vào lớp với vai trò **trợ giảng**.

### Ma trận quyền

| Chức năng | Super admin | Center admin | Sales | Giáo viên | Học sinh / PH |
| --- | :-: | :-: | :-: | :-: | :-: |
| Quản lý tài khoản | ✔ | ✔ (trừ tài khoản admin) | | | |
| Hồ sơ học sinh, phụ huynh | ✔ | ✔ | ✔ | | |
| Hồ sơ giáo viên | ✔ | ✔ | | | |
| Xem khoá học / chương trình | ✔ | ✔ | ✔ (chỉ xem) | ✔ | qua lớp của mình |
| Soạn chương trình, tải tệp | ✔ | ✔ | | ✔ (mọi khoá) | |
| Tạo/sửa lớp, đổi trạng thái lớp, gán giáo viên | ✔ | ✔ | | | |
| Ghi danh / đổi trạng thái học sinh trong lớp | ✔ | ✔ | ✔ | | |
| Xem lớp | tất cả | tất cả | tất cả | chỉ lớp mình dạy | lớp của mình/con |
| Tạo lịch, thêm/dời buổi | ✔ | ✔ | | | |
| Cho nghỉ một buổi | ✔ | ✔ | | ✔ (lớp mình dạy) | |
| Xem điểm danh | ✔ | ✔ | ✔ | lớp mình dạy | của mình/con |
| Điểm danh | | | | ✔ (GV chính & trợ giảng của lớp) | |
| Luyện tập code | ✔ | ✔ | ✔ | ✔ | ✔ (không cần đăng nhập) |

Lưu ý: **admin không điểm danh**, chỉ xem. Menu trên web được lọc theo vai trò, nhưng đó chỉ là giao diện; quyền thật luôn được kiểm tra lại ở API.

---

## 3. Đăng nhập và tài khoản

### 3.1. Tạo tài khoản

- **Không có tự đăng ký.** Chỉ admin tạo tài khoản. Tài khoản `SUPER_ADMIN` đầu tiên tạo bằng script `create-super-admin`.
- Tên đăng nhập: 3–32 ký tự `a-z 0-9 . _ -`, luôn lưu chữ thường, không trùng.
- Khi tạo (hoặc reset mật khẩu), hệ thống sinh **mật khẩu tạm, hiển thị đúng một lần**. Người dùng **bắt buộc đổi mật khẩu** ở lần đăng nhập đầu; trước khi đổi, họ chỉ được xem thông tin của mình, đăng xuất, hoặc đổi mật khẩu.

### 3.2. Đăng nhập

- Sai tên đăng nhập và sai mật khẩu trả về **cùng một thông báo** (không để lộ tài khoản nào tồn tại).
- Tài khoản bị khoá/vô hiệu chỉ bị báo "không hoạt động" **sau khi nhập đúng mật khẩu**.
- **Chống dò mật khẩu:** 5 lần sai cho một cặp (tên đăng nhập + IP), hoặc 50 lần sai từ một IP (cho cả lớp dùng chung mạng), sẽ chặn 15 phút.

### 3.3. Phiên đăng nhập

- Hết hạn sau **7 ngày không dùng**, và **tối đa 30 ngày** kể từ lúc đăng nhập, dù có dùng liên tục.
- Đổi mật khẩu: các phiên khác của người đó bị đăng xuất, phiên hiện tại giữ nguyên. Mật khẩu mới 8–128 ký tự, phải khác mật khẩu cũ.
- Admin reset mật khẩu hoặc khoá tài khoản: **mọi phiên** của người đó bị đăng xuất ngay.

### 3.4. Quy tắc quản trị tài khoản

- Chỉ `SUPER_ADMIN` được **cấp** vai trò admin, và được **sửa** tài khoản đang giữ vai trò admin.
- Không ai tự sửa tài khoản của mình qua màn quản trị (phải dùng màn đổi mật khẩu).
- **Luôn còn ít nhất một `SUPER_ADMIN` đang hoạt động.** Hai admin cùng lúc hạ quyền nhau thì một người thành công, người kia nhận lỗi "thử lại".
- Trạng thái tài khoản: `ACTIVE` (hoạt động), `INACTIVE` (ngừng), `LOCKED` (khoá).

---

## 4. Hồ sơ

### 4.1. Hồ sơ học sinh và giáo viên

- Hồ sơ gắn với **một tài khoản đã có** và đúng vai trò (học sinh ↔ `STUDENT`, giáo viên ↔ `TEACHER`). Tài khoản vẫn do admin tạo trước.
- Lần lưu đầu tiên tạo hồ sơ và **sinh mã tự động**: `HS0001`, `HS0002`… cho học sinh; `GV0001`… cho giáo viên. Mã = số lớn nhất hiện có + 1.
- Các lần lưu sau **thay toàn bộ** nội dung hồ sơ.
- Học sinh: ngày sinh, trường, ghi chú (tối đa 2.000 ký tự). **Ghi chú là nội bộ**, không bao giờ hiển thị cho học sinh/phụ huynh.
- Giáo viên: giới thiệu (bio).

### 4.2. Phụ huynh / người giám hộ

- Phụ huynh **không bắt buộc có tài khoản**: có thể chỉ là liên hệ (họ tên + SĐT hoặc email, ít nhất một trong hai).
- Muốn phụ huynh đăng nhập xem lớp của con: liên kết với một tài khoản có vai trò `PARENT` **bằng tên đăng nhập**. Một tài khoản chỉ gắn được với một phụ huynh.
- Quan hệ với học sinh: Bố, Mẹ, Ông, Bà, Khác.
- Một học sinh có thể có nhiều phụ huynh, nhưng **chỉ một người liên hệ chính**. Đặt người mới làm liên hệ chính sẽ tự bỏ cờ của người cũ.

---

## 5. Khoá học và chương trình

### 5.1. Khoá học

- Mỗi khoá có: tên, mô tả, **nhóm** (Scratch, Python, Web, Robotics) và **trình độ** (Cơ bản, Trung cấp, Nâng cao).
- **Slug** (đường dẫn) sinh từ tên, bỏ dấu (`Lập trình Python cơ bản` → `lap-trinh-python-co-ban`); trùng thì thêm `-2`, `-3`… Slug sửa được bất cứ lúc nào, và **link cũ sẽ hỏng**.
- Danh sách khoá học nhóm theo "Nhóm", có lọc và tìm kiếm không phân biệt dấu.
- **Lưu trữ (archive)** khoá học: khoá bị ẩn khỏi việc mới (không tạo lớp mới được) và **chương trình bị đóng băng** (không sửa gì được nữa). Các lớp cũ vẫn giữ nguyên. Không có thao tác bỏ lưu trữ.

### 5.2. Chương trình = cây Chương → Bài → Phần

- Mỗi khoá có **đúng một chương trình**, không có phiên bản. **Mọi lớp của khoá dùng chung chương trình đó**, kể cả lớp đang học: sửa chương trình là mọi lớp thấy ngay.
- Chương và bài có thứ tự, có thể sắp xếp lại.
- Mỗi bài được dạy trong **N phần** (1–50). **Một phần = một buổi học.** Ví dụ bài A có 2 phần → cần 2 buổi.

### 5.3. Ràng buộc khi sửa chương trình

Vì sửa chương trình ảnh hưởng đến lớp đang chạy, hệ thống chặn những sửa đổi làm hỏng lịch sử:

| Thao tác | Bị chặn khi |
| --- | --- |
| Xoá chương | Chương còn bài (phải xoá/chuyển bài trước) |
| Xoá bài | Bài còn tệp, **hoặc** đã được dạy ở bất kỳ buổi nào |
| Giảm số phần của bài | Số mới nhỏ hơn phần đã được dạy (vd. đã dạy phần 3 thì không giảm xuống 2) |
| Mọi thay đổi | Khoá học đã lưu trữ |

Trước mỗi lần sửa, hệ thống **chốt** các buổi đã kết thúc của mọi lớp thuộc khoá (xem 7.3), để bản sửa không thay đổi điều mà buổi đó đã dạy.

### 5.4. Tệp bài giảng

- Chỉ nhận **PDF và DOCX**, tối đa **20 MB/tệp**, **10 tệp/bài**. Phần mở rộng, loại tệp trình duyệt gửi và nội dung đầu tệp phải khớp nhau (đổi đuôi `.exe` thành `.pdf` sẽ bị từ chối).
- PDF mở xem ngay trong trang; DOCX tải về.
- **Nhân viên** mở được mọi tệp. **Học sinh/phụ huynh** chỉ mở được **PDF của bài đã mở khoá** trong lớp của mình (xem 8.2). Tệp Word là tài liệu của giáo viên (giáo án…), học sinh không bao giờ thấy.

---

## 6. Lớp học

### 6.1. Tạo lớp

- Admin tạo lớp từ một khoá học **chưa lưu trữ**. Mã lớp sinh tự động: `LH0001`, `LH0002`…
- Thông tin: tên, ngày bắt đầu/kết thúc (dự kiến), **sĩ số tối đa** (1–500, hoặc không giới hạn).
- Giảm sĩ số tối đa xuống dưới số học sinh đang học bị từ chối.

### 6.2. Vòng đời lớp

```text
Nháp ──▶ Mở đăng ký ──▶ Đang học ──▶ Đã kết thúc
  │            │             │
  └────────────┴─────────────┴──▶ Đã huỷ
```

| Trạng thái | Mã | Đi tiếp được sang |
| --- | --- | --- |
| Nháp | `DRAFT` | Mở đăng ký, Huỷ |
| Mở đăng ký | `OPEN` | Đang học, Huỷ |
| Đang học | `IN_PROGRESS` | Đã kết thúc, Huỷ |
| Đã kết thúc | `COMPLETED` | — |
| Đã huỷ | `CANCELLED` | — |

- **Chỉ đi tới, không quay lại.** Lớp đã kết thúc hoặc đã huỷ thì **bị đóng băng**: không đổi giáo viên, học sinh, lịch, điểm danh, thông tin.
- **Kết thúc lớp sớm:** mọi buổi **chưa bắt đầu** bị huỷ (kèm điểm danh lỡ nhập trước). Buổi đang diễn ra vẫn giữ và được chốt khi kết thúc.
- Học sinh/phụ huynh **không thấy** lớp ở trạng thái Nháp hoặc Đã huỷ.

### 6.3. Giáo viên của lớp

- Gán giáo viên với vai trò **Giáo viên chính** hoặc **Trợ giảng**. Chỉ gán được giáo viên **đã có hồ sơ** và tài khoản **đang hoạt động**.
- **Tối đa một giáo viên chính**: gán người mới làm GV chính thì GV chính cũ tự chuyển thành trợ giảng.
- Giáo viên chỉ thấy lớp mình được gán (chính hoặc trợ giảng).

### 6.4. Ghi danh học sinh

Mỗi học sinh có **đúng một bản ghi** trong mỗi lớp; đổi trạng thái chỉ cập nhật bản ghi đó, nên lịch sử điểm danh được giữ.

| Trạng thái | Nghĩa | Đi tiếp được sang |
| --- | --- | --- |
| Đang học (`ACTIVE`) | Có tên trong lớp | Hoàn thành, Nghỉ học, Rút khỏi lớp |
| Rút khỏi lớp (`REMOVED`) | Bị gỡ ra, vd. do ghi danh nhầm | Khôi phục về Đang học |
| Hoàn thành (`COMPLETED`) | Học xong | — (cuối) |
| Nghỉ học (`DROPPED`) | Thật sự bỏ học, **không quay lại lớp này** | — (cuối) |

Quy tắc:

- Chỉ ghi danh được học sinh **đã có hồ sơ** và tài khoản **đang hoạt động**.
- **Chỉ học sinh "Đang học" chiếm chỗ.** Ghi danh mới hoặc khôi phục bị từ chối khi lớp đã đủ sĩ số.
- Ghi danh lại một học sinh đang ở trạng thái "Rút khỏi lớp" = khôi phục bản ghi cũ. Học sinh đã Hoàn thành / Nghỉ học thì không ghi danh lại được.
- Nghỉ học / Rút khỏi lớp ghi lại thời điểm rời lớp; khôi phục thì xoá thời điểm này.

---

## 7. Lịch học và buổi học

### 7.1. Tạo lịch

- Admin chọn: **ngày bắt đầu**, **các thứ trong tuần** (Thứ 2 … Chủ nhật), **giờ bắt đầu – kết thúc** (giờ Việt Nam).
- Hệ thống tạo **đúng số buổi bằng tổng số phần của chương trình**, lần lượt vào các thứ đã chọn kể từ ngày bắt đầu.
  - Ví dụ: chương trình có 24 phần, học Thứ 3 & Thứ 5 → 24 buổi, khoảng 12 tuần.
- Chỉ tạo lịch được khi lớp **chưa có buổi nào**, và khoá học **đã có bài**. Sau đó chỉ sửa từng buổi.
- Ngày bắt đầu được lùi tối đa **30 ngày** về quá khứ (để nhận một lớp đang chạy dở vào hệ thống).
- Mẫu lịch tuần (thứ + giờ) được lưu lại để dùng khi cho nghỉ buổi.

### 7.2. Buổi nào dạy bài nào?

Hệ thống **không gán cứng** bài cho buổi tương lai. Mỗi lần xem lịch, nó tính lại:

1. Các buổi **đã dạy** giữ nguyên phần đã dạy (đã được chốt).
2. Các phần **chưa dạy** của chương trình, theo đúng thứ tự Chương → Bài → Phần, được rải lần lượt vào các buổi **sắp tới chưa bị huỷ**.
3. Nếu số buổi còn lại ít hơn số phần chưa dạy, lớp báo **thiếu N buổi**; nếu dư buổi thì các buổi cuối không có bài.

Hệ quả: thêm/bớt bài trong chương trình, hoặc huỷ một buổi, thì lịch tương lai của **mọi lớp** tự dịch theo.

Số thứ tự buổi (Buổi 1, Buổi 2…) chỉ đếm các buổi không bị huỷ.

### 7.3. Tự động chốt buổi đã dạy

Không ai phải bấm "đã dạy". **Buổi nào đã qua giờ kết thúc** sẽ được hệ thống tự chốt vào lần đầu tiên có người xem lịch lớp (hoặc trước khi sửa chương trình):

- Trạng thái buổi → **Đã dạy**.
- Ghi lại **phần bài đã dạy** trong buổi đó; từ đây không thay đổi nữa, kể cả khi chương trình bị sửa.
- Ghi lại **người dạy**: giáo viên dạy thay nếu có ghi nhận khi điểm danh, nếu không thì giáo viên chính.
- Lớp đã huỷ thì không chốt thêm buổi nào.
- Buổi được chốt khi không còn phần nào để dạy (vd. buổi ôn tập sau bài cuối) **vẫn để trống mãi mãi**, kể cả khi sau này chương trình thêm bài.

### 7.4. Thay đổi buổi học

| Thao tác | Ai | Quy tắc |
| --- | --- | --- |
| Thêm buổi | Admin | Thời gian phải ở tương lai (chưa kết thúc) |
| Dời buổi | Admin | Chỉ buổi **chưa kết thúc**; giờ mới phải ở tương lai. Điểm danh đã nhập của buổi đó bị **xoá** |
| Cho nghỉ buổi | Admin, GV của lớp | Chỉ buổi chưa kết thúc. Xem bên dưới |

**Cho nghỉ một buổi** (thay cho "huỷ buổi" đơn thuần):

1. Buổi đó chuyển thành **Đã huỷ**, điểm danh đã nhập bị xoá.
2. Hệ thống **thêm một buổi bù ở cuối lịch**: vào thứ học kế tiếp theo mẫu lịch tuần, sau buổi muộn nhất hiện có. Lớp không có mẫu lịch thì buổi bù cách buổi cuối đúng 1 tuần.
3. Vì bài được rải lại (7.2), toàn bộ lịch tự lùi một buổi — **khoá học không mất buổi nào**.

Buổi đã kết thúc thì không dời, không cho nghỉ được nữa. Mọi thời gian tính theo **giờ Việt Nam (UTC+7)**.

---

## 8. Điểm danh

### 8.1. Quy tắc điểm danh

- **Người điểm danh:** chỉ giáo viên **của chính lớp đó** (GV chính hoặc trợ giảng). Admin và sales chỉ xem.
- **Thời điểm:** mở từ **15 phút trước giờ bắt đầu** buổi. Sau đó vẫn **sửa được bất cứ lúc nào**, cho đến khi lớp kết thúc hoặc bị huỷ.
- Không điểm danh được buổi đã huỷ.
- Trạng thái: **Có mặt** (`PRESENT`), **Vắng** (`ABSENT`), **Đi muộn** (`LATE`), **Vắng có phép** (`EXCUSED`), kèm ghi chú (tối đa 500 ký tự).
- Lưu điểm danh là **ghi đè** dấu cũ của những học sinh được gửi lên; học sinh không chọn trạng thái thì giữ nguyên, không bị xoá.
- Khi điểm danh có thể ghi nhận **giáo viên dạy thay** (bất kỳ giáo viên đang hoạt động nào).
- Hệ thống lưu ai điểm danh lần cuối và lúc nào.

### 8.2. Danh sách học sinh trên phiếu điểm danh

Một buổi liệt kê:

- Học sinh **đang học** và **đã ghi danh trước khi buổi kết thúc** (học sinh vào muộn không xuất hiện ở các buổi cũ), **và**
- Bất kỳ ai **đã được điểm danh** trong buổi đó (vd. sau này nghỉ học vẫn giữ lịch sử).

Mỗi dấu điểm danh phải thuộc học sinh có trên phiếu; một học sinh chỉ xuất hiện một lần.

---

## 9. Góc nhìn của học sinh và phụ huynh

### 9.1. Thấy lớp nào

- **Học sinh:** lớp mình đang học hoặc đã hoàn thành.
- **Phụ huynh:** lớp của các con (qua liên kết tài khoản phụ huynh ↔ học sinh).
- Học sinh đã **Nghỉ học** hoặc **Rút khỏi lớp** thì **mất quyền xem** lớp đó.
- Không bao giờ thấy lớp Nháp hoặc Đã huỷ.
- Người vừa có vai trò nhân viên vừa có vai trò học sinh/phụ huynh được xem như nhân viên.

### 9.2. Thấy gì trong lớp

- Thông tin lớp, tên giáo viên, lịch buổi và bài của từng buổi.
- **Chỉ tên của chính mình** (hoặc các con), **không bao giờ thấy bạn cùng lớp**, sĩ số hay ghi chú của giáo viên.
- **Điểm danh của mình** từng buổi, và **tỉ lệ chuyên cần** = (Có mặt + Đi muộn) / số buổi đã được điểm danh.

### 9.3. Mở khoá bài học

- Một bài **mở khoá từ 00:00 (giờ Việt Nam) của ngày có buổi dạy phần 1 của bài đó**, để học sinh đọc trước được.
- Bài chưa mở vẫn hiện **tên bài và ngày sẽ mở**.
- Với bài đã mở, học sinh xem/tải được **tệp PDF**; tệp Word không hiển thị.

---

## 10. Luyện tập code (`/luyen-tap`)

- Trang **công khai**, không cần đăng nhập; website marketing link sang đây.
- Bài tập được viết sẵn trong code (chưa có màn soạn bài), chạy **Python** qua Judge0.
- Hai chế độ:
  - **Chạy thử:** chỉ chạy các test mẫu (hiển thị đầu vào, kết quả mong đợi, kết quả thực tế).
  - **Nộp bài:** chạy cả test ẩn; test ẩn chỉ báo **đạt / không đạt**, không lộ dữ liệu.
- Kết quả mỗi test: Đạt, Sai kết quả, Quá thời gian, Lỗi khi chạy.
- Giới hạn: code tối đa 10.000 ký tự; mỗi lần chạy 2 giây CPU, 128 MB RAM; **10 lần chạy/phút/IP**, tối đa 20 lần chạy đồng thời toàn hệ thống.
- **Không lưu** code hay kết quả; code có thể chứa thông tin cá nhân nên không ghi log và bị xoá khỏi Judge0 sau khi chấm. Tiến độ (nếu có) chỉ nằm trên trình duyệt của người dùng.

---

## 11. Những gì chưa làm / đang là dữ liệu giả

| Hạng mục | Tình trạng |
| --- | --- |
| Trang Tổng quan (dashboard) | Đã dùng **dữ liệu thật** (2026-12-18): học sinh/phụ huynh và giáo viên/trợ giảng. Tiến độ = số buổi đã học / tổng số buổi (không tính buổi huỷ). Admin và sales chưa có tổng quan riêng |
| Admin sửa học sinh từ Nghỉ học → Đang học (kèm lý do) | Chưa làm; hiện Nghỉ học và Hoàn thành là trạng thái cuối |
| Bài tập, chấm điểm | Chưa có (đã dự kiến bảng) |
| Học phí, hoá đơn | Chưa có, cần chốt quy tắc học phí |
| Thông báo | Chưa có |
| Lưu bài làm luyện tập code | Chưa có |
| Đồng ý của phụ huynh, chính sách lưu trữ dữ liệu | **Chưa có — chặn việc dùng dữ liệu học sinh thật**, cần người có chuyên môn pháp lý xác nhận |

Giới hạn vận hành hiện tại: chống dò mật khẩu, giới hạn luyện tập code và tệp bài giảng (lưu trên ổ đĩa máy chủ) **chỉ đúng khi chạy một máy chủ API**.

---

## 12. Điểm cần làm rõ (phát hiện khi đọc code)

1. **Tỉ lệ chuyên cần tính cả "Vắng có phép" vào mẫu số** — học sinh nghỉ có phép vẫn bị giảm tỉ lệ. Cần xác nhận đây có phải ý muốn của trung tâm.
2. `architecture/database.md`, mục *Open decisions*, ghi "lớp không giới hạn số GV chính" và "không ghi nhận GV từng buổi" — **đã lỗi thời**: API giới hạn một GV chính và đã ghi nhận người dạy từng buổi (`taught_by`).
3. Bảng quy tắc ghi danh trong `database.md` ghi "Ai được đổi trạng thái chưa quyết định" — thực tế code cho **admin và sales** đổi.
