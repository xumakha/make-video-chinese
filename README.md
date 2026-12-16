# Hanzi Studio

Ứng dụng desktop tạo video luyện đọc tiếng Trung. Mở cửa sổ riêng, không cần mở trình duyệt. Chỉ chức năng tạo bài với Gemini cần kết nối mạng sau khi cài đặt.

## Mở ứng dụng

- macOS trên máy hiện tại — nhấp đúp Mo-Hanzi-Studio.command. Khi chuyển mã nguồn sang máy Mac khác, cần Node.js 22 trở lên, FFmpeg và chạy npm ci trước lần dùng đầu tiên.
- Windows 10/11 x64 — giải nén toàn bộ Hanzi-Studio-Windows-x64.zip vào thư mục có quyền ghi. Mở Mo-Hanzi-Studio.bat. Bản ZIP đã kèm Node.js và FFmpeg.
- Nếu có sẵn **Hanzi Studio.exe**, nhấp đúp để chạy trực tiếp. Đóng cửa sổ để thoát. Phiên bản desktop có vùng lưu riêng. Bài và cài đặt trong trình duyệt cũ không tự chuyển sang. Hãy lưu TXT nếu cần chuyển bài.

## Tạo EXE và biểu tượng Desktop trên Windows 10/11 x64

1. Tải ZIP từ GitHub hoặc dùng gói đầy đủ Hanzi-Studio-Windows-x64.zip. Bấm **Extract All** để giải nén vào thư mục có quyền ghi. Đóng Hanzi Studio cũ, kể cả biểu tượng trong khay hệ thống.
2. Nhấp đúp **Build-EXE.bat**. Bản từ GitHub cần Internet lần đầu để tải Electron, Node.js, FFmpeg và các thư viện. Bản đầy đủ có thể build ngoại tuyến. Máy cần Windows 10/11 x64 với PowerShell 5.1 và .NET Framework 4.x đi kèm Windows. Script kiểm tra mã SHA-256, thử giọng Mandarin và bộ mã hóa video trước khi đóng gói. Không cần tự cài Node.js, npm, FFmpeg hay Visual Studio.
3. Sau khi cài xong, **Hanzi Studio Desktop 2.0.5** tự mở. Góc trái có nhãn **v2.0.5**. Lần sau có thể mở từ Desktop hoặc dùng **Mo-Hanzi-Studio.bat** để kiểm tra thay đổi trong thư mục mã nguồn và tự build lại nếu cần. Ứng dụng đã cài cho tài khoản hiện tại trong %LOCALAPPDATA%\Hanzi Studio. Bạn có thể xóa thư mục giải nén sau khi cài. Một bản EXE riêng cũng nằm cạnh Build-EXE.bat.
4. Có thể chép riêng EXE sang máy Windows x64 khác. Màn hình chờ Sơn thủy hiện giữa màn hình cho đến khi cửa sổ chính sẵn sàng. Lần đầu mở, ứng dụng giải nén thành phần chạy vào %LOCALAPPDATA%\Hanzi Studio. Bản EXE lưu video trong thư mục output và nhạc, nền trong media tại đây. Nếu chuyển từ bản BAT, chép thư mục media cũ vào đây để dùng lại tệp đã tải lên.
5. Bấm **Thư mục xuất** trong ứng dụng để xem các MP4. Đợi xuất xong trước khi đóng cửa sổ.

## Cài đặt AI

- Mở **Cài đặt AI**, nhập [khóa Gemini](https://aistudio.google.com/api-keys), chọn model, trình độ HSK, độ dài, thể loại, giản thể hoặc phồn thể và mức sáng tạo. Viết prompt hướng dẫn riêng. Nếu bỏ trống chủ đề, AI tự chọn theo prompt. Nhấn **Lưu cài đặt**.
- Khóa và cấu hình được mã hóa bằng kho hệ điều hành trong gemini.bin. Khóa không hiện lại ở ô nhập. Để trống ô khóa khi sửa các tùy chọn khác. Dùng **Xóa khóa** để bỏ khóa khỏi cấu hình hoặc nhập khóa mới để thay.
- Bấm **Tạo bằng AI** để điền đồng thời tiêu đề theo trình độ HSK, chủ đề thực tế của bài và phần chữ Hán có pinyin. Nếu tạo thất bại, bài hiện tại vẫn được giữ. Bấm **Hoàn tác** trước khi sửa tiếp để khôi phục bài vừa thay.
- Gemini nhận prompt, chủ đề và thông số tạo bài. Không gửi nội dung riêng tư. Hạn mức và chi phí tùy tài khoản và [model](https://ai.google.dev/gemini-api/docs/pricing).

## Tự thu âm

1. Trong **Giọng đọc**, bật **Tự thu âm**. Chọn tốc độ cuộn trước khi thu. Khi bật chế độ này, giọng máy tạm tắt.
2. Bấm **Ghi âm**, cho phép dùng micro nếu máy hỏi và đọc một mạch khi đồng hồ đỏ chạy. Chữ cuộn từ đầu, nhạc nền tạm tắt. Bấm **Dừng và lưu** hoặc **Hủy** dưới khung xem trước.
3. Có thể thu nhiều lần. Chọn bản thu để nghe riêng, hoặc bấm phát dưới video để nghe kèm nhạc. Bản thu phát từ giây đầu tiên, giữ nguyên tốc độ. Chữ không tự căn theo lời đọc. Nếu bản thu dài hơn, video giữ dòng cuối và pinyin đến khi hết giọng. Nếu ngắn hơn, chữ vẫn cuộn hết.
4. Tắt **Tự thu âm** để trở về cài đặt giọng máy trước đó. File WAV nằm trong thư mục recordings trên máy, không gửi cho Gemini. Dùng **Xóa bản thu này** để xóa bản đang chọn.

## Làm video

1. Nhập bài, tải TXT UTF-8 hoặc nhấn **Tạo bằng AI**. Ô **Tiêu đề** có thể sửa hoặc để trống. Tiêu đề cuộn phía trên bài đọc, không được đọc thành tiếng và không tính vào pinyin.
2. Mỗi xuống dòng bắt đầu một dòng mới. Câu dài tự ngắt theo chiều rộng. Bấm vào pinyin để sửa cách đọc của chữ đa âm. Nên chốt nội dung, cỡ chữ và ngắt dòng trước khi sửa pinyin. Thay bài sẽ đặt lại các chỉnh sửa. Lưu TXT lưu nguyên văn chữ Hán.
3. Nền mặc định màu đen. Bấm ô đen để bỏ nền tùy chỉnh. Dấu cộng thêm nền hoặc nhạc. Nên dùng video MP4 H.264 và nhạc MP3, WAV. Nền được cắt giữa cho vừa khung, tắt âm thanh gốc. Nhạc và video tự lặp.
4. Chọn số giây mỗi dòng. Bật **Đọc theo bài** để chữ cuộn theo giọng đọc. Tốc độ 0,50× kéo dài phần đọc gấp đôi, 1,00× là tốc độ gốc và 2,00× rút ngắn phần đọc còn một nửa. Dấu ≈ cho biết thời lượng đang được ước tính trước khi tạo giọng. Nếu Windows thiếu giọng Mandarin, ứng dụng tự dùng giọng máy eSpeak NG đi kèm. Giọng này chạy ngoại tuyến, âm sắc có thể kém tự nhiên hơn giọng Windows. Có thể xuất không giọng.
5. Xem trước rồi bấm Xuất MP4. Giữ cửa sổ mở đến khi hoàn tất. Video H.264 30 fps nằm trong output. Tối đa 300 dòng và 120 phút mỗi lần xuất.

Ứng dụng lưu bài hiện tại, cài đặt và danh sách tệp trong bộ nhớ cục bộ. Tệp nền và nhạc được chép vào media. Âm thanh tổng hợp trong temp được dọn khi mở lại sau 24 giờ. Không chia sẻ các thư mục này nếu chứa nội dung riêng tư.

## Thành phần Windows

Electron 45.7.0 x64 cung cấp cửa sổ desktop và kho khóa. Node.js x64 dùng để chuẩn bị và kiểm tra thư viện khi build. FFmpeg 6.0 từ https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.0 (GPL, mã nguồn FFmpeg tại https://ffmpeg.org/releases/ffmpeg-6.0.tar.xz). Các thư viện JavaScript và giấy phép đi kèm nằm trong node_modules.

Giọng dự phòng sử dụng [eSpeak NG 1.0.2 cho JavaScript](https://github.com/ianmarmour/espeak-ng.js) theo GPL-3.0-or-later.
