# Live TV

A small player for Samsung TVs (2018 and later) with channels, movies, series and radio. It signs in to an Xtream-type IPTV account.
The app is in English and Arabic; it starts in the TV's language, and Settings has a switch. Settings also has a dark and a light theme, a 24-hour or 12-hour clock, the weather in a city you choose (from [Open-Meteo](https://open-meteo.com)), the days left in the subscription, a sleep timer, a switch for the channel preview, and a child lock: a PIN to open the app and a time limit.

## Try it on the Mac

- [ ] Run `npm start` (needs ffmpeg the first time, to make a test video)
- [ ] Open http://localhost:5599 and sign in with server `localhost:5599`, username `demo`, password `demo`
- [ ] Use the arrow keys, Enter (OK), Escape (Back), Page Up / Page Down (Channel + / −), Y (yellow button), B (blue button)
- [ ] In the channel list, Right moves to a channel's star. While watching, Enter or Left opens the bar with the star
- [ ] The blue button searches all channels, movies, series or stations
- [ ] The highlighted channel plays in a small window; Enter makes it full screen
- [ ] Channels show what is on now and next, if the provider has a TV guide
- [ ] In a movie with more than one audio or subtitle track, Up opens the choice
- [ ] In a movie or episode, Enter pauses, Left / Right skip, and the app remembers where you stopped.
      Unfinished ones appear under Continue watching on the home page

`npm test` runs the unit tests.

## Skip typing the login with the remote

Copy `app/js/account.example.js` to `app/js/account.local.js` and fill it in. Git ignores that file, but it is
packed into the app, so do not share a `.wgt` built with it.

## Install on the TV

- [ ] In VS Code, install the Tizen extension (`tizen.vscode-tizen-csharp`) and click **Set Up** in its side bar
- [ ] On an Apple Silicon Mac, install Rosetta: `softwareupdate --install-rosetta`
- [ ] On the TV, open Apps > **App Settings**, enter `12345`, turn on Developer Mode, enter the Mac's IP address, restart the TV
- [ ] Open the `app` folder in VS Code; in the Tizen side bar open **Device Manager** and connect to the TV's IP address
- [ ] Open **Certificate Manager**, create a **Samsung** certificate for the TV's DUID and sign in with a Samsung account
- [ ] Choose **Run Project**

After that, `npm run tv -- <TV IP address>` builds, signs and updates the app (certificate profile `tvapp`, or set `PROFILE`).
It keeps the login, favourites and watch positions. **Run Project** and `tz install` remove the app first, which deletes them.

Keep the certificate: updates to the installed app must be signed with the same one.

Guide: https://developer.samsung.com/smarttv/develop/tools/additional-tools/vscode-extension-new.html
