# Changelog

## [1.0.7]

### Fixed

- Mobile autobet advanced settings: input fields (On Win, On Loss, Stop Profit, Stop Loss) no longer become unresponsive after dismissing the soft keyboard
- Mobile autobet advanced settings: Reset/Increase mode buttons now respond to taps while a numeric input field is focused
- Autobet "Insufficient balance" toast no longer shows redundant "Auto:" prefix

---

## [1.0.6]

### Fixed

- Cashout race condition: rapid/flooding clicks on Cashout no longer send duplicate API calls causing "INVALID GAME STATE" error

### Improved

- Dragon sprite size reduced by 20px on mobile to prevent overflow above the tower
- Number of Bets arrow buttons moved slightly left so they're not flush against the right edge
- Number of Bets arrow buttons no longer have right-side border radius when value is 0 (infinite)

---

## [1.0.5]

### Improved

- Active green tiles now have a pulsing cyan (#95FFFF) glow effect with smooth transitions (50%–100% opacity)
- Glow renders above neighboring tiles while keeping the active tile on top
- Glow effect respects the animations toggle in settings
- Bet button color updated to #56FF07
- Auto bet pattern tile changed from purple to blue
- Active green tile updated to new green-tile-2 texture
- Lose animation now shows fire and dragon effects same as win
- Background images updated to version 3

### Changed

- Removed money bag emoji from Cash Out button

---

## [1.0.4]

### Improved

- Number of Bets up arrow now dims and disables when max limit (99999) is reached (desktop and mobile)
- Stop Profit and Stop Loss labels and values now use the currency sign from the API instead of hardcoded `$`
- Background music continues playing seamlessly across rounds and tab switches instead of restarting from the beginning

### Fixed

- "Limit reached!" autobet notification text changed to "Limit reached!"

---

## [1.0.3]

### Improved

- Background music now plays automatically on game load (with fallback on first user interaction for browsers that block autoplay)

### Fixed

- WebSocket MessageId 6 handling: properly checks `map` field to distinguish active bet (`map: [...]`) from no active bet (`map: null`)
- No active bet (`map: null`) now correctly clears session and shows default idle state instead of being ignored
- Active bet with map but no tiles selected (`curRow = 0`) now clears session instead of restoring a broken playing state

---

## [1.0.2]

### Improved

- Volume postMessage now supports both string ("60") and decimal (0.6) formats
- How to Play and Rules/Game Info postMessages now support `show` boolean to open/close modals

---

## [1.0.1]

### Improved

- Arrow buttons in auto bet advanced settings now dim and disable when their value cannot decrease further (value is 0):
  - Number of Bets
  - On Win %
  - On Loss %
  - Stop Profit
  - Stop Loss
- Bet increase/decrease arrows dim when bet would exceed max bet, balance, or go below min bet (desktop and mobile)
- Autobet stops with "Limit reached!" notification when on-win/on-loss percentage increase would push bet past max bet limit
- Auto tab canvas scaling now works correctly on desktop when zooming (e.g. 175%)
- Toast notifications now appear inside the game container instead of relative to the viewport
- Font fallback changed to Verdana for wider default glyph width, preventing text clipping (e.g. "Easy" difficulty) before Poppins loads

### Fixed

- Autobet no longer incorrectly triggers "Limit reached!" on the first round before any win/loss has occurred

---

## [1.0.0]
