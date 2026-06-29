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
