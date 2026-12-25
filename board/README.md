# The leaderboard for Cầu Khó Đỡ

`leaderboard.gs` is a small Google Apps Script that keeps the week's scores.
Without it the game still works; it just shows no board.

## Set it up (once)

1. Signed in to the Google account that should own the board, open https://script.google.com and choose **New project**.
2. Name it `Cầu Khó Đỡ - bảng điểm`, replace the sample code with all of `leaderboard.gs`, then **Save**.
3. **Deploy → New deployment**, type **Web app**. Set **Execute as: Me** and **Who has access: Anyone**, then **Deploy**.
4. Copy the **Web app URL** (it ends in `/exec`) into `B.url` in `assets/play-board.js`, and release the game.

The script asks for no access to your files.

## What it keeps

A made-up nickname, a random number for the phone, and that phone's best score and number of matches each week, for about four weeks.
The board shows one row per browser: the best score, with the number of matches beside it.
No real names, no student data. Anyone who has the web address can read the board and send scores. The script refuses
other names and impossible scores, but someone who reads the code can still send a fake score.

## Look after it

- Remove a score: **Project settings → Script properties**, delete its line (the value shows the nickname).
- Change the script: paste the new code, then **Deploy → Manage deployments → edit → New version**, so the address stays the same.
- Switch the board off: **Deploy → Manage deployments → Archive**.
