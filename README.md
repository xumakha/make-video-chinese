# Hanzi Studio

Trình tạo video luyện đọc tiếng Trung, chạy cục bộ trên máy tính.

## Mở ứng dụng

- macOS trên máy hiện tại — nhấp đúp Mo-Hanzi-Studio.command. Khi chuyển mã nguồn sang máy Mac khác, cần Node.js 22 trở lên, FFmpeg và chạy npm ci trước lần dùng đầu tiên.
- Windows 10/11 x64 — giải nén toàn bộ Hanzi-Studio-Windows-x64.zip vào thư mục có quyền ghi. Mở Mo-Hanzi-Studio.bat. Bản ZIP đã kèm Node.js và FFmpeg.
- Giữ cửa sổ lệnh trong khi dùng. Nếu trình duyệt không tự mở, vào http://127.0.0.1:3765 bằng Chrome hoặc Edge. Đóng cửa sổ lệnh để dừng máy chủ.

## Tạo EXE và biểu tượng Desktop trên Windows 10/11 x64

1. Giải nén đầy đủ Hanzi-Studio-Windows-x64.zip vào thư mục có quyền ghi. Đóng bản Hanzi Studio cũ, kể cả cửa sổ lệnh hoặc biểu tượng trong khay hệ thống.
2. Nhấp đúp **Build-EXE.bat**. File dùng trình biên dịch .NET Framework 4.x của Windows, không cần tải thư viện qua mạng. Khi thấy Done, nhấn phím bất kỳ.
3. Mở **Hanzi Studio** từ Desktop. Lối tắt trỏ đến **Hanzi Studio.exe** trong thư mục vừa giải nén. Nếu di chuyển EXE, hãy tạo lại lối tắt.
4. Có thể chép riêng EXE sang máy Windows x64 khác. Lần đầu mở, ứng dụng giải nén thành phần chạy vào %LOCALAPPDATA%\Hanzi Studio. Bản EXE lưu video trong thư mục output và nhạc, nền trong media tại đây. Nếu chuyển từ bản BAT, chép thư mục media cũ vào đây để dùng lại tệp đã tải lên.
5. Bấm phải biểu tượng núi trong khay hệ thống để mở thư mục video hoặc chọn Thoát. Đóng trang trình duyệt vẫn giữ máy chủ chạy.

## Làm video

1. Dán bài, nhập TXT UTF-8 hoặc chọn Tạo bằng AI. Để dùng Gemini, lấy khóa tại https://aistudio.google.com/api-keys rồi nhập chủ đề, HSK và số chữ mong muốn. Kiểm tra bản nháp trước khi chọn Dùng bài này. Khóa không ghi vào cài đặt. Gói miễn phí có giới hạn theo model và tài khoản. Xem https://ai.google.dev/gemini-api/docs/pricing trước khi dùng. Tránh nhập thông tin riêng tư.
2. Mỗi xuống dòng bắt đầu một dòng mới. Câu dài tự ngắt theo chiều rộng. Bấm vào pinyin để sửa cách đọc của chữ đa âm. Nên chốt nội dung, cỡ chữ và ngắt dòng trước khi sửa pinyin. Thay bài sẽ đặt lại các chỉnh sửa. Lưu TXT lưu nguyên văn chữ Hán.
3. Nền mặc định màu đen. Bấm ô đen để bỏ nền tùy chỉnh. Dấu cộng thêm nền hoặc nhạc. Nên dùng video MP4 H.264 và nhạc MP3, WAV. Nền được cắt giữa cho vừa khung, tắt âm thanh gốc. Nhạc và video tự lặp.
4. Chọn số giây mỗi dòng. Nếu bật giọng đọc, chuyển động tự theo thời lượng giọng hệ thống. Windows cần giọng Mandarin tương thích System.Speech. Nếu danh sách trống, cài giọng tiếng Trung trong cài đặt ngôn ngữ và giọng nói, rồi khởi động lại ứng dụng. Có thể xuất không giọng.
5. Xem trước rồi bấm Xuất MP4. Giữ trang mở đến khi hoàn tất. Video H.264 30 fps nằm trong output. Tối đa 300 dòng và 120 phút mỗi lần xuất.

Trình duyệt lưu bài hiện tại, cài đặt và danh sách tệp trong bộ nhớ cục bộ. Tệp nền và nhạc được chép vào media. Âm thanh tổng hợp trong temp được dọn khi mở lại sau 24 giờ. Không chia sẻ các thư mục này nếu chứa nội dung riêng tư.

## Thành phần Windows

Node.js x64 từ gói npm node-win-x64. FFmpeg 6.0 từ https://github.com/eugeneware/ffmpeg-static/releases/tag/b6.0 (GPL, mã nguồn FFmpeg tại https://ffmpeg.org/releases/ffmpeg-6.0.tar.xz). Các thư viện JavaScript và giấy phép đi kèm nằm trong node_modules.
