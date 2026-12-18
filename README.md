# 4matt

A login-gated site with one game, **Unlock the picture**. Match pairs of locks; each pair you find disappears and uncovers part of the picture beneath. It works in current iPhone, Android and desktop browsers.

## Build

Needs [Node.js](https://nodejs.org) 20 or newer. There is nothing to install.

    node build.mjs

The finished site is `docs/index.html`. Edit the files in `src/`, not that one.

## Change the login

Edit `credentials.json` and build again. The first build makes this file for you with a random password; you can also copy `credentials.example.json`. It is ignored by Git, so it never reaches GitHub.

## Add pictures and audio for everyone

Put files in these folders and build again:

| Folder | What it does | Files |
| --- | --- | --- |
| `media/pictures` | Replaces the starter pictures | JPG, PNG, WebP, GIF, SVG |
| `media/music` | Loops during play (first file only) | MP3, M4A, AAC, WAV |
| `media/win` | Plays when the picture unlocks (first file only) | MP3, M4A, AAC, WAV |

The originals are ignored by Git. Only the encrypted copy inside `docs/index.html` is committed, so keep your own copies.

Players can also choose a picture and audio under "Pictures and audio" in the game. Those stay on their own device.

## How the login works

There is no server. The game, pictures and audio are encrypted (AES-256-GCM), and the username and password are the key (PBKDF2, 600,000 rounds). Anyone can download the locked page and guess passwords offline, so use a long one. There is one shared login. Changing it does not lock copies of older versions, including those in Git history.

The page needs an `https://` address (or `localhost`) to log in.
