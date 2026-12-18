# 4matt

A login-gated site with one game, **Unlock the picture**. Solve a clue by unscrambling its letters. Each word you solve removes some of the locks covering the picture. Players pick levels from a 10-level treasure map, and solved pictures stay unlocked. Progress is saved on each player's device. It works in current iPhone, Android and desktop browsers.

## Build

Needs [Node.js](https://nodejs.org) 20 or newer. There is nothing to install.

    node build.mjs

The finished site is `docs/index.html`. Edit the files in `src/`, not that one.

## Change or add logins

Edit the `users` list in `credentials.json` and build again. Each person can have their own username and password. The first build makes this file for you with a random password; you can also copy `credentials.example.json`. It is ignored by Git, so it never reaches GitHub.

The `SITE_LOGINS` GitHub Actions secret holds a backup of `credentials.json` for use by a future automatic build. GitHub never shows a secret's value again, so keep your own copy too. Update it with:

    gh secret set SITE_LOGINS < credentials.json

## Add pictures and audio for everyone

Put files in these folders and build again:

| Folder | What it does | Files |
| --- | --- | --- |
| `media/pictures` | One level per picture, in file name order, so start names with 01, 02, 03. Without any, the starter pictures are used | JPG, PNG, WebP, GIF, SVG |
| `media/music` | Loops during play (first file only) | MP3, M4A, AAC, WAV |
| `media/win` | Plays when the picture unlocks (first file only) | MP3, M4A, AAC, WAV |

The originals are ignored by Git. Only the encrypted copies in `docs` are committed, so keep your own copies.

Players can also choose a picture and audio under "Pictures and audio" in the game. Those stay on their own device.

## Open one level a day

Levels 1 and 2 can always be played. Levels without a picture say "Coming soon". After adding pictures for level 3 and up, set `DAILY_START` in `src/game.html` to the day level 3 should open. One more level opens each day after that. Change `SEASON` in the same place to lock every picture again for all players.

## Change the colors

Each level has its own color theme. `THEMES` in `src/game.html` lists them in level order, and the colors are at the top of that file.

## Change the words

Edit `src/words.json` (three lists: easy, medium, hard) and build again. Each entry is a word of up to 8 capital letters, the name of a picture clue from `src/icons`, a clue, and an extra hint shown the first time the player taps Hint.

## How the login works

There is no server. The game, pictures and audio are encrypted (AES-256-GCM), with a random key. Each login unlocks its own encrypted copy of that key (PBKDF2, 2,000,000 rounds), and no usernames or passwords are in the page. Anyone can download the locked page and guess passwords offline, so use a long one. Changing or removing a login does not lock copies of older versions, including those in Git history.

The page needs an `https://` address (or `localhost`) to log in.
