# Changelog

## 1.0.1

A new look built for the keyboard, and fixes for capture, clearing, settings and privacy.

- New look: a dense list instead of big cards, so about twice as many items fit. Each item sits on a thin line down the left, the selected one is marked on it, and copying lifts a copy off the item. Light and dark themes, or follow the system, in Settings, Appearance.
- Keyboard: the arrow keys move through the list, Enter copies, Del deletes, Ctrl+D favourites, typing starts a search and Esc clears the search and then hides the window. The keys are shown under the list, and every button shows where the keyboard is.
- Deleting an item or clearing the history can be undone for a few seconds with Undo or Ctrl+Z.
- Clear history and Clear everything work again. Before, clicking them did nothing and Settings stayed open. Both now ask first.
- Text with umlauts, Chinese or Japanese characters or emoji no longer stops capture. Before, copying a longer text like that could make the app stop saving anything until it was restarted.
- Two screenshots of the same screen are both kept. Before, the second one was often thrown away as a duplicate.
- Copied text is kept exactly as copied, including indentation and line breaks at the start and end, so code pastes back correctly.
- Copying an item you already have moves it back to the top instead of leaving it where it was.
- The sidebar counts are the real totals and no longer change when you pick a type or search.
- Search no longer finds random images when you type a few letters, and % and _ are searched as normal characters.
- New items no longer show up in the middle of a search they do not match.
- The whole history can be scrolled and searched, up to the 2 000 items you can keep. Before, only the newest 1 000 were shown.
- Images show a small thumbnail and their size. The full image is only loaded when you copy it, so the list stays fast with many screenshots.
- The shortcut can now be changed: Settings, Shortcut, click the keys and press new ones. If another app already uses them you are told. One press of the shortcut shows the window and the next hides it; before, it could show and hide in one press.
- Start hidden works: the app opens in the tray without showing the window.
- Settings, Behaviour, Hide after copying with Enter: off by default. When it is on, Enter copies and hides the window, while Shift+Enter, double-click and the copy button keep it open.
- Sound on capture was removed. It never did anything.
- Privacy: items that a password manager marks as secret are not saved (KeePassXC and other KDE-aware apps on Linux, the concealed marker on macOS, the exclude markers on Windows). Pause capture is in the tray menu and the sidebar. On Linux and macOS the history folder and file can only be read by you. Your history is still stored as plain text, which Settings and About now say.
- There is one tray icon again instead of two.
- About shows the real version, fits a small window and closes with Esc, like Settings.
- Version 1.0.1.

## 1.0.0

First release.
