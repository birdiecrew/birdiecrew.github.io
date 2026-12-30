/* Cầu Khó Đỡ in two languages. The game's texts are written in Vietnamese; this is what each one says in English.
   Vietnamese is what a new player sees. People's names and the leaderboard's nicknames are names, so they stay. */
(function (root) {
  var EN = {
    'Cầu Khó Đỡ': 'Tough Call', 'VM Badminton | Cầu Khó Đỡ': 'VM Badminton | Tough Call',
    /* the start, and the buttons round the screen */
    'Bạn làm trọng tài. Gọi đúng là ghi điểm!': 'You\'re the umpire. Right calls score!',
    'Chơi': 'Play', '🏅 Bảng xếp hạng': '🏅 Leaderboard', 'Xem lại': 'Replay', 'Âm thanh': 'Sound', 'Nhạc': 'Music', '1,15 m': '1.15 m',
    /* the calls */
    '← Lỗi': '← Fault', 'Hợp lệ →': 'Legal →', '↓ Ngoài': '↓ Out', 'Đánh lại ↑': 'Let ↑', '← Trái': '← Left', 'Phải →': 'Right →',
    'LỖI': 'FAULT', 'HỢP LỆ': 'LEGAL', 'NGOÀI': 'OUT', 'ĐÁNH LẠI': 'LET', 'BÊN TRÁI': 'LEFT', 'BÊN PHẢI': 'RIGHT',
    'NẾU NGỖNG CÓ': 'IF THE GOOSE HAS', 'ĐIỂM': 'POINTS', 'Đứng giao bên nào?': 'Serve from which side?',
    '👀 Xem kỹ…': '👀 Watch closely…', 'Trọng tài gọi gì?': 'Your call, umpire?',
    'Chuẩn! {call}': 'Correct! {call}', '⏱ Hết giờ! Đó là {call}.': '⏱ Time\'s up! It\'s {call}.', 'Trật rồi! Đó là {call}.': 'Wrong! It\'s {call}.', 'Tiếp ➜': 'Next ➜',
    /* the match */
    'Trọng tài {you}, Ngỗng {goose}': 'Umpire {you}, Goose {goose}', 'TRỌNG TÀI': 'UMPIRE', 'NGỖNG': 'GOOSE',
    '🥤 Nghỉ giữa ván': '🥤 Interval', '20 đều! Quả quyết định': '20 all! Next point wins', '{n} đều! Cách 2 mới thắng': '{n} all! Win by 2',
    'BỐC LỬA! 🔥': 'ON FIRE! 🔥', 'LIỀN {n}!': '{n} IN A ROW!', 'ĐẬP!': 'SMASH!', 'BỐP!': 'WHACK!', 'HAY!': 'NICE!', 'QUÁC!': 'HONK!',
    'Á đau!': 'Ouch!', 'Ối!': 'Oof!', 'Lông tui!': 'My feathers!', 'Ăn gian!': 'Cheater!',
    'Gà quá!': 'Rookie!', 'Dễ mà!': 'Too easy!', 'Trả lông đây!': 'Feathers back!', 'Hehe!': 'Hehe!',
    'QUÁÁÁC!!!': 'HOOONK!!!', '⏳…': '⏳…', '📣 Đập đi!!!': '📣 Smash it!!!', 'Chiếp!': 'Cheep!', 'Ơ, cúp điện!': 'Hey, power cut!', 'HLV': 'Coach', 'Ơ, rụng rồi!': 'Oh, it fell apart!', 'Ơ, cầu ai?': 'Hey, whose shuttle?',
    'Ngỗng Tập Sự': 'Rookie Goose', 'Ngỗng Kính Đen': 'Cool Goose', 'Ngỗng Vương': 'Goose King', 'Ngỗng Trùm Cuối': 'Final Boss Goose',
    /* the end, the leaderboard and sharing */
    'Thắng Ngỗng!': 'You beat the Goose!', 'Ngỗng thắng': 'The Goose wins', '{n} điểm': '{n} points',
    '🎉 Kỷ lục mới': '🎉 New record', '🎉 Nhất tuần của bạn': '🎉 Your best this week', '🏆 tuần này: {n}': '🏆 this week: {n}',
    '📣 Khoe điểm': '📣 Share score', '🏅 Bảng': '🏅 Board', '🏅 Lên bảng': '🏅 Join', 'Chơi lại ↻': 'Play again ↻',
    '🏅 Hạng {rank}/{total}': '🏅 Rank {rank}/{total}', '{n} trận': '{n}×', '📡 Chưa gửi được điểm': '📡 Score not sent yet',
    'Chưa có ai. Mở màn đi!': 'Nobody yet. Go first!', 'Điểm cao nhất tuần của mỗi người': 'Everyone\'s best this week',
    '🏅 Tuần {n}': '🏅 Week {n}', 'Lên bảng': 'Join', '▶ Chơi': '▶ Play', '← Về': '← Back', '📡 Chưa mở được bảng': '📡 Board didn\'t open', 'Thử lại ↻': 'Try again ↻',
    'Tên của bạn': 'Your name', 'Cả lớp sẽ thấy tên và điểm': 'The class will see your name and score', '🎲 Tên khác': '🎲 Another', 'Lên bảng ➜': 'Join ➜',
    'Đã chép! Dán vào Zalo': 'Copied! Paste it in Zalo', 'Không chép được': 'Couldn\'t copy',
    '🏸 Cầu Khó Đỡ · Tuần {week} (trận {tries})': '🏸 Tough Call · Week {week} (match {tries})', 'Thắng Ngỗng {score}': 'Beat the Goose {score}', 'Thua Ngỗng {score}': 'Lost to the Goose {score}',
    'Đỡ nổi không?': 'Can you beat that?',
    'Máy này không vẽ được 3D. Thử trình duyệt khác nhé.': 'This device can\'t draw 3D. Try another browser.',
    /* why each acted moment is called as it is */
    'Vợt chạm lưới là lỗi': 'Racket touching the net is a fault', 'Đánh bên mình, vợt theo qua: được': 'Hit on your side, follow through: fine',
    'Đánh cầu bên sân người ta là lỗi': 'Hitting it on their side is a fault', 'Giao cầu phải dưới 1,15 m': 'A serve must be below 1.15 m',
    'Giao dưới 1,15 m là đúng': 'Served below 1.15 m: correct', 'Chạm lưới qua vẫn tính': 'Clips the net and goes over: it counts',
    'Cầu trúng người là lỗi': 'Shuttle hitting you is a fault', 'Đánh 2 lần liên tiếp là lỗi': 'Hitting it twice in a row is a fault',
    'Cú đánh sạch sẽ': 'A clean shot', 'Giao hụt là lỗi': 'A missed serve is a fault', 'Giao cầu không được nhảy': 'No jumping on a serve',
    'Giao cầu mắc lưới là lỗi': 'Serve caught on the net is a fault', 'Giữ cầu trên vợt rồi hất là lỗi': 'Slinging the shuttle is a fault',
    'Cầu phải bay qua trên lưới': 'The shuttle must go over the net', 'Đập cầu chuẩn': 'A good smash', 'Cầu chưa chạm sàn thì còn cứu được': 'Not on the floor yet: still alive',
    'Bỏ nhỏ qua lưới là đúng': 'A net drop is fine', 'Cầu chạm trần nhà là lỗi': 'Hitting the ceiling is a fault', 'Người chạm lưới cũng là lỗi': 'Body touching the net is a fault',
    'Đôi: không được chuyền cho nhau': 'Doubles: no passing to your partner', 'Giao cầu không được đạp vạch': 'No foot on a line when serving',
    'Cố ý hét làm phân tâm là lỗi': 'Shouting to distract is a fault', 'Cố ý múa may làm phân tâm là lỗi': 'Waving to distract is a fault',
    'Chắn vợt sát lưới, cản cú đánh là lỗi': 'Blocking their shot at the net is a fault', 'Thò qua dưới lưới cản đối thủ là lỗi': 'Reaching under to obstruct is a fault',
    'Giơ vợt không chạm, không cản: được': 'Racket up, not in their way: legal',
    'Giơ tay là chưa sẵn sàng: đánh lại': 'Hand up means not ready: a let', 'Giữa pha, cầu đậu trên lưới: đánh lại': 'Stuck on the net mid-rally: a let',
    'Cầu rời đế giữa pha: đánh lại': 'Shuttle breaks mid-rally: a let', 'Cầu sân bên làm phân tâm: đánh lại': 'A stray shuttle distracts: a let',
    'Rút vợt ra sau rồi chần chừ là lỗi': 'Stalling with the racket back is a fault', 'Luật {n}': 'Law {n}', '✏️ Đổi tên': '✏️ Change name', 'Tên cần ít nhất 2 chữ': 'Use at least 2 letters', 'Đổi góc nhìn': 'Change the view', 'Hiệu ứng': 'Effects', '👆 Chạm để bật tiếng': '👆 Tap for sound', '🔥❄️⚡ Bật hiệu ứng?': '🔥❄️⚡ Try effects?', 'Góc tự động': 'Auto view', 'Nhìn từ trên': 'From above', 'Nhìn từ bên sân': 'From the side', 'Rút vợt rồi đẩy ngay: đúng luật': 'Pull back, push at once: legal', 'Nhử khi giao cầu là lỗi': 'Faking on a serve is a fault',
    'Chỉ người nhận mới được đỡ giao cầu': 'Only the receiver may return the serve', 'Giao cầu qua lưới rồi kẹt lại là lỗi': 'A serve trapped in the net is a fault',
    'Trúng vợt mà không bay sang sân kia là lỗi': 'Off your racket but not forward: a fault', 'Chạm cột lưới cũng là lỗi': 'Touching the net post is a fault too',
    'Qua lưới rồi kẹt giữa pha: đánh lại': 'Trapped in the net mid-rally: a let', 'HLV làm đối thủ phân tâm: đánh lại': 'A coach distracts them: a let',
    'Vịt con chạy vào sân: đánh lại': 'A duckling on court: a let', 'Cúp điện giữa pha: đánh lại': 'The lights go out: a let',
    'Cầu chạm sàn rồi mới chạm lưới: không lỗi': 'Net touched after it landed: fine', 'Qua dưới lưới mà không cản ai: được': 'Under the net, bothering nobody: legal',
    'Chạm mép lưới rơi qua vẫn tính': 'Clips the tape and drops over: it counts', 'Đã vung vợt đỡ rồi, giơ tay là muộn': 'You swung at it, so raising a hand is too late',
    /* and each line call, and the serving side */
    'Chạm vạch là trong': 'On the line is in', 'Giao cầu ngắn': 'Short serve', 'Giao đôi: sân ngắn hơn': 'Doubles serve: a shorter court', 'Quá vạch cuối': 'Past the back line',
    'Ngoài biên dọc': 'Outside the side line', 'Đánh đơn: không tính hành lang': 'Singles: the alley is out', 'Giao cầu phải chéo sân': 'A serve goes diagonally',
    'Đánh đôi: tính cả hành lang': 'Doubles: the alley counts', 'Sát lưới vẫn trong': 'Close to the net is still in', 'Trong sân': 'In the court',
    'Điểm chẵn: giao bên phải': 'Even score: serve from the right', 'Điểm lẻ: giao bên trái': 'Odd score: serve from the left'
  };
  var L = { EN: EN, now: 'vi' };
  L.set = function (lang) { L.now = lang === 'en' ? 'en' : 'vi'; return L.now; };
  /* a text as it reads in the language now; {names} are filled from `with_` */
  L.t = function (vi, with_) {
    var s = L.now === 'en' && Object.prototype.hasOwnProperty.call(EN, vi) ? EN[vi] : vi;
    return with_ ? s.replace(/\{(\w+)\}/g, function (all, k) { return k in with_ ? with_[k] : all; }) : s;
  };
  root.PLAYLANG = L;
  if (typeof module !== 'undefined') module.exports = L;
})(typeof window !== 'undefined' ? window : globalThis);
