## [1.0.4]

### Changed

- Fast Mode toggle moved from Settings panel to hamburger menu for quicker access; applies immediately without requiring "Apply Settings"
- Bet History list now sorted newest-first so the most recent rounds appear at the top

### Fixed

- Bet History was displaying oldest rounds at the top and newest at the bottom, requiring players to scroll down to see their latest activity

## [1.0.3]

### Added

- Hamburger menu (top-right of game panel) with animated bars → X toggle
- Sound toggle and Music toggle in hamburger menu (reuses Settings panel toggle style)
- Fullscreen toggle in hamburger menu
- Game Rules modal — numbered rules list with centered "Rules" tab
- How to Play modal — full sectioned guide (What is Dragon Tower?, Basics & Game Overview, Game Mechanics, Advanced Features, RTP & Max Wins, Responsible Gaming)
- Bet History modal — fetches game history from API and displays Time, Multiplier, and View per round
- Game Result modal — shows Round ID, date, result multiplier, Client Seed, Server Seed with copy buttons, and Verify Game link
- Independent Music toggle: background music volume controlled separately from sound effects

### Changed

- Background music updated to `Dragon Tower V2.m4a`
- Background music volume raised to full scale (was capped at 50%)
- How to Play modal content area is scrollable; header and game pill are fixed

### Fixed

- How to Play modal scroll now only applies below the DRAGON TOWER pill, not the entire panel

## [1.0.2]

### Changed

- Max. Bet input in Settings now clamps immediately on typing; values above the server maximum are replaced instantly instead of only on blur
- Bet input in Place Bet enforces the maximum bet limit while typing, preventing values from exceeding the cap even when the input is already at the maximum

## [1.0.1]

### Added

- Native browser Picture in Picture with full game UI (background, header, live canvas, bet row, Place Bet/Cash Out, bottom navbar)
- PiP dark overlay on main browser while active; returns to normal on exit
- PiP replicates win scale animation (0.8x shrink)
- Hover tooltips on all bottom navbar buttons
- Auto-play resumes automatically after page refresh
- Theater mode persists via sessionStorage across refresh
- Favorite persists to localStorage with active/inactive icon toggle

### Changed

- Bottom navbar icons replaced with image assets (theater.png, PiP.png, fullscreen.png, favorite.png/favorite-red.png)
- Fullscreen now uses native browser Fullscreen API
- Settings panel header fixed at top; only content below scrolls
- Settings panel scrollbar moved to panel edge
- Hidden "Favorite" text label on mobile

### Improved

- Background sound now fades smoothly on win/lose/place bet instead of abrupt volume changes

### Fixed

- PiP draw loop throttled to 30fps to reduce lag in non-test mode
- Reduced aggressive negative canvas margins on mobile to fix tower overlapping at top

## [1.0.0]

- Initial
