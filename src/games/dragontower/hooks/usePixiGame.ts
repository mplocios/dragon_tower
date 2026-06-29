import { useEffect, useRef, useCallback } from 'react';
import * as PIXI from 'pixi.js';
import { Difficulty, GameState, TileContent, TileState } from '../types';
import { useGameStore } from '../store/useGameStore';
import { useSessionStore } from '../../../store/useSessionStore';
import { CW, CH, CH_MOBILE, PAD, PAD_MOBILE, TGAP, RGAP, DIFF, REF_COLS, DESKTOP_SCALE,
  GRID_TOP_RESERVE, TILE_ASPECT_RATIO, TILE_ASPECT_RATIO_MOBILE, GRID_BOTTOM_MARGIN, GRID_LAYER_Y,
  DRAGON_NORMAL_MAX_W, DRAGON_NORMAL_MAX_H, DRAGON_FIRE_MAX_W, DRAGON_FIRE_MAX_H,
  DRAGON_BREATH_AMPLITUDE, DRAGON_BREATH_FREQ, DRAGON_Y_OFFSET, DRAGON_FIRE_Y_OFFSET,
  EGG_SCALE_W, EGG_SCALE_H, EGG_Y_OFFSET, BAD_EGG_SCALE_W, BAD_EGG_SCALE_H,
  BAD_EGG_Y_OFFSET, BAD_EGG_FLOAT_SPEED, BAD_EGG_FLOAT_AMP,
  DRAGON_SPRITE_FRAMES,
  PANEL_PX, PANEL_PY, PANEL_TAB_H, PANEL_TAB_W, PANEL_TAB_Y_OFFSET, PANEL_DIFF_H, PANEL_MID_H, PANEL_BOT_H,
  PANEL_ROW_GAP, PANEL_MID_GAP, PANEL_BOT_GAP, PANEL_Y_OFFSET,
  PANEL_LBL_COLOR, PANEL_GOLD_COLOR, PLAY_R, PLAY_BTN_Y_OFFSET, PLAY_LABEL_FONT, PLAY_AMT_FONT, PLAY_AUTO_FONT, PLAY_COIN_SIZE,
  PANEL_LBL_FONT, PANEL_AMT_FONT, PANEL_INNER_PX, PANEL_CARD_RADIUS, PANEL_CARD_BG,
  PANEL_DIFF_RIGHT, PANEL_DIFF_TEXT_X_OFFSET, PANEL_COIN_SIZE, PANEL_COIN_GAP, PANEL_PROFIT_COIN_X_OFFSET, PANEL_BAL_AMT_RIGHT,
  PANEL_BET_COIN_SIZE, PANEL_BET_COIN_X, PANEL_BET_AMT_X, PANEL_BET_AMT_FONT,
  PANEL_BET_LBL_Y, PANEL_BET_BOT_OFFSET, PANEL_BET_WARN_FONT, PANEL_BET_WARN_X, PANEL_BET_WARN_Y,
  PANEL_ARROW_UP_W, PANEL_ARROW_UP_H, PANEL_ARROW_DOWN_W, PANEL_ARROW_DOWN_H, PANEL_ARROW_RIGHT, PANEL_ARROW_UP_Y, PANEL_ARROW_DOWN_Y,
  PANEL_PROFIT_LBL_Y, PANEL_PROFIT_LBL_SPACING, PANEL_PROFIT_MULT_RIGHT, PANEL_PROFIT_AMT_FONT, PANEL_PROFIT_BOT_OFFSET, PANEL_PROFIT_COIN_GAP,
  PANEL_PROFIT_INNER_PX,
  RESULT_CARD_W, RESULT_CARD_H, RESULT_CARD_RADIUS, RESULT_MULT_FONT_SIZE, RESULT_AMT_FONT_SIZE,
  RESULT_COIN_SIZE, RESULT_DIVIDER_INSET, RESULT_DIVIDER_Y, RESULT_MULT_Y, RESULT_AMT_GAP,
  RESULT_Y_OFFSET, RESULT_POP_SPEED, RESULT_AUTO_DISMISS_MS,
  TOWER_OFFSET_X, TOWER_OFFSET_Y, TOWER_PAD_W, TOWER_PAD_H, TOWER_WIDTH, TOWER_HEIGHT,
  TILE_OFFSET_X, TILE_OFFSET_Y, TILE_WIDTH, TILE_HEIGHT,
  MASK2_W, MASK2_H, MASK2_X, MASK2_Y, MASK2_ALPHA,
  WIN_OVERLAY_CANVAS_SCALE,
  WIN_OVERLAY_CANVAS_OFFSET_X, WIN_OVERLAY_CANVAS_OFFSET_Y,
  WIN_OVERLAY_MOBILE_CANVAS_OFFSET_X, WIN_OVERLAY_MOBILE_CANVAS_OFFSET_Y,
  WIN_PIXI_COLOR_FROM, WIN_PIXI_COLOR_TO,
  WIN_PIXI_MULT_SIZE, WIN_PIXI_AMT_SIZE, WIN_PIXI_COIN_SIZE, WIN_PIXI_ROW_GAP,
  WIN_PIXI_Y, WIN_PIXI_MOBILE_Y, WIN_PIXI_X_OFFSET, WIN_PIXI_MOBILE_X_OFFSET,
  MOBILE_BREAKPOINT,
} from '../constants';

interface TileObj {
  root: PIXI.Container;
  bg: PIXI.Graphics;
  glow: PIXI.Graphics;
  tsprite: PIXI.Container;
  ttex: PIXI.TilingSprite | null;
  icons: PIXI.Container;
  hit: PIXI.Graphics;
  w: number;
  h: number;
  _wiggleOffset: number;
}

interface TileObjRow extends Array<TileObj> {
  _ml?: PIXI.Text;
}

interface UsePixiGameOptions {
  onTileClick: (r: number, c: number) => void;
  onPlayAgain: () => void;
  getState: () => {
    gstate: GameState;
    curRow: number;
    diff: Difficulty;
    revealed: Record<number, Record<number, TileContent>>;
  };
  onBetChange?: (v: number) => void;
  onDiffChange?: (v: Difficulty) => void;
  onPlayAction?: () => void;
  onRandom?: () => void;
  onAutoToggle?: () => void;
}

export function usePixiGame(
  canvasWrapRef: React.RefObject<HTMLDivElement>,
  options: UsePixiGameOptions
) {
  const appRef = useRef<PIXI.Application | null>(null);
  const bgLayerRef = useRef<PIXI.Container | null>(null);
  const gridLayerRef = useRef<PIXI.Container | null>(null);
  const fxLayerRef = useRef<PIXI.Container | null>(null);
  const uiLayerRef = useRef<PIXI.Container | null>(null);
  const tileObjsRef = useRef<TileObjRow[]>([]);
  const particlesRef = useRef<PIXI.Graphics[]>([]);
  const texRef = useRef<Record<string, PIXI.Texture>>({});
  const dragonFramesRef = useRef<PIXI.Texture[]>([]);
  const resultOverlayRef = useRef<PIXI.Container | null>(null);
  const winInfoRef = useRef<PIXI.Container | null>(null);
  const mask2OverlayRef = useRef<PIXI.Sprite | null>(null);
  const resultTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flameBorderLeftRef = useRef<PIXI.Sprite | null>(null);
  const flameBorderRightRef = useRef<PIXI.Sprite | null>(null);
  const topFlameBgRef = useRef<PIXI.Sprite | null>(null);
  const glowTopRef = useRef<PIXI.Graphics | null>(null);
  const glowBottomRef = useRef<PIXI.Graphics | null>(null);
  const checkoutSoundRef = useRef<HTMLAudioElement | null>(null);
  const checkout2SoundRef = useRef<HTMLAudioElement | null>(null);
  const bgSoundRef = useRef<HTMLAudioElement | null>(null);
  const normalBgSoundRef = useRef<HTMLAudioElement | null>(null);
  const loseSoundRef = useRef<HTMLAudioElement | null>(null);
  const brickSoundRef = useRef<HTMLAudioElement | null>(null);
  const eggSoundRef = useRef<HTMLAudioElement | null>(null);
  const placeBetSoundRef = useRef<HTMLAudioElement | null>(null);
  const gameActiveSoundRef = useRef<HTMLAudioElement | null>(null);
  const bgResumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playNormalBgRef = useRef<() => void>(() => {});
  const soundCacheRef = useRef<Record<string, HTMLAudioElement>>({});

  const multDisplayRef = useRef<PIXI.Container | null>(null);
  const multFadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastAnimatedMultRef = useRef<number>(-1);
  const frameRef = useRef(0);
  const dragonBaseScaleRef = useRef(1);
  const dragonBaseYRef = useRef(0);
  const revealedSetRef = useRef<Set<string>>(new Set());
  const tileAnimsRef = useRef<{ root: PIXI.Container; progress: number }[]>([]);
  const activeTickersRef = useRef<Set<(...args: any[]) => void>>(new Set());
  const activeTimeoutsRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  // ── Mobile Panel refs ──
  const panelLayerRef = useRef<PIXI.Container | null>(null);
  const isMobileRef = useRef(typeof window !== 'undefined' && window.innerWidth <= 767);
  const panelTextsRef = useRef<Record<string, any>>({});
  const panelCooldownRef = useRef(false);
  const dragonGlowRef = useRef<PIXI.Graphics | null>(null);
  const stoneBgRef = useRef<PIXI.Container | null>(null);
  const skipBetSyncRef = useRef(false);

  const onTileClickRef = useRef(options.onTileClick);
  const onPlayAgainRef = useRef(options.onPlayAgain);
  const getStateRef = useRef(options.getState);
  const onBetChangeRef = useRef(options.onBetChange);
  const onDiffChangeRef = useRef(options.onDiffChange);
  const onPlayActionRef = useRef(options.onPlayAction);
  const onRandomRef = useRef(options.onRandom);
  const onAutoToggleRef = useRef(options.onAutoToggle);
  const pendingTileRef = useRef<{ r: number; c: number } | null>(null);
  const autoTabActiveRef = useRef(false);
  const reapplyAutoPanelRef = useRef<(() => void) | null>(null);
  const poppinsLoadedRef = useRef(false);
  useEffect(() => { onTileClickRef.current = options.onTileClick; }, [options.onTileClick]);
  useEffect(() => { onPlayAgainRef.current = options.onPlayAgain; }, [options.onPlayAgain]);
  useEffect(() => { getStateRef.current = options.getState; }, [options.getState]);
  useEffect(() => { onBetChangeRef.current = options.onBetChange; }, [options.onBetChange]);
  useEffect(() => { onDiffChangeRef.current = options.onDiffChange; }, [options.onDiffChange]);
  useEffect(() => { onPlayActionRef.current = options.onPlayAction; }, [options.onPlayAction]);
  useEffect(() => { onRandomRef.current = options.onRandom; }, [options.onRandom]);
  useEffect(() => { onAutoToggleRef.current = options.onAutoToggle; }, [options.onAutoToggle]);

  // ─── Helpers ────────────────────────────────────────────────
  const calcLayout = useCallback((diff: Difficulty) => {
    const cfg = DIFF[diff];
    const hPad = isMobileRef.current ? PAD_MOBILE : PAD;
    const fullGridW = CW - hPad * 2;
    // Fixed grid width based on REF_COLS (Medium = 3)
    // When TILE_WIDTH is set, it defines the reference tile width for REF_COLS;
    // other difficulties auto-adjust to fit the same total grid width.
    const refTileW = TILE_WIDTH > 0 ? TILE_WIDTH : (fullGridW - TGAP * (REF_COLS - 1)) / REF_COLS;
    const fixedGridW = REF_COLS * refTileW + (REF_COLS - 1) * TGAP;
    const tileW = (fixedGridW - TGAP * (cfg.cols - 1)) / cfg.cols;
    // Tile height stays constant (based on ref tile size, smaller on mobile)
    const aspectRatio = isMobileRef.current ? TILE_ASPECT_RATIO_MOBILE : TILE_ASPECT_RATIO;
    const maxH = (CH - GRID_TOP_RESERVE - RGAP * (cfg.rows - 1)) / cfg.rows;
    const autoH = Math.min(refTileW * aspectRatio, maxH);
    const tileH = TILE_HEIGHT > 0 ? TILE_HEIGHT : autoH;
    const gridH = cfg.rows * tileH + (cfg.rows - 1) * RGAP;
    const gridY = CH - gridH - GRID_BOTTOM_MARGIN;
    // Center tiles within canvas
    const actualW = cfg.cols * tileW + (cfg.cols - 1) * TGAP;
    const offsetX = (fullGridW - actualW) / 2;
    return { cols: cfg.cols, rows: cfg.rows, tileW, tileH, gridH, gridY, offsetX, hPad };
  }, []);

  const setTileSprite = useCallback((container: PIXI.Container, tex: PIXI.Texture | null, w: number, h: number) => {
    container.removeChildren();
    if (!tex) return;
    const sp = new PIXI.Sprite(tex);
    sp.width = w; sp.height = h; sp.x = 0; sp.y = 0;
    container.addChild(sp);
  }, []);

  const paintBg = useCallback((
    g: PIXI.Graphics,
    ts: PIXI.Container,
    ttex: PIXI.TilingSprite | null,
    w: number,
    h: number,
    state: TileState,
    glowGfx?: PIXI.Graphics
  ) => {
    const TEX = texRef.current;
    g.clear();
    if (glowGfx) { glowGfx.clear(); glowGfx.alpha = 0; glowGfx.label = ''; }
    const R = 6;
    if (state === 'active' || state === 'hover') {
      if (state === 'hover') {
        g.roundRect(-3, -3, w + 6, h + 6, R + 3).fill({ color: 0xbbee00, alpha: 0.2 });
      } else {
        g.roundRect(-2, -2, w + 4, h + 4, R + 2).fill({ color: 0x88cc00, alpha: 0.12 });
      }
      setTileSprite(ts, TEX.tile_green ?? null, w, h);
      if (ts.children[0]) (ts.children[0] as PIXI.Sprite).alpha = state === 'hover' ? 1 : 0.92;
      if (ttex) ttex.alpha = 0;
      if (glowGfx) {
        glowGfx.clear();
      }
    } else if (state === 'idle' || state === 'inactive') {
      setTileSprite(ts, TEX.tile_dark ?? null, w, h);
      if (ttex) ttex.alpha = 0;
    } else if (state === 'egg' || state === 'egg_dim') {
      setTileSprite(ts, TEX.tile_egg ?? null, w, h);
      if (ttex) ttex.alpha = 0;
      if (!TEX.tile_egg) {
        g.roundRect(1, 2, w, h, R).fill({ color: 0x000000, alpha: 0.6 });
        g.roundRect(0, 0, w, h, R).fill({ color: 0x080808 });
        if (state === 'egg') {
          g.roundRect(-2, -2, w + 4, h + 4, R + 2).fill({ color: 0xf0a020, alpha: 0.08 });
          g.roundRect(0, 0, w, h, R).stroke({ width: 2, color: 0xf0a020, alpha: 1 });
        } else {
          g.roundRect(0, 0, w, h, R).stroke({ width: 2, color: 0x222222, alpha: 0.9 });
        }
      }
    } else if (state === 'pattern') {
      g.roundRect(-4, -4, w + 8, h + 8, R + 4).fill({ color: 0xaa44ff, alpha: 0.10 });
      g.roundRect(-2, -2, w + 4, h + 4, R + 2).fill({ color: 0x2266ff, alpha: 0.18 });
      g.roundRect(0, 0, w, h, R).stroke({ width: 1.5, color: 0xaa55ff, alpha: 0.35 });
      setTileSprite(ts, TEX.tile_purple ?? null, w, h);
      if (ttex) ttex.alpha = 0;
    } else if (state === 'bad_egg') {
      setTileSprite(ts, TEX.tile_bad_egg ?? null, w, h);
      if (ttex) ttex.alpha = 0;
      if (!TEX.tile_bad_egg) {
        const DR = 2.56;
        const grad = new PIXI.FillGradient({
          type: 'linear',
          start: { x: 0, y: 0.5 },
          end: { x: 1, y: 0.5 },
          textureSpace: 'local',
          colorStops: [
            { offset: 0, color: '#4C0C0C' },
            { offset: 0.35, color: '#1a0303' },
            { offset: 0.5, color: '#000000' },
            { offset: 0.65, color: '#1a0303' },
            { offset: 1, color: '#4C0C0C' },
          ],
        });
        g.roundRect(0, 0, w, h, DR).fill(grad);
        g.roundRect(0.42, 0.42, w - 0.85, h - 0.85, DR).stroke({ width: 0.85, color: 0x9F1616 });
      }
    }
  }, [setTileSprite]);

  const setIcon = useCallback((tile: TileObj, type: TileContent, animate?: boolean) => {
    const TEX = texRef.current;
    const shouldAnimate = animate && !useGameStore.getState().instantBet;
    tile.icons.removeChildren();
    const { w, h } = tile;
    if (type === 'egg') {
      if (TEX.egg) {
        const sp = new PIXI.Sprite(TEX.egg) as any;
        const sc = Math.min((w * EGG_SCALE_W) / sp.texture.width, (h * EGG_SCALE_H) / sp.texture.height);
        sp.scale.set(sc); sp.anchor.set(0.5); sp.x = w / 2; sp.y = h / 2 + EGG_Y_OFFSET;
        sp.label = 'eggIcon';
        sp._baseY = h / 2 + EGG_Y_OFFSET;
        sp._wiggleOffset = tile._wiggleOffset;
        sp._revealFrame = frameRef.current; // stamp when this egg was revealed
        tile.icons.addChild(sp);
      }
      tile.root.alpha = 1;
      tile.root.zIndex = 5;
      if (shouldAnimate) {
        tile.root.scale.set(0.4);
        tileAnimsRef.current.push({ root: tile.root, progress: 0 });
      }
    } else if (type === 'egg_dim') {
      if (TEX.egg) {
        const sp = new PIXI.Sprite(TEX.egg);
        const sc = Math.min((w * EGG_SCALE_W) / sp.texture.width, (h * EGG_SCALE_H) / sp.texture.height);
        sp.scale.set(sc); sp.anchor.set(0.5); sp.x = w / 2; sp.y = h / 2 + EGG_Y_OFFSET;
        tile.icons.addChild(sp);
      }
      tile.root.alpha = 0.5;
      tile.root.zIndex = 5;
    } else if (type === 'bad_egg') {
      if (TEX.bad_egg) {
        const sp = new PIXI.Sprite(TEX.bad_egg);
        const sc = Math.min((w * BAD_EGG_SCALE_W) / sp.texture.width, (h * BAD_EGG_SCALE_H) / sp.texture.height);
        sp.scale.set(sc); sp.anchor.set(0.5); sp.x = w / 2; sp.y = h / 2 + BAD_EGG_Y_OFFSET;
        tile.icons.addChild(sp);
      }
      tile.root.zIndex = 5;
      tile.root.alpha = 1;
      if (shouldAnimate) {
        tile.root.scale.set(0.4);
        tileAnimsRef.current.push({ root: tile.root, progress: 0 });
      }
    }
  }, []);

  // ─── Stone Background ──────────────────────────────────────
  const buildStoneBackground = useCallback((fx: number, fy: number, fw: number, fh: number) => {
    const gridLayer = gridLayerRef.current;
    if (!gridLayer) return;

    // Remove previous stone background
    if (stoneBgRef.current) {
      gridLayer.removeChild(stoneBgRef.current);
      stoneBgRef.current.destroy({ children: true });
      stoneBgRef.current = null;
    }

    const container = new PIXI.Container();
    const g = new PIXI.Graphics();
    const rng = () => Math.random();

    // Solid dark stone base
    g.rect(fx, fy, fw, fh).fill({ color: 0x141418 });

    // Scattered noise for rough stone texture
    for (let i = 0; i < 1200; i++) {
      const dx = fx + rng() * fw;
      const dy = fy + rng() * fh;
      const bright = rng() > 0.4;
      const shade = bright
        ? 0x1a + Math.floor(rng() * 16)
        : 0x08 + Math.floor(rng() * 8);
      const color = (shade << 16) | (shade << 8) | shade;
      const size = 1 + Math.floor(rng() * 2);
      g.rect(dx, dy, size, size).fill({ color, alpha: 0.15 + rng() * 0.35 });
    }

    // Subtle large blotches for uneven stone surface
    for (let i = 0; i < 30; i++) {
      const bx = fx + rng() * (fw - 40);
      const by = fy + rng() * (fh - 30);
      const bw = 15 + rng() * 40;
      const bh = 10 + rng() * 30;
      const dark = rng() > 0.5;
      const shade = dark ? 0x0a : 0x1c;
      const color = (shade << 16) | (shade << 8) | shade;
      g.rect(bx, by, bw, bh).fill({ color, alpha: 0.06 + rng() * 0.1 });
    }

    container.addChild(g);

    // Clip to frame bounds
    const mask = new PIXI.Graphics();
    mask.rect(fx, fy, fw, fh).fill({ color: 0xffffff });
    container.addChild(mask);
    container.mask = mask;

    container.zIndex = -1;
    gridLayer.addChild(container);
    stoneBgRef.current = container;
  }, []);

  // ─── Draw Frame ─────────────────────────────────────────────
  const drawFrame = useCallback((L: ReturnType<typeof calcLayout>) => {
    const TEX = texRef.current;
    const gridLayer = gridLayerRef.current!;
    const fx = L.hPad - 13, fy = L.gridY - 13;
    const fw = CW - fx - (L.hPad - 13), fh = L.gridH + 26;

    // Tower frame image (dr-tower-v2.png)
    if (TEX.tower_frame) {
      const tf = new PIXI.Sprite(TEX.tower_frame);
      const autoW = fw + TOWER_PAD_W * 2;
      const autoH = fh + TOWER_PAD_H * 2;
      tf.width = TOWER_WIDTH > 0 ? TOWER_WIDTH : autoW;
      tf.height = TOWER_HEIGHT > 0 ? TOWER_HEIGHT : autoH;
      tf.x = fx - TOWER_PAD_W + TOWER_OFFSET_X;
      tf.y = fy - TOWER_PAD_H + TOWER_OFFSET_Y;
      tf.zIndex = -2;
      gridLayer.addChild(tf);
    } else if (TEX.tower_border) {
      const border = new PIXI.Sprite(TEX.tower_border);
      border.width = fw; border.height = fh;
      border.x = fx; border.y = fy;
      gridLayer.addChild(border);
    }

    dragonGlowRef.current = null;
    topFlameBgRef.current = null;
    glowTopRef.current = null;
    glowBottomRef.current = null;
    flameBorderLeftRef.current = null;
    flameBorderRightRef.current = null;
  }, [calcLayout]);

  // ─── Make Tile ──────────────────────────────────────────────
  const makeTile = useCallback((
    r: number, c: number,
    x: number, y: number,
    w: number, h: number
  ): TileObj => {
    const TEX = texRef.current;
    const root = new PIXI.Container(); root.x = x; root.y = y;
    const bg = new PIXI.Graphics(); root.addChild(bg);
    const glow = new PIXI.Graphics(); glow.alpha = 0; glow.x = x; glow.y = y;
    const tsprite = new PIXI.Container(); root.addChild(tsprite);
    let ttex: PIXI.TilingSprite | null = null;
    if (TEX.tile_tex) {
      ttex = new PIXI.TilingSprite({ texture: TEX.tile_tex, width: w, height: h });
      ttex.alpha = 0; root.addChild(ttex);
    }
    const icons = new PIXI.Container(); root.addChild(icons);
    const hit = new PIXI.Graphics();
    hit.roundRect(0, 0, w, h, 6).fill({ color: 0xffffff, alpha: 0.001 });
    hit.eventMode = 'static'; hit.cursor = 'pointer';

    hit.on('pointerdown', () => {
      console.log('[tile pointerdown]', r, c, 'autoTab:', autoTabActiveRef.current);
      const st = getStateRef.current();
      const store = useGameStore.getState();
      // Pattern selection mode: auto tab active, game idle, not running
      if (autoTabActiveRef.current && st.gstate === 'idle' && !store.autoRunning) {
        const pattern = store.autoPattern;
        if (pattern[r] === c) {
          // Deselect this row and all above
          store.setAutoPattern(r, null);
        } else {
          // Can only select if all rows below are already selected
          let canSelect = true;
          for (let below = 0; below < r; below++) {
            if (pattern[below] === null) { canSelect = false; break; }
          }
          if (canSelect) {
            store.setAutoPattern(r, c);
          }
        }
        // Refresh grid to show pattern
        const diff = store.auto.autoDiff || store.diff;
        refreshGrid(diff, st.gstate, st.curRow, st.revealed);
        return;
      }
      onTileClickRef.current(r, c);
    });
    hit.on('pointerover', () => {
      const st = getStateRef.current();
      if (autoTabActiveRef.current) {
        // No hover effect in auto tab
        return;
      }
      if (st.gstate === 'playing' && st.curRow === r && !(st.revealed[r] ?? {})[c]) {
        paintBg(bg, tsprite, ttex, w, h, 'hover', glow);
      }
    });
    hit.on('pointerout', () => {
      const st = getStateRef.current();
      if (autoTabActiveRef.current) {
        // No hover effect in auto tab
        return;
      }
      if (st.gstate === 'playing' && st.curRow === r && !(st.revealed[r] ?? {})[c]) {
        paintBg(bg, tsprite, ttex, w, h, 'active', glow);
      }
    });

    root.addChild(hit);
    paintBg(bg, tsprite, ttex, w, h, 'idle', glow);
    return { root, bg, glow, tsprite, ttex, icons, hit, w, h, _wiggleOffset: Math.random() * Math.PI * 2 };
  }, [paintBg]);

  // ─── Build Grid ─────────────────────────────────────────────
  const buildGrid = useCallback((diff: Difficulty) => {
    const gridLayer = gridLayerRef.current;
    if (!gridLayer) return;
    gridLayer.removeChildren();
    const oldTiles = tileObjsRef.current;
    for (let r = 0; r < oldTiles.length; r++) {
      const row = oldTiles[r];
      if (!row) continue;
      for (let c = 0; c < row.length; c++) {
        if (row[c]?.glow) { row[c].glow.destroy(); }
      }
    }
    tileObjsRef.current = [];
    revealedSetRef.current.clear();
    tileAnimsRef.current = [];

    if (multDisplayRef.current) {
      const uiLayer = uiLayerRef.current;
      if (uiLayer) uiLayer.removeChild(multDisplayRef.current);
      multDisplayRef.current.destroy({ children: true });
      multDisplayRef.current = null;
    }
    lastAnimatedMultRef.current = -1;

    const L = calcLayout(diff);
    drawFrame(L);
    for (let r = 0; r < L.rows; r++) {
      const row: TileObjRow = [];
      const vRow = L.rows - 1 - r;
      const rowY = L.gridY + vRow * (L.tileH + RGAP) + TILE_OFFSET_Y;
      for (let c = 0; c < L.cols; c++) {
        const tileX = L.hPad + L.offsetX + c * (L.tileW + TGAP) + TILE_OFFSET_X;
        const tile = makeTile(r, c, tileX, rowY, L.tileW, L.tileH);
        row[c] = tile;
        gridLayer.addChild(tile.root);
        tile.glow.zIndex = 1;
        gridLayer.addChild(tile.glow);
      }
      const ml = new PIXI.Text({ text: '', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 10, fill: 0x1a3050, fontWeight: '700' } });
      ml.anchor.set(0, 0.5); ml.x = CW - L.hPad + 5; ml.y = rowY + L.tileH / 2;
      gridLayer.addChild(ml);
      row._ml = ml;
      tileObjsRef.current[r] = row;
    }

    // ── Add flame borders to uiLayer (topmost layer, above everything) ──
    const uiL = uiLayerRef.current;
    if (uiL) {
      // Remove old flame borders from uiLayer
      for (let i = uiL.children.length - 1; i >= 0; i--) {
        const ch = uiL.children[i];
        if (ch.label === 'flameBorderLeft' || ch.label === 'flameBorderRight') {
          uiL.removeChild(ch);
          ch.destroy();
        }
      }
      if (flameBorderLeftRef.current) {
        flameBorderLeftRef.current.label = 'flameBorderLeft';
        uiL.addChild(flameBorderLeftRef.current);
      }
      if (flameBorderRightRef.current) {
        flameBorderRightRef.current.label = 'flameBorderRight';
        uiL.addChild(flameBorderRightRef.current);
      }

      // ── Mask Group 2 overlay (frontmost) ─────────────────────
      if (mask2OverlayRef.current) {
        uiL.removeChild(mask2OverlayRef.current);
        mask2OverlayRef.current.destroy();
        mask2OverlayRef.current = null;
      }
      const TEX = texRef.current;
      if (TEX.mask2_overlay) {
        const sp = new PIXI.Sprite(TEX.mask2_overlay);
        sp.label = 'mask2Overlay';
        sp.width = MASK2_W;
        sp.height = MASK2_H;
        sp.x = MASK2_X;
        sp.y = MASK2_Y;
        sp.alpha = MASK2_ALPHA;
        sp.visible = false;
        sp.eventMode = 'none';
        mask2OverlayRef.current = sp;
        uiL.addChild(sp);
      }
    }
  }, [calcLayout, drawFrame, makeTile]);

  // ─── Refresh Grid ────────────────────────────────────────────
  const refreshGrid = useCallback((
    diff: Difficulty,
    gstate: GameState,
    curRow: number,
    revealed: Record<number, Record<number, TileContent>>
  ) => {
    const tileObjs = tileObjsRef.current;
    for (let r = 0; r < tileObjs.length; r++) {
      if (!tileObjs[r]) continue;
      const isCur = gstate === 'playing' && r === curRow;
      const isPast = gstate === 'playing' && r < curRow;
      const revRow = revealed[r] ?? {};
      const ml = tileObjs[r]._ml;
      if (ml) {
        ml.visible = false;
      }
      for (let c = 0; c < tileObjs[r].length; c++) {
        const tile = tileObjs[r][c];
        if (!tile) continue;
        const rv = revRow[c] ?? null;
        const pattern = useGameStore.getState().autoPattern;
        const isPatternTile = autoTabActiveRef.current && gstate !== 'ended' && pattern[r] === c && !rv;
        const pending = pendingTileRef.current;
        const isPending = pending !== null && pending.r === r && pending.c === c && !rv;
        const isAutoRunning = useGameStore.getState().autoRunning;
        let state: TileState = rv
          ? (rv as TileState)
          : isPending
          ? 'hover'
          : isPatternTile
          ? 'pattern'
          : gstate === 'idle'
          ? 'idle'
          : isCur && !isAutoRunning && !autoTabActiveRef.current
          ? 'active'
          : isPast
          ? 'idle'
          : 'inactive';
        paintBg(tile.bg, tile.tsprite, tile.ttex, tile.w, tile.h, state, tile.glow);
        tile.root.zIndex = (state === 'active' || state === 'hover') ? 2 : 0;
        // In pattern mode, all tiles should be clickable for selection
        const patternClickable = autoTabActiveRef.current && gstate === 'idle' && !isAutoRunning && !rv;
        if (r === 0 && c === 0) console.log('[tile0,0]', { autoTab: autoTabActiveRef.current, gstate, isAutoRunning, rv, patternClickable }, new Error().stack?.split('\n')[2]?.trim());
        const locked = useGameStore.getState().playLock;
        const clickable = patternClickable || (gstate === 'playing' && isCur && !rv && !locked && !isAutoRunning);
        tile.hit.eventMode = clickable ? 'static' : 'none';
        tile.hit.cursor = clickable ? 'pointer' : 'default';
        if (rv) {
          const key = `${r},${c}`;
          const isNew = !revealedSetRef.current.has(key);
          if (isNew) revealedSetRef.current.add(key);
          setIcon(tile, rv, isNew);
        }
        else {
          tile.icons.removeChildren();
          tile.root.alpha = 1;
          tile.root.scale.set(1);
          if (tile.ttex) tile.ttex.alpha = 0;
        }
      }
    }

    // ── Multiplier display ──────────────────────────────────────
    const uiLayer = uiLayerRef.current;
    if (uiLayer) {
      if (gstate === 'playing' && curRow > 0) {
        const mult = useGameStore.getState().curMult;
        if (!multDisplayRef.current) {
          const container = new PIXI.Container();

          // 3-D shadow layer — offset below-right
          const shadow = new PIXI.Text({
            text: `${mult.toFixed(2)}x`,
            style: {
              fontFamily: 'Poppins, Verdana, sans-serif',
              fontSize: 54,
              fontWeight: '900',
              fill: 0x072a14,
            },
          });
          shadow.anchor.set(0.5);
          shadow.x = 4; shadow.y = 6;
          container.addChild(shadow);

          // Mid depth layer
          const mid = new PIXI.Text({
            text: `${mult.toFixed(2)}x`,
            style: {
              fontFamily: 'Poppins, Verdana, sans-serif',
              fontSize: 54,
              fontWeight: '900',
              fill: 0x0f7040,
            },
          });
          mid.anchor.set(0.5);
          mid.x = 2; mid.y = 3;
          container.addChild(mid);

          // Main text — bright green with dark stroke
          const text = new PIXI.Text({
            text: `${mult.toFixed(2)}x`,
            style: {
              fontFamily: 'Poppins, Verdana, sans-serif',
              fontSize: 54,
              fontWeight: '900',
              fill: 0x3de88a,
              stroke: { color: 0x0a4a28, width: 4 },
            },
          });
          text.anchor.set(0.5);
          container.addChild(text);

          const L = calcLayout(diff);
          container.x = CW / 2;
          container.y = L.gridY + TILE_OFFSET_Y + (L.rows - 1) * (L.tileH + RGAP) * 0.15;
          uiLayer.addChild(container);
          multDisplayRef.current = container;
        }
        // children: 0=shadow, 1=mid, 2=mainText
        const multStr = `${mult.toFixed(2)}x`;
        (multDisplayRef.current.children[0] as PIXI.Text).text = multStr;
        (multDisplayRef.current.children[1] as PIXI.Text).text = multStr;
        (multDisplayRef.current.children[2] as PIXI.Text).text = multStr;

        multDisplayRef.current.visible = true;

        if (mult !== lastAnimatedMultRef.current) {
          lastAnimatedMultRef.current = mult;
          const animsOn = useGameStore.getState().animations;

          if (!animsOn) {
            multDisplayRef.current.alpha = 0.95;
            multDisplayRef.current.scale.set(1);
          } else {
          multDisplayRef.current.alpha = 0;
          multDisplayRef.current.scale.set(0.3);

          // Pop-in animation: scale 0.3→1.2 (overshoot) → 1.0 with alpha fade-in
          const popTarget = multDisplayRef.current;
          let popFrame = 0;
          const POP_TOTAL = 20;
          const popTicker = () => {
            popFrame++;
            const t = Math.min(popFrame / POP_TOTAL, 1);
            const s = t < 0.65
              ? 0.3 + (t / 0.65) * 0.95
              : 1.25 - ((t - 0.65) / 0.35) * 0.25;
            popTarget.scale.set(s);
            popTarget.alpha = Math.min(t * 2, 0.95);
            if (popFrame >= POP_TOTAL) {
              popTarget.scale.set(1);
              popTarget.alpha = 0.95;
              appRef.current?.ticker.remove(popTicker);
              activeTickersRef.current.delete(popTicker);
            }
          };
          appRef.current?.ticker.add(popTicker);
          activeTickersRef.current.add(popTicker);
          } // end animsOn

          // Auto-fade after 3 seconds
          if (multFadeTimerRef.current) clearTimeout(multFadeTimerRef.current);
          const fadeTarget = multDisplayRef.current;
          multFadeTimerRef.current = setTimeout(() => {
            multFadeTimerRef.current = null;
            if (!fadeTarget || !fadeTarget.visible) return;
            const fadeTicker = () => {
              fadeTarget.alpha -= 0.03;
              if (fadeTarget.alpha <= 0) {
                fadeTarget.visible = false;
                fadeTarget.alpha = 0;
                appRef.current?.ticker.remove(fadeTicker);
                activeTickersRef.current.delete(fadeTicker);
              }
            };
            appRef.current?.ticker.add(fadeTicker);
            activeTickersRef.current.add(fadeTicker);
          }, 3000);
          activeTimeoutsRef.current.add(multFadeTimerRef.current);
        }
      } else {
        if (multDisplayRef.current) {
          multDisplayRef.current.visible = false;
        }
      }
    }
  }, [paintBg, setIcon, calcLayout]);

  // ─── Result Overlay ──────────────────────────────────────────
  const showResultOverlay = useCallback((type: 'win' | 'lose', mult: number, amount: number) => {
    if (useGameStore.getState().autoRunning && type === 'lose') return;
    const uiLayer = uiLayerRef.current;
    if (!uiLayer) return;

    if (multDisplayRef.current) multDisplayRef.current.visible = false;

    if (resultOverlayRef.current) {
      uiLayer.removeChild(resultOverlayRef.current);
      resultOverlayRef.current.destroy({ children: true });
      resultOverlayRef.current = null;
    }

    const TEX = texRef.current;
    const container = new PIXI.Container();

    const cardW = RESULT_CARD_W;
    const cardH = RESULT_CARD_H;
    const cardX = (CW - cardW) / 2;
    const cardY = (CH - cardH) / 2 + RESULT_Y_OFFSET;

    const bgTex = type === 'win' ? TEX.result_bg_win : TEX.result_bg_lose;
    if (bgTex) {
      const bg = new PIXI.Sprite(bgTex);
      bg.width = cardW; bg.height = cardH;
      bg.x = cardX; bg.y = cardY;
      container.addChild(bg);
    } else {
      const card = new PIXI.Graphics();
      card.roundRect(cardX, cardY, cardW, cardH, RESULT_CARD_RADIUS).fill({ color: 0x0d1828 });
      container.addChild(card);
    }

    const multText = new PIXI.Text({
      text: `${mult.toFixed(2)}x`,
      style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: RESULT_MULT_FONT_SIZE, fontWeight: '900', fill: type === 'win' ? 0xe89010 : 0xcc3333 },
    });
    multText.anchor.set(0.5, 0.5);
    multText.x = CW / 2; multText.y = cardY + cardH * RESULT_MULT_Y;
    container.addChild(multText);

    const divY = cardY + cardH * RESULT_DIVIDER_Y;
    const div = new PIXI.Graphics();
    div.moveTo(cardX + RESULT_DIVIDER_INSET, divY).lineTo(cardX + cardW - RESULT_DIVIDER_INSET, divY).stroke({ width: 1, color: 0xb47810, alpha: 0.35 });
    container.addChild(div);

    const amtText = new PIXI.Text({
      text: `${type === 'lose' ? '0.00' : amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: RESULT_AMT_FONT_SIZE, fontWeight: '600', fill: 0xb0b8c4 },
    });
    amtText.anchor.set(0.5, 0);
    amtText.x = CW / 2 - 10; amtText.y = divY + RESULT_AMT_GAP;
    container.addChild(amtText);

    if (TEX.gcoin) {
      const coin = new PIXI.Sprite(TEX.gcoin);
      coin.width = RESULT_COIN_SIZE; coin.height = RESULT_COIN_SIZE;
      coin.anchor.set(0.5);
      coin.x = amtText.x + amtText.width / 2 + 12;
      coin.y = amtText.y + amtText.height / 2;
      container.addChild(coin);
    }

    // Set pivot to center so scale animation pops from middle
    container.pivot.set(CW / 2, CH / 2);
    container.x = CW / 2;
    container.y = CH / 2;
    container.scale.set(0);
    container.alpha = 0;

    uiLayer.addChild(container);
    resultOverlayRef.current = container;

    // Pop-out animation from center
    let t = 0;
    const popTicker = () => {
      t += RESULT_POP_SPEED;
      if (t >= 1) {
        container.scale.set(1);
        container.alpha = 1;
        appRef.current?.ticker.remove(popTicker);
        activeTickersRef.current.delete(popTicker);
        return;
      }
      const ease = t < 0.5
        ? (t / 0.5) * 1.06
        : 1.06 - 0.06 * ((t - 0.5) / 0.5);
      const s = Math.min(ease, 1.04);
      container.scale.set(s);
      container.alpha = Math.min(1, t * 3);
    };
    appRef.current?.ticker.add(popTicker);
    activeTickersRef.current.add(popTicker);

    if (resultTimerRef.current) clearTimeout(resultTimerRef.current);
    const isAuto = useGameStore.getState().autoRunning;
    const tid = setTimeout(() => {
      resultTimerRef.current = null;
      activeTimeoutsRef.current.delete(tid);
      if (!isAuto) onPlayAgainRef.current();
    }, isAuto ? 3000 : RESULT_AUTO_DISMISS_MS);
    resultTimerRef.current = tid;
    activeTimeoutsRef.current.add(tid);
  }, []);

  const hideResultOverlay = useCallback(() => {
    const uiLayer = uiLayerRef.current;
    if (!uiLayer || !resultOverlayRef.current) return;
    uiLayer.removeChild(resultOverlayRef.current);
    resultOverlayRef.current.destroy({ children: true });
    resultOverlayRef.current = null;

    if (resultTimerRef.current) {
      clearTimeout(resultTimerRef.current);
      resultTimerRef.current = null;
    }
  }, []);

  // ─── Reset All Animation State ─────────────────────────────
  const resetAnimationState = useCallback(() => {
    const app = appRef.current;
    if (!app) return;

    // Remove all tracked ticker callbacks
    activeTickersRef.current.forEach((fn) => app.ticker.remove(fn));
    activeTickersRef.current.clear();

    // Clear all tracked timeouts
    activeTimeoutsRef.current.forEach((id) => clearTimeout(id));
    activeTimeoutsRef.current.clear();

    // Reset stage position (in case screenShake was interrupted)
    app.stage.x = 0;
    app.stage.y = 0;

    // Clear all particles
    const fxLayer = fxLayerRef.current;
    if (fxLayer) {
      const particles = particlesRef.current;
      for (let i = particles.length - 1; i >= 0; i--) {
        fxLayer.removeChild(particles[i]);
        particles[i].destroy();
      }
      particlesRef.current = [];
      // Remove any leftover flash overlays etc
      fxLayer.removeChildren();
    }

    // Clear tile entrance animations
    tileAnimsRef.current = [];

    // Hide result overlay
    hideResultOverlay();
  }, [hideResultOverlay]);

  // ─── Particles ───────────────────────────────────────────────
  const spawnFX = useCallback((
    r: number, c: number,
    type: 'fire' | 'sparkle',
    diff: Difficulty
  ) => {
    if (!useGameStore.getState().animations) return;
    const fxLayer = fxLayerRef.current;
    if (!fxLayer) return;
    const L = calcLayout(diff);
    const cx = L.hPad + L.offsetX + c * (L.tileW + TGAP) + L.tileW / 2;
    const cy = L.gridY + (L.rows - 1 - r) * (L.tileH + RGAP) + L.tileH / 2 + TILE_OFFSET_Y;
    const pal = type === 'fire'
      ? [0xff2200, 0xff5500, 0xff8800, 0xffbb00]
      : [0x20ff60, 0x14ff50, 0x88ffb8, 0x40ff80];
    const count = type === 'fire' ? 38 : 22;
    for (let i = 0; i < count; i++) {
      const pg = new PIXI.Graphics() as PIXI.Graphics & {
        _life: number; _decay: number; _vx: number; _vy: number;
      };
      pg.circle(0, 0, 2 + Math.random() * (type === 'fire' ? 7 : 4)).fill({ color: pal[i % pal.length], alpha: 0.94 });
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * (type === 'fire' ? Math.PI * 1.7 : Math.PI);
      const spd = (type === 'fire' ? 2.4 : 1.5) + Math.random() * 3.8;
      pg.x = cx + (Math.random() - 0.5) * 32;
      pg.y = cy + (Math.random() - 0.5) * 22;
      pg._vx = Math.cos(angle) * spd;
      pg._vy = Math.sin(angle) * spd;
      pg._life = 1; pg._decay = 0.014 + Math.random() * 0.026;
      fxLayer.addChild(pg);
      particlesRef.current.push(pg);
    }
  }, [calcLayout]);

  // ─── Win Celebration ────────────────────────────────────────
  const spawnWinCelebration = useCallback((diff: Difficulty) => {
    if (!useGameStore.getState().animations) return;
    const fxLayer = fxLayerRef.current;
    if (!fxLayer) return;
    const L = calcLayout(diff);
    const sparkleColors = [0xffffff, 0xfffde7, 0xfff9c4, 0xffd700, 0x80d8ff, 0xffb800];
    const goldColors = [0xffd700, 0xffb800, 0xffa000, 0xffe44d];

    const addP = (x: number, y: number, vx: number, vy: number, col: number, size: number, alpha: number, decay: number) => {
      const pg = new PIXI.Graphics() as any;
      pg.circle(0, 0, size).fill({ color: col, alpha });
      pg.x = x; pg.y = y; pg._vx = vx; pg._vy = vy;
      pg._life = 1; pg._decay = decay;
      fxLayer.addChild(pg);
      particlesRef.current.push(pg);
    };

    // Helper: spawn a firework ring burst at (bx, by)
    const fireworkBurst = (bx: number, by: number, count: number, speed: number, colors: number[]) => {
      for (let i = 0; i < count; i++) {
        const col = colors[Math.floor(Math.random() * colors.length)];
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
        const spd = speed + Math.random() * 2;
        addP(bx, by, Math.cos(angle) * spd, Math.sin(angle) * spd,
          col, 2 + Math.random() * 3, 1, 0.01 + Math.random() * 0.012);
      }
      // Inner glow ring — smaller, brighter
      for (let i = 0; i < Math.floor(count * 0.5); i++) {
        const col = 0xffffff;
        const angle = (i / (count * 0.5)) * Math.PI * 2;
        const spd = speed * 0.5 + Math.random();
        addP(bx, by, Math.cos(angle) * spd, Math.sin(angle) * spd,
          col, 1 + Math.random() * 2, 1, 0.015 + Math.random() * 0.01);
      }
    };

    // ── WAVE 1: 5 firework bursts at staggered positions ──
    const positions = [
      { x: CW * 0.5, y: L.gridY + L.gridH * 0.15 },
      { x: CW * 0.2, y: L.gridY + L.gridH * 0.3 },
      { x: CW * 0.8, y: L.gridY + L.gridH * 0.3 },
      { x: CW * 0.35, y: L.gridY + L.gridH * 0.55 },
      { x: CW * 0.65, y: L.gridY + L.gridH * 0.55 },
    ];
    positions.forEach((p) => fireworkBurst(p.x, p.y, 24, 3.5, sparkleColors));

    // ── WAVE 2: Delayed secondary fireworks (300ms) ──
    const w2 = setTimeout(() => {
      activeTimeoutsRef.current.delete(w2);
      if (!fxLayerRef.current) return;
      const pos2 = [
        { x: CW * 0.15, y: L.gridY + L.gridH * 0.15 },
        { x: CW * 0.85, y: L.gridY + L.gridH * 0.15 },
        { x: CW * 0.5, y: L.gridY + L.gridH * 0.45 },
      ];
      pos2.forEach((p) => fireworkBurst(p.x, p.y, 30, 4, goldColors));
    }, 300);
    activeTimeoutsRef.current.add(w2);

    // ── WAVE 3: Final grand fireworks (650ms) ──
    const w3 = setTimeout(() => {
      activeTimeoutsRef.current.delete(w3);
      if (!fxLayerRef.current) return;
      const pos3 = [
        { x: CW * 0.3, y: L.gridY + L.gridH * 0.1 },
        { x: CW * 0.7, y: L.gridY + L.gridH * 0.1 },
        { x: CW * 0.5, y: L.gridY + L.gridH * 0.35 },
        { x: CW * 0.2, y: L.gridY + L.gridH * 0.6 },
        { x: CW * 0.8, y: L.gridY + L.gridH * 0.6 },
      ];
      pos3.forEach((p) => fireworkBurst(p.x, p.y, 28, 4.5, [...sparkleColors, ...goldColors]));
    }, 650);
    activeTimeoutsRef.current.add(w3);

    // Screen flash effect — brief golden overlay
    const flash = new PIXI.Graphics();
    flash.rect(0, 0, CW, CH).fill({ color: 0xffd700, alpha: 0.15 });
    fxLayer.addChild(flash);
    let flashLife = 1;
    const flashTicker = () => {
      flashLife -= 0.04;
      if (flashLife <= 0) {
        fxLayer.removeChild(flash);
        flash.destroy();
        appRef.current?.ticker.remove(flashTicker);
        activeTickersRef.current.delete(flashTicker);
        return;
      }
      flash.alpha = flashLife * 0.15;
    };
    appRef.current?.ticker.add(flashTicker);
    activeTickersRef.current.add(flashTicker);
  }, [calcLayout]);

  // ─── Lose Fire Explosion ────────────────────────────────────
  const spawnLoseExplosion = useCallback((r: number, c: number, diff: Difficulty) => {
    if (!useGameStore.getState().animations) return;
    const fxLayer = fxLayerRef.current;
    if (!fxLayer) return;
    const L = calcLayout(diff);
    const cx = L.hPad + L.offsetX + c * (L.tileW + TGAP) + L.tileW / 2;
    const cy = L.gridY + (L.rows - 1 - r) * (L.tileH + RGAP) + L.tileH / 2 + TILE_OFFSET_Y;
    const fireColors = [0xff0000, 0xff2200, 0xff4400, 0xff6600, 0xff8800, 0xcc0000];
    const addP = (x: number, y: number, vx: number, vy: number, col: number, size: number, alpha: number, decay: number) => {
      const pg = new PIXI.Graphics() as any;
      pg.circle(0, 0, size).fill({ color: col, alpha });
      pg.x = x; pg.y = y; pg._vx = vx; pg._vy = vy;
      pg._life = 1; pg._decay = decay;
      fxLayer.addChild(pg);
      particlesRef.current.push(pg);
    };

    // Small red burst — tight ring
    for (let i = 0; i < 14; i++) {
      const col = fireColors[Math.floor(Math.random() * fireColors.length)];
      const angle = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      const spd = 1 + Math.random() * 2.5;
      addP(cx, cy, Math.cos(angle) * spd, Math.sin(angle) * spd - 0.5,
        col, 1.5 + Math.random() * 2, 0.9, 0.02 + Math.random() * 0.03);
    }

    // Red screen flash
    const flash = new PIXI.Graphics();
    flash.rect(0, 0, CW, CH).fill({ color: 0xff0000, alpha: 0.15 });
    fxLayer.addChild(flash);
    let flashLife = 1;
    const flashTicker = () => {
      flashLife -= 0.05;
      if (flashLife <= 0) {
        fxLayer.removeChild(flash);
        flash.destroy();
        appRef.current?.ticker.remove(flashTicker);
        activeTickersRef.current.delete(flashTicker);
        return;
      }
      flash.alpha = flashLife * 0.15;
    };
    appRef.current?.ticker.add(flashTicker);
    activeTickersRef.current.add(flashTicker);

    // Delayed secondary explosion
    const secId = setTimeout(() => {
      activeTimeoutsRef.current.delete(secId);
      if (!fxLayerRef.current) return;
      for (let i = 0; i < 8; i++) {
        const col = fireColors[Math.floor(Math.random() * fireColors.length)];
        const angle = Math.random() * Math.PI * 2;
        const spd = 0.8 + Math.random() * 1.8;
        addP(cx, cy, Math.cos(angle) * spd, Math.sin(angle) * spd - 0.3,
          col, 1 + Math.random() * 2, 0.75, 0.025 + Math.random() * 0.02);
      }
    }, 200);
    activeTimeoutsRef.current.add(secId);
  }, [calcLayout]);

  // ─── Screen Shake ───────────────────────────────────────────
  const screenShake = useCallback(() => {
    if (!useGameStore.getState().animations) return;
    const app = appRef.current;
    if (!app) return;
    const stage = app.stage;
    const origX = stage.x;
    const origY = stage.y;
    let frame = 0;
    const maxFrames = 16;
    const intensity = 10;

    const shakeHandler = () => {
      frame++;
      if (frame >= maxFrames) {
        stage.x = origX;
        stage.y = origY;
        app.ticker.remove(shakeHandler);
        activeTickersRef.current.delete(shakeHandler);
        return;
      }
      const decay = 1 - frame / maxFrames;
      stage.x = origX + (Math.random() - 0.5) * intensity * decay * 2;
      stage.y = origY + (Math.random() - 0.5) * intensity * decay * 2;
    };
    app.ticker.add(shakeHandler);
    activeTickersRef.current.add(shakeHandler);
  }, []);

  // ─── Swap Dragon Sprite ─────────────────────────────────────
  const swapDragonSprite = useCallback((win: boolean) => {
    const TEX = texRef.current;
    const gridLayer = gridLayerRef.current;
    if (!gridLayer) return;
    const tex = win
      ? (TEX.dragon_fire ?? TEX.dragon_normal ?? TEX.dragon_small)
      : (TEX.dragon_normal ?? TEX.dragon_small);
    if (!tex) return;
    for (let i = 0; i < gridLayer.children.length; i++) {
      const ch = gridLayer.children[i];
      if (ch.label === 'wallDragon') {
        (ch as PIXI.Sprite).texture = tex;
        const mob = isMobileRef.current;
        const sc = win
          ? Math.min((DRAGON_FIRE_MAX_W - (mob ? 20 : 0)) / tex.width, (DRAGON_FIRE_MAX_H - (mob ? 20 : 0)) / tex.height)
          : Math.min((DRAGON_NORMAL_MAX_W - (mob ? 20 : 0)) / tex.width, (DRAGON_NORMAL_MAX_H - (mob ? 20 : 0)) / tex.height);
        ch.scale.set(sc);
        ch.y = dragonBaseYRef.current + (win ? DRAGON_FIRE_Y_OFFSET : DRAGON_Y_OFFSET);
        dragonBaseScaleRef.current = sc;
        break;
      }
    }
  }, []);

  // ─── Show/Hide Flame Effects ────────────────────────────────
  // ─── Sound Preloading ──────────────────────────────────────
  const SOUND_BASE = import.meta.env.BASE_URL + 'assets/dragontower/sounds';
  const SOUND_FILES = [
    'fsound-checkout-3.wav',
    'fsound-checkout-2.wav',
    'fbgsound-v3.wav',
    'lose-fsound-egg-v6.wav',
    'bad-egg-fail-2.wav',
    'win-egg-v5.wav',
    'place-bet.wav',
  ];

  const preloadSounds = useCallback(() => {
    const cache = soundCacheRef.current;
    SOUND_FILES.forEach((file) => {
      if (cache[file]) return;
      const audio = new Audio(`${SOUND_BASE}/${file}`);
      audio.preload = 'auto';
      audio.load();
      cache[file] = audio;
    });
  }, []);

  const playSound = useCallback((file: string, opts?: { loop?: boolean; volume?: number }): HTMLAudioElement => {
    const cache = soundCacheRef.current;
    const src = cache[file];
    const audio = src ? src.cloneNode(true) as HTMLAudioElement : new Audio(`${SOUND_BASE}/${file}`);
    audio.loop = opts?.loop ?? false;
    const globalVol = useGameStore.getState().volume / 100;
    audio.volume = (opts?.volume ?? 0.8) * globalVol;
    audio.play().catch(() => {});
    return audio;
  }, []);

  const updateAllSoundVolumes = useCallback((vol: number) => {
    const scale = vol / 100;
    // normalBgSoundRef is controlled independently by the Music toggle, not by volume
    const refs = [
      checkoutSoundRef,
      bgSoundRef,
      loseSoundRef,
      brickSoundRef,
      eggSoundRef,
      gameActiveSoundRef,
    ];
    refs.forEach((ref) => {
      if (ref.current) {
        ref.current.volume = Math.min(1, 0.8 * scale);
      }
    });
  }, []);

  const showFlameEffects = useCallback((show: boolean, winOnly?: boolean) => {
    const animEnabled = useGameStore.getState().animations;
    const left = flameBorderLeftRef.current;
    const right = flameBorderRightRef.current;
    const topFlame = topFlameBgRef.current;
    const gTop = glowTopRef.current;
    const gBottom = glowBottomRef.current;
    // Hide all visual flame/glow effects when animations disabled
    const showVisual = show && animEnabled;
    if (left) { left.visible = showVisual; left.alpha = showVisual ? 0.8 : 0; }
    if (right) { right.visible = showVisual; right.alpha = showVisual ? 0.8 : 0; }
    if (topFlame) { topFlame.visible = showVisual && !!winOnly; topFlame.alpha = (showVisual && !!winOnly) ? 0.7 : 0; }
    if (gTop) { gTop.visible = showVisual; gTop.alpha = showVisual ? 0.8 : 0; }
    if (gBottom) { gBottom.visible = showVisual; gBottom.alpha = showVisual ? 0.8 : 0; }
    // Mask overlay: only visible on win/payout
    if (mask2OverlayRef.current) mask2OverlayRef.current.visible = !!(show && winOnly);
    // Dragon glow: hide on win (flame effects take over), show on normal/lose
    const dGlow = dragonGlowRef.current;
    if (dGlow) { dGlow.visible = !show; }

    // ── Sound effects ──
    if (show) {
      if (checkoutSoundRef.current) { checkoutSoundRef.current.pause(); checkoutSoundRef.current = null; }
      if (checkout2SoundRef.current) { checkout2SoundRef.current.pause(); checkout2SoundRef.current = null; }
      if (bgSoundRef.current) { bgSoundRef.current.pause(); bgSoundRef.current = null; }

      if (winOnly) {
        const winCanvas = appRef.current?.canvas as HTMLCanvasElement | null;
        if (winCanvas) {
          const isMob = window.innerWidth <= MOBILE_BREAKPOINT;
          const cox = isMob ? WIN_OVERLAY_MOBILE_CANVAS_OFFSET_X : WIN_OVERLAY_CANVAS_OFFSET_X;
          const coy = isMob ? WIN_OVERLAY_MOBILE_CANVAS_OFFSET_Y : WIN_OVERLAY_CANVAS_OFFSET_Y;
          winCanvas.style.transform = `translate(${cox}px, ${coy}px) scale(${WIN_OVERLAY_CANVAS_SCALE})`;
          winCanvas.style.transformOrigin = 'top center';
        }

        // ── PixiJS win info overlay ──
        const uiLayer = uiLayerRef.current;
        if (uiLayer) {
          if (winInfoRef.current) {
            uiLayer.removeChild(winInfoRef.current);
            winInfoRef.current.destroy({ children: true });
            winInfoRef.current = null;
          }
          const isMob = window.innerWidth <= MOBILE_BREAKPOINT;
          const s = useGameStore.getState();
          const mult = s.curMult;
          const amount = s.curWin;
          const yPos = isMob ? WIN_PIXI_MOBILE_Y : WIN_PIXI_Y;
          const xOff = isMob ? WIN_PIXI_MOBILE_X_OFFSET : WIN_PIXI_X_OFFSET;
          const cx = CW / 2 + xOff;

          const container = new PIXI.Container();
          container.eventMode = 'none';

          const makeGrad = () => new PIXI.FillGradient({
            type: 'linear',
            start: { x: 0, y: 0 },
            end: { x: 0, y: 1 },
            textureSpace: 'local',
            colorStops: [
              { offset: 0, color: WIN_PIXI_COLOR_FROM },
              { offset: 1, color: WIN_PIXI_COLOR_TO },
            ],
          });

          const multText = new PIXI.Text({
            text: `${mult.toFixed(2)}x`,
            style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: WIN_PIXI_MULT_SIZE, fontWeight: '800', fill: makeGrad(), letterSpacing: 0.5 },
          });
          multText.anchor.set(0.5, 0);
          multText.x = cx;
          multText.y = yPos;
          container.addChild(multText);

          const amtText = new PIXI.Text({
            text: (Math.floor(amount * 100) / 100).toFixed(2),
            style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: WIN_PIXI_AMT_SIZE, fontWeight: '600', fill: makeGrad() },
          });
          amtText.x = 0; amtText.y = 0;

          const rowContainer = new PIXI.Container();
          rowContainer.addChild(amtText);
          const TEX = texRef.current;
          if (TEX.coin) {
            const coin = new PIXI.Sprite(TEX.coin);
            coin.width = WIN_PIXI_COIN_SIZE; coin.height = WIN_PIXI_COIN_SIZE;
            coin.anchor.set(0, 0.5);
            coin.x = amtText.width + 6;
            coin.y = amtText.height / 2;
            rowContainer.addChild(coin);
          }
          rowContainer.x = cx - rowContainer.width / 2;
          rowContainer.y = yPos + WIN_PIXI_MULT_SIZE + WIN_PIXI_ROW_GAP;
          container.addChild(rowContainer);

          container.alpha = 0;
          let ft = 0;
          const fadeTicker = () => {
            ft += 0.06;
            container.alpha = Math.min(1, ft);
            if (ft >= 1) {
              appRef.current?.ticker.remove(fadeTicker);
              activeTickersRef.current.delete(fadeTicker);
            }
          };
          appRef.current?.ticker.add(fadeTicker);
          activeTickersRef.current.add(fadeTicker);

          uiLayer.addChild(container);
          winInfoRef.current = container;
        }

        duckBg(0.2);
        checkoutSoundRef.current = playSound('fsound-checkout-3.wav', { volume: 0.8 });
        checkout2SoundRef.current = playSound('fsound-checkout-2.wav', { volume: 0.9 });
        const co = checkoutSoundRef.current;
        if (co) co.addEventListener('ended', () => restoreBgAfter(500), { once: true });
      }
    } else {
      if (checkoutSoundRef.current) {
        checkoutSoundRef.current.pause();
        checkoutSoundRef.current.currentTime = 0;
        checkoutSoundRef.current = null;
      }
      if (checkout2SoundRef.current) {
        checkout2SoundRef.current.pause();
        checkout2SoundRef.current.currentTime = 0;
        checkout2SoundRef.current = null;
      }
      if (bgSoundRef.current) {
        bgSoundRef.current.pause();
        bgSoundRef.current.currentTime = 0;
        bgSoundRef.current = null;
      }
      // Restore bg volume immediately when leaving win/payout state
      restoreBgAfter(0);
      const normCanvas = appRef.current?.canvas as HTMLCanvasElement | null;
      if (normCanvas) { normCanvas.style.transform = ''; normCanvas.style.transformOrigin = ''; }
      // Remove PixiJS win info overlay
      const uiLayer = uiLayerRef.current;
      if (uiLayer && winInfoRef.current) {
        uiLayer.removeChild(winInfoRef.current);
        winInfoRef.current.destroy({ children: true });
        winInfoRef.current = null;
      }
    }
  }, [playSound]);

  // ─── Normal Background Sound (loop) ─────────────────────────
  const playNormalBgSound = useCallback(() => {
    if (!normalBgSoundRef.current) {
      const audio = new Audio(`${SOUND_BASE}/Dragon Tower V2.m4a`);
      audio.loop = true;
      audio.volume = Math.min(1, (useGameStore.getState().volume / 100) * 1.0);
      normalBgSoundRef.current = audio;
    }
    if (!normalBgSoundRef.current.paused) return;

    const audio = normalBgSoundRef.current;
    // Muted autoplay is allowed by browsers — unmute immediately after play starts
    audio.muted = true;
    audio.play().then(() => {
      audio.muted = false;
    }).catch(() => {
      // Still blocked (e.g. strict iframe policy) — retry on first interaction
      const resume = () => {
        if (normalBgSoundRef.current) {
          normalBgSoundRef.current.muted = false;
          normalBgSoundRef.current.play().catch(() => {});
        }
      };
      document.addEventListener('pointerdown', resume, { once: true });
      document.addEventListener('keydown', resume, { once: true });
    });
  }, [SOUND_BASE]);
  // Keep forward ref in sync so showFlameEffects can safely call playNormalBgSound
  playNormalBgRef.current = playNormalBgSound;

  const stopNormalBgSound = useCallback(() => {
    if (bgResumeTimerRef.current) { clearTimeout(bgResumeTimerRef.current); bgResumeTimerRef.current = null; }
    if (normalBgSoundRef.current) {
      normalBgSoundRef.current.pause();
      normalBgSoundRef.current.currentTime = 0;
      normalBgSoundRef.current = null;
    }
  }, []);

  // ─── Duck / restore bg volume helpers (smooth fade) ────────
  const bgFadeRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const clearBgFade = () => { if (bgFadeRef.current) { clearInterval(bgFadeRef.current); bgFadeRef.current = null; } };
  const fadeBgTo = (target: number, duration = 300) => {
    clearBgFade();
    const audio = normalBgSoundRef.current;
    if (!audio) return;
    const globalVol = useGameStore.getState().volume / 100;
    const dest = globalVol * target;
    const start = audio.volume;
    const diff = dest - start;
    if (Math.abs(diff) < 0.001) { audio.volume = dest; return; }
    const steps = Math.max(1, Math.round(duration / 16));
    let step = 0;
    bgFadeRef.current = setInterval(() => {
      step++;
      if (step >= steps || !normalBgSoundRef.current) {
        if (normalBgSoundRef.current) normalBgSoundRef.current.volume = Math.max(0, Math.min(1, dest));
        clearBgFade();
        return;
      }
      const t = step / steps;
      const eased = t * t * (3 - 2 * t);
      normalBgSoundRef.current!.volume = Math.max(0, Math.min(1, start + diff * eased));
    }, 16);
  };
  const duckBg = (level = 0.08) => {
    if (bgResumeTimerRef.current) { clearTimeout(bgResumeTimerRef.current); bgResumeTimerRef.current = null; }
    fadeBgTo(level, 200);
  };
  const restoreBgAfter = (ms: number) => {
    if (bgResumeTimerRef.current) { clearTimeout(bgResumeTimerRef.current); bgResumeTimerRef.current = null; }
    bgResumeTimerRef.current = setTimeout(() => {
      fadeBgTo(0.5, 400);
      bgResumeTimerRef.current = null;
    }, ms);
  };

  // ─── Place Bet Sound ───────────────────────────────────────
  const playPlaceBetSound = useCallback(() => {
    if (placeBetSoundRef.current) {
      placeBetSoundRef.current.pause();
      placeBetSoundRef.current = null;
    }
    duckBg();
    const audio = playSound('place-bet.wav', { volume: 0.85 });
    placeBetSoundRef.current = audio;
    if (audio) audio.addEventListener('ended', () => restoreBgAfter(200), { once: true });
  }, [playSound]);

  // ─── Game Active Music (loops while round is in progress) ─
  const playGameActiveSound = useCallback(() => {
    if (gameActiveSoundRef.current && !gameActiveSoundRef.current.paused) return;
    if (!gameActiveSoundRef.current) {
      const audio = new Audio(`${SOUND_BASE}/dr-game-start.wav`);
      audio.loop = true;
      audio.volume = (useGameStore.getState().volume / 100) * 0.6;
      gameActiveSoundRef.current = audio;
    }
    const audio = gameActiveSoundRef.current;
    audio.muted = true;
    audio.play().then(() => { audio.muted = false; }).catch(() => {});
  }, [SOUND_BASE]);

  const stopGameActiveSound = useCallback(() => {
    if (gameActiveSoundRef.current) {
      gameActiveSoundRef.current.pause();
      gameActiveSoundRef.current.currentTime = 0;
      gameActiveSoundRef.current = null;
    }
    if (placeBetSoundRef.current) {
      placeBetSoundRef.current.pause();
      placeBetSoundRef.current = null;
    }
  }, []);

  // ─── Lose Sound (once) + bg fire ──────────────────────────
  const playLoseSound = useCallback(() => {
    if (loseSoundRef.current) { loseSoundRef.current.pause(); loseSoundRef.current = null; }
    if (bgSoundRef.current) { bgSoundRef.current.pause(); bgSoundRef.current = null; }
    if (brickSoundRef.current) { brickSoundRef.current.pause(); brickSoundRef.current = null; }

    duckBg();
    loseSoundRef.current = playSound('lose-fsound-egg-v6.wav', { volume: 0.8 });
    playSound('bad-egg-fail-2.wav', { volume: 0.9 });
    const la = loseSoundRef.current;
    if (la) la.addEventListener('ended', () => restoreBgAfter(500), { once: true });
    // bgSoundRef.current = playSound('fbgsound.wav', { volume: 0.5 }); // TODO: restore bg music
  }, [playSound]);

  const stopLoseSound = useCallback(() => {
    if (loseSoundRef.current) {
      loseSoundRef.current.pause();
      loseSoundRef.current.currentTime = 0;
      loseSoundRef.current = null;
    }
    if (brickSoundRef.current) {
      brickSoundRef.current.pause();
      brickSoundRef.current.currentTime = 0;
      brickSoundRef.current = null;
    }
    if (bgSoundRef.current) {
      bgSoundRef.current.pause();
      bgSoundRef.current.currentTime = 0;
      bgSoundRef.current = null;
    }
  }, []);

  // ─── Egg Pick Sound (once) ─────────────────────────────────
  const playEggSound = useCallback(() => {
    if (eggSoundRef.current) { eggSoundRef.current.pause(); eggSoundRef.current = null; }
    eggSoundRef.current = playSound('win-egg-v8.wav', { volume: 0.8 });
  }, [playSound]);

  // ─── Build Vignette ──────────────────────────────────────────
  const buildVignette = useCallback(() => {
    // no-op — stone background is now drawn inside drawFrame
  }, []);

  // ─── Scale Canvas ─────────────────────────────────────────────
  const scaleCanvas = useCallback(() => {
    const app = appRef.current;
    const wrap = canvasWrapRef.current;
    if (!app || !wrap) return;
    const canvas = app.canvas as HTMLCanvasElement;
    if (!canvas) return;
    wrap.style.width = '';
    const wrapW = wrap.clientWidth || window.innerWidth;
    const aspect = CW / CH;
    let w: number, h: number;
    if (window.innerWidth <= 528) {
      // Mobile: fill available width, cap only if taller than 92% of viewport
      w = wrapW;
      h = Math.round(w / aspect);
      const maxH = window.innerHeight * 0.92;
      if (h > maxH) {
        h = Math.round(maxH);
        w = Math.round(h * aspect);
      }
    } else {
      const maxH = Math.min(wrap.clientHeight || window.innerHeight, window.innerHeight) * DESKTOP_SCALE;
      h = maxH;
      w = Math.round(h * aspect);
      if (w > wrapW) {
        w = wrapW;
        h = Math.round(w / aspect);
      }
    }
    if (w <= 0 || h <= 0) return;
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
  }, [canvasWrapRef]);

  // ─── Load Textures ───────────────────────────────────────────
  const loadTextures = useCallback(async (onLoaded?: () => void) => {
    const VBASE = import.meta.env.BASE_URL;
    const BASE = VBASE + 'assets/dragontower/images'
    const TEX = texRef.current;
    const imgMap: Record<string, string> = {
      dragon_small:  BASE+'/dragon-normal.png',
      wall_bottom:   BASE+'/wall.png',
      dragon_normal: BASE+'/dragon-normal.png',
      dragon_fire:   BASE+'/dragon-fire.png',
      wall:          BASE+'/wall.png',
      egg:           BASE+'/dr-egg-v2.png',
      bad_egg:       BASE+'/dr-bad-egg-v2.png',
      tile_egg:      BASE+'/dr-egg--tile-v2.png',
      tile_bad_egg:  BASE+'/dr-bad-egg-tile-v2.png',
      tile_purple:   BASE+'/auto-selected-tile.png',
      tile_dark:     BASE+'/normal-tile.png',
      tile_green:    BASE+'/green-tile-v2.png',
      result_bg_win:  BASE+'/result_background_2.png',
      result_bg_lose: BASE+'/result_background_1.png',
      flame_border:  BASE+'/flame-border.png',
      top_flame_bg:  BASE+'/top-flame-bg.png',
      dif_bg:        BASE+'/dif-bg.png',
      bal_bg:        BASE+'/bal-bg.png',
      randompic_bg:  BASE+'/randompic-bg.png',
      checkout_active: BASE+'/checkout_active.png',
      bet_bg:        BASE+'/bet-bg.png',
      bet_up_bg:     BASE+'/bet-up-bg.png',
      bet_down_bg:   BASE+'/bet-down-bg.png',
      total_profit_bg: BASE+'/total-profit-bg.png',
      gcoin:           BASE+'/gcoin.png',
      coin:            BASE+'/Coins.png',
      tower_border:    BASE+'/tower-border.png',
      tower_frame:     BASE+'/dr-tower-v2.png',
      top_lighting:    BASE+'/top-lighting.png',
      play_btn:        VBASE + 'assets/play_btn_2.png',
      play_btn_empty:  VBASE + 'assets/play_btn_empty_2.png',
      stop_btn:        VBASE + 'assets/play_btn_empty_2.png',
      mask2_overlay:   BASE+'/Mask group 2.png',
    };

    const loadOne = async (key: string, path: string) => {
      try {
        TEX[key] = await PIXI.Assets.load(path);
      } catch (e: any) {
      }
    };

    await Promise.all(
      Object.entries(imgMap).map(([key, path]) => loadOne(key, path))
    );

    // Slice dragon spritesheet into frames
    if (TEX.dragon_sprite) {
      const baseTex = TEX.dragon_sprite as PIXI.Texture;
      // Use source dimensions for the full spritesheet
      const src = baseTex.source;
      const srcW = src.pixelWidth;
      const srcH = src.pixelHeight;
      const frameW = Math.floor(srcW / DRAGON_SPRITE_FRAMES);
      const frames: PIXI.Texture[] = [];
      for (let i = 0; i < DRAGON_SPRITE_FRAMES; i++) {
        const rect = new PIXI.Rectangle(i * frameW, 0, frameW, srcH);
        frames.push(new PIXI.Texture({ source: src, frame: rect }));
      }
      dragonFramesRef.current = frames;
    }

    onLoaded?.();
  }, []);

  // ─── Init ────────────────────────────────────────────────────
  useEffect(() => {
    const wrap = canvasWrapRef.current;
    if (!wrap) return;

    let destroyed = false;

    (async () => {
      isMobileRef.current = false;
      const app = new PIXI.Application();
      await app.init({
        width: CW,
        height: CH,
        backgroundAlpha: 0,
        resolution: Math.min(window.devicePixelRatio ?? 1, 2),
        autoDensity: true,
        antialias: true,
      });

      if (destroyed) {
        app.destroy(true, { children: true });
        return;
      }

      appRef.current = app;
      const canvas = app.canvas as HTMLCanvasElement;
      wrap.appendChild(canvas);

      const bgLayer = new PIXI.Container();
      const gridLayer = new PIXI.Container();
      const fxLayer = new PIXI.Container();
      const uiLayer = new PIXI.Container();
      bgLayerRef.current = bgLayer;
      gridLayer.y = GRID_LAYER_Y;
      fxLayer.y = GRID_LAYER_Y;
      uiLayer.y = GRID_LAYER_Y;
      gridLayer.sortableChildren = true;
      gridLayerRef.current = gridLayer;
      fxLayerRef.current = fxLayer;
      uiLayerRef.current = uiLayer;
      app.stage.addChild(bgLayer, gridLayer, fxLayer, uiLayer);

      app.ticker.add(() => {
        frameRef.current++;
        const animEnabled = useGameStore.getState().animations;

        // ── Particle system ──────────────────────────────────────
        const particles = particlesRef.current;
        for (let i = particles.length - 1; i >= 0; i--) {
          const p = particles[i] as any;
          if (!animEnabled) {
            fxLayer.removeChild(p); p.destroy(); particles.splice(i, 1); continue;
          }
          p._life -= p._decay;
          if (p._life <= 0) {
            fxLayer.removeChild(p); p.destroy(); particles.splice(i, 1); continue;
          }
          p.x += p._vx; p.y += p._vy; p._vy += 0.12;
          p.alpha = p._life; p.scale.set(Math.max(0.05, p._life * 0.8 + 0.2));
        }

        // ── Tile entrance animations ──────────────────────────────
        const anims = tileAnimsRef.current;
        if (animEnabled) {
          for (let i = anims.length - 1; i >= 0; i--) {
            const a = anims[i];
            a.progress += 0.14;
            if (a.progress >= 1) {
              a.root.scale.set(1);
              a.root.alpha = 1;
              anims.splice(i, 1);
            } else {
              const t = a.progress;
              const overshoot = 1.06;
              const ease = t < 0.5
                ? (t / 0.5) * overshoot
                : overshoot - (overshoot - 1) * ((t - 0.5) / 0.5);
              const startScale = 0.4;
              const s = startScale + (1 - startScale) * Math.min(ease, 1.04);
              a.root.scale.set(s);
              a.root.alpha = Math.min(1, t * 3);
            }
          }
        } else {
          // Skip entrance animations — snap to final state
          for (let i = anims.length - 1; i >= 0; i--) {
            anims[i].root.scale.set(1);
            anims[i].root.alpha = 1;
          }
          anims.length = 0;
        }

        // ── Dragon icon floating animation + shadow ──────────────
        if (animEnabled) {
          const tiles = tileObjsRef.current;
          for (let ri = 0; ri < tiles.length; ri++) {
            const row = tiles[ri];
            for (let ci = 0; ci < row.length; ci++) {
              const tile = row[ci];
              if (!tile) continue;
              let floatVal = 0;
              let hasIcon = false;
              for (let k = 0; k < tile.icons.children.length; k++) {
                const ch = tile.icons.children[k];
                if (ch.label === 'badEggIcon') {
                  const baseY = (ch as any)._baseY ?? 0;
                  const offset = (ch as any)._floatOffset ?? 0;
                  floatVal = Math.sin(frameRef.current * BAD_EGG_FLOAT_SPEED + offset);
                  ch.y = baseY + floatVal * BAD_EGG_FLOAT_AMP;
                  hasIcon = true;
                  break;
                }
              }
              if (hasIcon) {
                for (let k = 0; k < tile.icons.children.length; k++) {
                  const ch = tile.icons.children[k];
                  if (ch.label === 'badEggShadow') {
                    const t = (floatVal + 1) / 2;
                    const shadowScale = 0.7 + 0.3 * t;
                    const baseScX = (ch as any)._baseScaleX ?? 1;
                    const baseScY = (ch as any)._baseScaleY ?? 1;
                    ch.scale.set(baseScX * shadowScale, baseScY * shadowScale);
                    ch.alpha = 0.15 + 0.2 * t;
                    const r = Math.round(0x66 + (0xff - 0x66) * t);
                    const gg = Math.round(0x08 + (0x88 - 0x08) * t);
                    const b = Math.round(0x08 + (0x22 - 0x08) * t);
                    (ch as PIXI.Graphics).tint = (r << 16) | (gg << 8) | b;
                    break;
                  }
                }
              }
            }
          }
        }

        // ── Egg hatch wiggle (only for recently revealed eggs) ───────
        if (animEnabled) {
          const WIGGLE_DURATION = 300; // frames (~5s at 60fps) after reveal
          const tiles = tileObjsRef.current;
          for (let ri = 0; ri < tiles.length; ri++) {
            const row = tiles[ri];
            for (let ci = 0; ci < row.length; ci++) {
              const tile = row[ci];
              if (!tile) continue;
              for (let k = 0; k < tile.icons.children.length; k++) {
                const ch = tile.icons.children[k] as any;
                if (ch.label !== 'eggIcon') continue;
                const age = frameRef.current - (ch._revealFrame ?? frameRef.current);
                if (age > WIGGLE_DURATION) {
                  // Done wiggling — snap back to rest
                  ch.rotation = 0;
                  ch.y = ch._baseY ?? 0;
                  continue;
                }
                // Fade out wiggle toward end of duration
                const fade = 1 - age / WIGGLE_DURATION;
                const offset = ch._wiggleOffset ?? 0;
                const t = frameRef.current * 0.022 + offset;
                const envelope = Math.pow(Math.max(0, Math.sin(t)), 3) * fade;
                ch.rotation = Math.sin(frameRef.current * 0.45 + offset * 2) * envelope * 0.13;
                ch.y = (ch._baseY ?? 0) - envelope * 1.2;
              }
            }
          }
        }

        // ── FIRE BORDER ANIMATION — always visible during play ─────
        const st = getStateRef.current();


        // ── Active row pulse (manual only) ───────────────────────
        if (animEnabled && st.gstate === 'playing' && !useGameStore.getState().autoRunning) {
          const pulseAlpha = 0.86 + 0.14 * Math.sin(frameRef.current * 0.015);
          const row = tileObjsRef.current[st.curRow];
          if (row) {
            for (let c = 0; c < row.length; c++) {
              if (row[c] && !(st.revealed[st.curRow] ?? {})[c]) {
                row[c].root.alpha = pulseAlpha;
              }
            }
          }
        }

        // ── Active tile cyan glow pulse ─────────────────────────
        if (animEnabled && st.gstate === 'playing') {
          const t = (Math.sin(frameRef.current * 0.02) + 1) / 2;
          const eased = t * t * (3 - 2 * t);
          const glowAlpha = 0.5 + 0.5 * eased;
          const row = tileObjsRef.current[st.curRow];
          if (row) {
            for (let c = 0; c < row.length; c++) {
              const tile = row[c];
              if (tile && tile.glow.label === 'activeGlow' && !(st.revealed[st.curRow] ?? {})[c]) {
                tile.glow.alpha = glowAlpha;
              }
            }
          }
        }

        // ── Purple pattern tile subtle glow ─────────────────────
        if (animEnabled && autoTabActiveRef.current) {
          const pattern = useGameStore.getState().autoPattern;
          const tileObjs = tileObjsRef.current;
          const purplePulse = 0.92 + 0.08 * Math.sin(frameRef.current * 0.03);
          for (let r = 0; r < tileObjs.length; r++) {
            const row = tileObjs[r];
            if (!row) continue;
            const patCol = pattern[r];
            if (patCol == null) continue;
            const tile = row[patCol];
            if (!tile) continue;
            const rv = (st.revealed[r] ?? {} as Record<number, string>)[patCol];
            if (rv) continue;
            tile.root.alpha = purplePulse;
          }
        }

        // ── Dragon breathing animation + glow sync ────────────────
        if (animEnabled) {
          const breathVal = Math.sin(frameRef.current * DRAGON_BREATH_FREQ);
          for (let i = 0; i < gridLayer.children.length; i++) {
            const ch = gridLayer.children[i];
            if (ch.label === 'wallDragon') {
              const base = dragonBaseScaleRef.current;
              ch.scale.set(base * (1 + DRAGON_BREATH_AMPLITUDE * breathVal));
              break;
            }
          }
          const dGlow = dragonGlowRef.current;
          if (dGlow && dGlow.visible) {
            const t = (breathVal + 1) / 2;
            const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
            dGlow.alpha = 0.7 + 0.3 * eased;
          }
        } else {
          // Hide glow when animations disabled
          const dGlow = dragonGlowRef.current;
          if (dGlow) dGlow.visible = false;
        }

        // ── Flame & glow pulse (slow) ─────────────────────────────
        if (animEnabled) {
          const pulse = Math.sin(frameRef.current * 0.02);
          const flameL = flameBorderLeftRef.current;
          const flameR = flameBorderRightRef.current;
          const gTop = glowTopRef.current;
          const gBot = glowBottomRef.current;
          if (flameL && flameL.visible) {
            flameL.alpha = 0.75 + 0.08 * pulse;
          }
          if (flameR && flameR.visible) {
            flameR.alpha = 0.75 + 0.08 * Math.sin(frameRef.current * 0.02 + 0.5);
          }
          if (gTop && gTop.visible) {
            gTop.alpha = 0.7 + 0.1 * pulse;
          }
          if (gBot && gBot.visible) {
            gBot.alpha = 0.7 + 0.1 * Math.sin(frameRef.current * 0.02 + 1);
          }
        } else {
          // Hide flame borders and glow overlays when animations disabled
          if (flameBorderLeftRef.current) flameBorderLeftRef.current.visible = false;
          if (flameBorderRightRef.current) flameBorderRightRef.current.visible = false;
          if (glowTopRef.current) glowTopRef.current.visible = false;
          if (glowBottomRef.current) glowBottomRef.current.visible = false;
        }

        // ── Multiplier display smooth scale ───────────────────────
        if (multDisplayRef.current && multDisplayRef.current.visible) {
          if (animEnabled) {
            const s = multDisplayRef.current.scale.x;
            if (Math.abs(s - 1) > 0.01) {
              multDisplayRef.current.scale.set(s + (1 - s) * 0.12);
            } else {
              multDisplayRef.current.scale.set(1);
            }
          } else {
            multDisplayRef.current.scale.set(1);
          }
        }
      });

      scaleCanvas();
      // Re-scale after layout settles (fixes stale size on refresh at tablet widths)
      requestAnimationFrame(() => scaleCanvas());

      // Helper: scale then re-apply auto panel sizing if active
      const scaleCanvasAware = () => {
        if (autoTabActiveRef.current && reapplyAutoPanelRef.current) {
          reapplyAutoPanelRef.current();
        } else {
          scaleCanvas();
        }
      };

      let resizeTimer: ReturnType<typeof setTimeout> | null = null;
      const onResize = () => {
        scaleCanvasAware();

        // Debounce the heavy work (grid rebuild on mode switch)
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          scaleCanvasAware();
        }, 150);
      };
      window.addEventListener('resize', onResize);

      // Observe wrapper size changes (handles layout shifts after load)
      let ro: ResizeObserver | null = null;
      let roTimer: ReturnType<typeof setTimeout> | null = null;
      if (wrap) {
        ro = new ResizeObserver(() => {
          if (roTimer) clearTimeout(roTimer);
          roTimer = setTimeout(() => scaleCanvasAware(), 16);
        });
        ro.observe(wrap);
      }

      // Store cleanup handler for resize listener
      (app as any)._resizeCleanup = () => {
        window.removeEventListener('resize', onResize);
        if (ro) ro.disconnect();
        if (roTimer) clearTimeout(roTimer);
        if (resizeTimer) clearTimeout(resizeTimer);
      };
    })();

    return () => {
      destroyed = true;
      const app = appRef.current;
      if (app) {
        if ((app as any)._resizeCleanup) (app as any)._resizeCleanup();
        app.destroy(true, { children: true });
        appRef.current = null;
      }
      // Clean up mobile HTML inputs
      const mobileBetInp = document.getElementById('mobile-bet-input');
      if (mobileBetInp) mobileBetInp.remove();
      const mobileAutoInp = document.getElementById('mobile-auto-input');
      if (mobileAutoInp) mobileAutoInp.remove();
    };
  }, [canvasWrapRef, scaleCanvas]);

  // ── Coin helper ──────────────────────────────────────────────
  const makeCoin = (size: number) => {
    const TEX = texRef.current;
    if (TEX.gcoin) {
      const sp = new PIXI.Sprite(TEX.gcoin);
      sp.width = size; sp.height = size;
      sp.anchor.set(0.5);
      return sp;
    }
    // Fallback if texture not loaded
    const c = new PIXI.Graphics();
    c.circle(0, 0, size / 2).fill({ color: 0xedb830 });
    return c;
  };

  // ── Mobile Panel (PixiJS) ─────────────────────────────────────
  const buildMobilePanel = useCallback(() => {
    const app = appRef.current;
    if (!app) return;
    const TEX = texRef.current;

    const panelLayer = new PIXI.Container();
    panelLayer.y = CH - PANEL_Y_OFFSET;
    panelLayer.visible = isMobileRef.current; // only visible on mobile
    panelLayerRef.current = panelLayer;
    app.stage.addChild(panelLayer);

    const pw = CW;
    const px = PANEL_PX;
    const contentW = pw - px * 2;
    const DIFF_OPTS: Difficulty[] = ['Easy', 'Medium', 'Hard', 'Expert', 'Master'];
    const lblStyle = { fontFamily: 'Inter, Verdana, sans-serif', fontSize: PANEL_LBL_FONT, fill: PANEL_LBL_COLOR, fontWeight: '700' as const };
    const amtStyle = { fontFamily: 'Inter, Verdana, sans-serif', fontSize: PANEL_AMT_FONT, fill: PANEL_GOLD_COLOR, fontWeight: '700' as const };

    let yy = PANEL_PY + PANEL_TAB_Y_OFFSET;

    // ── Row 0: Balance | Random Pick ───────────────────────────
    const midW = (contentW - PANEL_MID_GAP) / 2;

    // Balance card — "BALANCE  0.00  (coin)" all on one row
    const balCard = new PIXI.Container();
    balCard.x = px; balCard.y = yy;
    if (TEX.bal_bg) {
      const bg = new PIXI.Sprite(TEX.bal_bg);
      bg.width = midW; bg.height = PANEL_MID_H;
      balCard.addChild(bg);
    } else {
      const bg = new PIXI.Graphics();
      bg.roundRect(0, 0, midW, PANEL_MID_H, PANEL_CARD_RADIUS).fill({ color: PANEL_CARD_BG, alpha: 0.9 });
      balCard.addChild(bg);
    }
    const balLbl = new PIXI.Text({ text: 'BALANCE', style: { ...lblStyle, letterSpacing: 1.8 } });
    balLbl.x = PANEL_INNER_PX; balLbl.y = PANEL_MID_H / 2; balLbl.anchor.set(0, 0.5);
    balCard.addChild(balLbl);

    const initBal = useGameStore.getState().balance;
    const fmtBal = initBal.toFixed(2);
    const maxBalW = midW - PANEL_BAL_AMT_RIGHT - PANEL_COIN_SIZE - 8;
    const balText = new PIXI.Text({ text: fmtBal, style: amtStyle });
    balText.style.wordWrap = true;
    balText.style.wordWrapWidth = maxBalW;
    (balText as any)._baseFont = PANEL_AMT_FONT;
    balText.x = PANEL_BAL_AMT_RIGHT; balText.y = PANEL_MID_H / 2; balText.anchor.set(0, 0.5);
    balCard.addChild(balText);

    const balCoin = makeCoin(PANEL_COIN_SIZE);
    balCoin.x = PANEL_BAL_AMT_RIGHT + balText.width + PANEL_COIN_SIZE / 2 + 4; balCoin.y = PANEL_MID_H / 2;
    balCard.addChild(balCoin);
    const balMask = new PIXI.Graphics();
    balMask.rect(0, 0, midW, PANEL_MID_H).fill({ color: 0xffffff });
    balCard.addChild(balMask);
    balCard.mask = balMask;
 
    panelLayer.addChild(balCard);

    // Random Pick card — centered text
    const rndCard = new PIXI.Container();
    rndCard.x = px + midW + PANEL_MID_GAP; rndCard.y = yy;
    let rndBgSprite: PIXI.Sprite | null = null;
    if (TEX.randompic_bg) {
      rndBgSprite = new PIXI.Sprite(TEX.randompic_bg);
      rndBgSprite.width = midW; rndBgSprite.height = PANEL_MID_H;
      rndCard.addChild(rndBgSprite);
    } else {
      const bg = new PIXI.Graphics();
      bg.roundRect(0, 0, midW, PANEL_MID_H, PANEL_CARD_RADIUS).fill({ color: PANEL_CARD_BG, alpha: 0.9 });
      rndCard.addChild(bg);
    }
    const rndLbl = new PIXI.Text({ text: 'CASHOUT', style: { ...lblStyle, letterSpacing: 1.5 } });
    rndLbl.anchor.set(0.5, 0.5);
    rndLbl.x = midW / 2; rndLbl.y = PANEL_MID_H / 2;
    rndLbl.visible = false; // hidden before play, shows "CASHOUT" during play
    rndCard.addChild(rndLbl);
    const randomBtn = new PIXI.Container();
    const rndHitBg = new PIXI.Graphics();
    rndHitBg.rect(0, 0, midW, PANEL_MID_H).fill({ color: 0x000000, alpha: 0.001 });
    randomBtn.addChild(rndHitBg);
    randomBtn.eventMode = 'static'; randomBtn.cursor = 'pointer';
    randomBtn.on('pointerdown', () => {
      const gs = useGameStore.getState();
      if (gs.gstate === 'playing') {
        // During play, this card is the cashout button
        onPlayActionRef.current?.();
      }
    });
    rndCard.addChild(randomBtn);
    panelLayer.addChild(rndCard);
    yy += PANEL_MID_H + PANEL_ROW_GAP;

    // ── Row 1: Bet | Total Profit ──────────────────────────────
    // Bottom row card width based on PANEL_BOT_GAP
    const botSideW = (contentW - PANEL_BOT_GAP) / 2;

    // Bet card — "BET" top-left, arrows top-right, coin + amount bottom-left
    const betCard = new PIXI.Container();
    betCard.x = px; betCard.y = yy;
    if (TEX.bet_bg) {
      const bg = new PIXI.Sprite(TEX.bet_bg);
      bg.width = botSideW; bg.height = PANEL_BOT_H;
      betCard.addChild(bg);
    } else {
      const bg = new PIXI.Graphics();
      bg.roundRect(0, 0, botSideW, PANEL_BOT_H, PANEL_CARD_RADIUS).fill({ color: PANEL_CARD_BG, alpha: 0.9 });
      betCard.addChild(bg);
    }
    const betLbl = new PIXI.Text({ text: 'BET', style: { ...lblStyle, letterSpacing: 1.8 } });
    betLbl.x = PANEL_INNER_PX; betLbl.y = PANEL_BET_LBL_Y;
    betCard.addChild(betLbl);

    // Coin + bet amount on bottom row
    const betCoin = makeCoin(PANEL_BET_COIN_SIZE);
    betCoin.x = PANEL_BET_COIN_X; betCoin.y = PANEL_BOT_H - PANEL_BET_BOT_OFFSET;
    betCard.addChild(betCoin);

    const betText = new PIXI.Text({ text: parseFloat(useGameStore.getState().bet.toFixed(2)).toString(), style: { ...amtStyle, fontSize: PANEL_BET_AMT_FONT } });
    (betText as any)._baseFont = PANEL_BET_AMT_FONT;
    betText.x = PANEL_BET_AMT_X; betText.y = PANEL_BOT_H - PANEL_BET_BOT_OFFSET; betText.anchor.set(0, 0.5);
    betCard.addChild(betText);

    // Up/Down arrows on right side
    const arrowX = botSideW - PANEL_ARROW_RIGHT;
    const makeArrowBtn = (yPos: number, label: string, aw: number, ah: number, onTap: () => void) => {
      const btn = new PIXI.Container();
      btn.x = arrowX; btn.y = yPos;
      if (label === '▲' && TEX.bet_up_bg) {
        const sp = new PIXI.Sprite(TEX.bet_up_bg);
        sp.width = aw; sp.height = ah;
        sp.eventMode = 'none';
        btn.addChild(sp);
      } else if (label === '▼' && TEX.bet_down_bg) {
        const sp = new PIXI.Sprite(TEX.bet_down_bg);
        sp.width = aw; sp.height = ah;
        sp.eventMode = 'none';
        btn.addChild(sp);
      } else {
        const bg = new PIXI.Graphics();
        bg.roundRect(0, 0, aw, ah, 4).fill({ color: 0x1a2a3a });
        bg.eventMode = 'none';
        btn.addChild(bg);
        const txt = new PIXI.Text({ text: label, style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: PANEL_AMT_FONT, fill: PANEL_LBL_COLOR, fontWeight: '700' } });
        txt.anchor.set(0.5); txt.x = aw / 2; txt.y = ah / 2;
        txt.eventMode = 'none';
        btn.addChild(txt);
      }
      const hit = new PIXI.Graphics();
      hit.rect(0, 0, aw, ah).fill({ color: 0x000000, alpha: 0.001 });
      hit.eventMode = 'static';
      btn.addChild(hit);
      btn.eventMode = 'static'; btn.cursor = 'pointer';
      hit.on('pointerdown', onTap);
      return btn;
    };

    // Insufficient funds warning text (hidden by default)
    const insuffText = new PIXI.Text({ text: 'Insufficient funds', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: PANEL_BET_WARN_FONT, fill: 0xff4444, fontWeight: '700' } });
    insuffText.anchor.set(0, 1); insuffText.x = PANEL_BET_WARN_X; insuffText.y = PANEL_BOT_H - PANEL_BET_WARN_Y;
    insuffText.visible = false;
    betCard.addChild(insuffText);

    const upArrow = makeArrowBtn(PANEL_ARROW_UP_Y, '▲', PANEL_ARROW_UP_W, PANEL_ARROW_UP_H, () => {
      const cur = useGameStore.getState().bet;
      const bal = useGameStore.getState().balance;
      const newBet = parseFloat((cur + 1).toFixed(2));

      const _gs0 = useGameStore.getState();
      const _effMax0 = _gs0.userMaxBet > 0 ? Math.min(_gs0.userMaxBet, _gs0.maxBet) : _gs0.maxBet;
      if (newBet > _effMax0) {
        insuffText.text = 'Max bet is ' + _effMax0.toFixed(2) + '!';
        insuffText.visible = true;
        setTimeout(() => { insuffText.visible = false; }, 2000);
        return;
      }

      if (newBet > bal) {
        insuffText.text = 'Insufficient funds';
        insuffText.visible = true;
        setTimeout(() => { insuffText.visible = false; }, 2000);
        return;
      }

      const inp = document.getElementById('mobile-bet-input') as HTMLInputElement | null;
      const decimals = inp ? (inp.value.indexOf('.') !== -1 ? inp.value.length - inp.value.indexOf('.') - 1 : 0) : 0;
      const formatted = newBet.toFixed(decimals);
      skipBetSyncRef.current = true;
      onBetChangeRef.current?.(newBet);
      if (inp) inp.value = formatted;
      if (panelTextsRef.current?.betText) (panelTextsRef.current.betText as PIXI.Text).text = formatted;
    });
    betCard.addChild(upArrow);
    panelTextsRef.current.insuffText = insuffText;
    panelTextsRef.current.upArrow = upArrow;

    const downArrow = makeArrowBtn(PANEL_ARROW_DOWN_Y, '▼', PANEL_ARROW_DOWN_W, PANEL_ARROW_DOWN_H, () => {
      const cur = useGameStore.getState().bet;
      if (cur <= useGameStore.getState().minBet) {
        insuffText.text = 'Min bet is ' + useGameStore.getState().minBet.toFixed(2) + '!';
        insuffText.visible = true;
        setTimeout(() => { insuffText.visible = false; }, 2000);
        return;
      }
      const newBet = Math.max(parseFloat((cur - 1).toFixed(2)), useGameStore.getState().minBet);
      const inp = document.getElementById('mobile-bet-input') as HTMLInputElement | null;
      const decimals = inp ? (inp.value.indexOf('.') !== -1 ? inp.value.length - inp.value.indexOf('.') - 1 : 0) : 0;
      const formatted = newBet.toFixed(decimals);
      skipBetSyncRef.current = true;
      onBetChangeRef.current?.(newBet);
      if (inp) inp.value = formatted;
      if (panelTextsRef.current?.betText) (panelTextsRef.current.betText as PIXI.Text).text = formatted;
    });
    betCard.addChild(downArrow);
    panelTextsRef.current.downArrow = downArrow;
    panelLayer.addChild(betCard);

    // Total Profit card — aligned with Random Pick (right column)
    const profitCard = new PIXI.Container();
    profitCard.x = px + botSideW + PANEL_BOT_GAP; profitCard.y = yy;
    if (TEX.total_profit_bg) {
      const bg = new PIXI.Sprite(TEX.total_profit_bg);
      bg.width = botSideW; bg.height = PANEL_BOT_H;
      profitCard.addChild(bg);
    } else {
      const bg = new PIXI.Graphics();
      bg.roundRect(0, 0, botSideW, PANEL_BOT_H, PANEL_CARD_RADIUS).fill({ color: PANEL_CARD_BG, alpha: 0.9 });
      profitCard.addChild(bg);
    }
    // "Total Profit (1.00×)" left-aligned on one line
    const profitLbl = new PIXI.Text({ text: 'Total Profit', style: { ...lblStyle, letterSpacing: PANEL_PROFIT_LBL_SPACING } });
    profitLbl.x = PANEL_PROFIT_INNER_PX; profitLbl.y = PANEL_PROFIT_LBL_Y;
    profitCard.addChild(profitLbl);

    const multText = new PIXI.Text({ text: '(1.00×)', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: PANEL_LBL_FONT, fill: PANEL_LBL_COLOR, fontWeight: '700' } });
    multText.anchor.set(1, 0); multText.x = botSideW - PANEL_PROFIT_MULT_RIGHT; multText.y = PANEL_PROFIT_LBL_Y;
    profitCard.addChild(multText);

    // Amount + coin left-aligned on bottom row
    const profitText = new PIXI.Text({ text: '0.00000000', style: { ...amtStyle, fontSize: PANEL_PROFIT_AMT_FONT } });
    profitText.x = botSideW / 2; profitText.y = PANEL_BOT_H - PANEL_PROFIT_BOT_OFFSET; profitText.anchor.set(0.5, 0.5);
    profitCard.addChild(profitText);

    const profitCoin = makeCoin(PANEL_COIN_SIZE);
    const maxCoinX = botSideW - PANEL_COIN_SIZE / 2 - 6;
    profitCoin.x = Math.min(profitText.x + profitText.width / 2 + PANEL_PROFIT_COIN_GAP + PANEL_PROFIT_COIN_X_OFFSET, maxCoinX);
    profitCoin.y = PANEL_BOT_H - PANEL_PROFIT_BOT_OFFSET;
    profitCard.addChild(profitCoin);
    panelLayer.addChild(profitCard);
    // Save yy for play button positioning (between Balance/Random & Bet/Profit)
    const playBtnYY = yy;
    yy += PANEL_BOT_H + PANEL_ROW_GAP;

    // ── Row 2: Difficulty ──────────────────────────────────────
    const diffCard = new PIXI.Container();
    diffCard.x = px; diffCard.y = yy;
    if (TEX.dif_bg) {
      const bg = new PIXI.Sprite(TEX.dif_bg);
      bg.width = contentW; bg.height = PANEL_DIFF_H;
      diffCard.addChild(bg);
    } else {
      const bg = new PIXI.Graphics();
      bg.roundRect(0, 0, contentW, PANEL_DIFF_H, PANEL_CARD_RADIUS).fill({ color: PANEL_CARD_BG, alpha: 0.9 });
      diffCard.addChild(bg);
    }
    const diffLbl = new PIXI.Text({ text: 'DIFFICULTY', style: { ...lblStyle, letterSpacing: 2 } });
    diffLbl.x = PANEL_INNER_PX; diffLbl.y = PANEL_DIFF_H / 2; diffLbl.anchor.set(0, 0.5);
    diffCard.addChild(diffLbl);

    const diffText = new PIXI.Text({ text: 'Medium', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: PANEL_AMT_FONT, fill: 0xffffff, fontWeight: '700' } });
    const diffArrow = new PIXI.Text({ text: ' ▼', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: PANEL_LBL_FONT, fill: PANEL_LBL_COLOR, fontWeight: '700' } });
    diffText.anchor.set(1, 0.5); diffText.x = contentW - PANEL_DIFF_RIGHT + PANEL_DIFF_TEXT_X_OFFSET; diffText.y = PANEL_DIFF_H / 2;
    diffArrow.anchor.set(0, 0.5); diffArrow.x = contentW - PANEL_DIFF_RIGHT + PANEL_DIFF_TEXT_X_OFFSET + 2; diffArrow.y = PANEL_DIFF_H / 2;
    diffCard.addChild(diffText); diffCard.addChild(diffArrow);

    // Hit area — tap opens a PIXI dropdown menu
    const diffHit = new PIXI.Container();
    const diffHitBg = new PIXI.Graphics();
    diffHitBg.rect(0, 0, contentW, PANEL_DIFF_H).fill({ color: 0x000000, alpha: 0.001 });
    diffHit.addChild(diffHitBg);
    diffHit.eventMode = 'static'; diffHit.cursor = 'pointer';

    // ── Dropdown overlay ──
    const dropdownContainer = new PIXI.Container();
    dropdownContainer.visible = false;

    const DROP_ITEM_H = 40;
    const DROP_W = contentW;
    const DROP_TOTAL_H = DIFF_OPTS.length * DROP_ITEM_H;
    const DROP_RADIUS = PANEL_CARD_RADIUS;
    const dropItems: PIXI.Container[] = [];

    // Solid background — same color as difficulty card
    const dropBg = new PIXI.Graphics();
    dropBg.roundRect(0, 0, DROP_W, DROP_TOTAL_H, DROP_RADIUS).fill({ color: PANEL_CARD_BG });
    // Border
    dropBg.roundRect(0, 0, DROP_W, DROP_TOTAL_H, DROP_RADIUS).stroke({ color: 0x2a3a4a, width: 1.5 });
    dropdownContainer.addChild(dropBg);

    DIFF_OPTS.forEach((opt, i) => {
      const item = new PIXI.Container();
      item.y = i * DROP_ITEM_H;

      // Highlight bg (drawn for selected item)
      const itemBg = new PIXI.Graphics();
      item.addChild(itemBg);

      const itemText = new PIXI.Text({
        text: opt,
        style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 14, fill: 0xffffff, fontWeight: '600' }
      });
      itemText.x = 14; itemText.y = DROP_ITEM_H / 2; itemText.anchor.set(0, 0.5);
      item.addChild(itemText);

      // Check mark for selected
      const check = new PIXI.Text({
        text: '✓',
        style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 14, fill: 0xEAFF00, fontWeight: '700' }
      });
      check.anchor.set(1, 0.5);
      check.x = DROP_W - 14; check.y = DROP_ITEM_H / 2;
      check.visible = false;
      item.addChild(check);

      const itemHit = new PIXI.Graphics();
      itemHit.rect(0, 0, DROP_W, DROP_ITEM_H).fill({ color: 0, alpha: 0.001 });
      itemHit.eventMode = 'static'; itemHit.cursor = 'pointer';
      itemHit.on('pointerdown', () => {
        if (panelCooldownRef.current) return;
        onDiffChangeRef.current?.(opt);
        dropdownContainer.visible = false;
      });
      item.addChild(itemHit);

      dropdownContainer.addChild(item);
      dropItems.push(item);
    });

    // Update check marks and highlight
    const updateDropdownChecks = (current: Difficulty) => {
      DIFF_OPTS.forEach((opt, i) => {
        const item = dropItems[i];
        const bg = item.children[0] as PIXI.Graphics;
        const check = item.children[2] as PIXI.Text;
        if (check) check.visible = opt === current;
        bg.clear();
        if (opt === current) {
          bg.rect(4, 2, DROP_W - 8, DROP_ITEM_H - 4).fill({ color: 0x1a2a3a });
        }
      });
    };
    updateDropdownChecks(useGameStore.getState().diff);

    // Position dropdown — flip upward only in manual mode (not enough canvas space)
    const positionDropdown = () => {
      dropdownContainer.x = diffCard.x;
      if (autoTabActiveRef.current) {
        // Auto mode: canvas is extended, always open downward
        dropdownContainer.y = diffCard.y + PANEL_DIFF_H - 2;
      } else {
        // Manual mode: not enough space below, open upward
        dropdownContainer.y = diffCard.y - DROP_TOTAL_H + 2;
      }
    };
    positionDropdown();

    diffHit.on('pointerdown', () => {
      if (panelCooldownRef.current) return;
      const gs = useGameStore.getState();
      if (gs.gstate === 'playing') return;
      positionDropdown();
      dropdownContainer.visible = !dropdownContainer.visible;
      if (dropdownContainer.visible) updateDropdownChecks(gs.diff);
    });

    diffCard.addChild(diffHit);
    panelLayer.addChild(diffCard);

    panelTextsRef.current.diffDropdown = dropdownContainer;
    panelTextsRef.current.updateDropdownChecks = updateDropdownChecks;
    panelTextsRef.current.diffDropdownContainer = dropdownContainer;
    yy += PANEL_DIFF_H + PANEL_ROW_GAP;

    // ── Row 3: Manual / Auto tabs ──────────────────────────────
    const tabCard = new PIXI.Container();
    const tabW = PANEL_TAB_W > 0 ? PANEL_TAB_W : contentW;
    const tabX = PANEL_TAB_W > 0 ? (CW - PANEL_TAB_W) / 2 : px;
    tabCard.x = tabX; tabCard.y = yy;
    if (TEX.dif_bg) {
      const bg = new PIXI.Sprite(TEX.dif_bg);
      bg.width = tabW; bg.height = PANEL_TAB_H;
      tabCard.addChild(bg);
    } else {
      const bg = new PIXI.Graphics();
      bg.roundRect(0, 0, tabW, PANEL_TAB_H, PANEL_CARD_RADIUS).fill({ color: PANEL_CARD_BG, alpha: 0.9 });
      tabCard.addChild(bg);
    }

    const tabHighlight = new PIXI.Graphics();
    tabHighlight.roundRect(4, 4, tabW / 2 - 4, PANEL_TAB_H - 8, 6).fill({ color: 0x2a3a4a, alpha: 0.7 });
    tabCard.addChild(tabHighlight);

    const manualLbl = new PIXI.Text({ text: 'Manual', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 15, fill: 0xffffff, fontWeight: '700' } });
    manualLbl.anchor.set(0.5); manualLbl.x = tabW / 4; manualLbl.y = PANEL_TAB_H / 2;
    tabCard.addChild(manualLbl);

    const autoLbl = new PIXI.Text({ text: 'Auto', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 15, fill: 0x8899aa, fontWeight: '700' } });
    autoLbl.anchor.set(0.5); autoLbl.x = tabW * 3 / 4; autoLbl.y = PANEL_TAB_H / 2;
    tabCard.addChild(autoLbl);

    const manualHit = new PIXI.Graphics();
    manualHit.rect(0, 0, tabW / 2, PANEL_TAB_H).fill({ color: 0x000000, alpha: 0.001 });
    manualHit.eventMode = 'static'; manualHit.cursor = 'pointer';
    manualHit.on('pointerdown', () => {
      tabHighlight.clear();
      tabHighlight.roundRect(4, 4, tabW / 2 - 4, PANEL_TAB_H - 8, 6).fill({ color: 0x2a3a4a, alpha: 0.7 });
      manualLbl.style.fill = 0xffffff;
      autoLbl.style.fill = 0x8899aa;
      autoTabActiveRef.current = false;
      useGameStore.getState().setMobileAutoTab(false);
      const gs = useGameStore.getState();
      refreshGrid(gs.diff, gs.gstate, gs.curRow, gs.revealed);
    });
    tabCard.addChild(manualHit);

    const autoHit = new PIXI.Graphics();
    autoHit.rect(tabW / 2, 0, tabW / 2, PANEL_TAB_H).fill({ color: 0x000000, alpha: 0.001 });
    autoHit.eventMode = 'static'; autoHit.cursor = 'pointer';
    autoHit.on('pointerdown', () => {
      tabHighlight.clear();
      tabHighlight.roundRect(tabW / 2, 4, tabW / 2 - 4, PANEL_TAB_H - 8, 6).fill({ color: 0x2a3a4a, alpha: 0.7 });
      manualLbl.style.fill = 0x8899aa;
      autoLbl.style.fill = 0xffffff;
      autoTabActiveRef.current = true;
      useGameStore.getState().setMobileAutoTab(true);
      const gs = useGameStore.getState();
      refreshGrid(gs.diff, gs.gstate, gs.curRow, gs.revealed);
    });
    tabCard.addChild(autoHit);

    panelLayer.addChild(tabCard);

    // ── Row 4: Auto Settings Panel (hidden by default) ─────────
    const AP_GAP = 6;
    const AP_CARD_H = 52;
    const AP_ADV_ROW_H = 66;
    const AP_STOP_H = 60;
    const autoPanel = new PIXI.Container();
    autoPanel.x = px;
    autoPanel.y = yy + PANEL_TAB_H + PANEL_ROW_GAP;
    autoPanel.visible = false;
    panelLayer.addChild(autoPanel);

    let apY = 0;

    // Helper: draw a card bg
    const apCardBg = (w: number, h: number) => {
      const g = new PIXI.Graphics();
      g.roundRect(0, 0, w, h, PANEL_CARD_RADIUS).fill({ color: PANEL_CARD_BG });
      return g;
    };
    const apLblStyle = { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 13, fill: PANEL_LBL_COLOR, fontWeight: '700' as const, letterSpacing: 1.5 };
    const apValStyle = { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 15, fill: 0xffffff, fontWeight: '700' as const };

    // Helper: small arrow button for auto fields
    const AP_ARR_W = 36; const AP_ARR_H = 24;
    // Deferred so it always calls the latest updateAutoPanel
    const updateAutoPanelRef = { fn: () => {} };

    const makeApArrow = (label: string, onClick: () => void) => {
      const c = new PIXI.Container();
      const bg = new PIXI.Graphics();
      bg.roundRect(0, 0, AP_ARR_W, AP_ARR_H, 4).fill({ color: 0x1a2a3a, alpha: 0.8 });
      bg.eventMode = 'none';
      c.addChild(bg);
      const txt = new PIXI.Text({ text: label, style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 13, fill: 0x8899aa, fontWeight: '700' } });
      txt.anchor.set(0.5); txt.x = AP_ARR_W / 2; txt.y = AP_ARR_H / 2;
      txt.eventMode = 'none';
      c.addChild(txt);
      // Hit rect on top so it reliably receives pointer events across the full area
      const hit = new PIXI.Graphics();
      hit.rect(0, 0, AP_ARR_W, AP_ARR_H).fill({ color: 0x000000, alpha: 0.001 });
      hit.eventMode = 'static';
      c.addChild(hit);
      c.eventMode = 'static'; c.cursor = 'pointer';
      hit.on('pointerup', () => {
        if (!useGameStore.getState().autoRunning) {
          onClick();
          updateAutoPanelRef.fn();
        }
      });
      return c;
    };

    // ── Number of Bets card ──
    const numBetsCard = new PIXI.Container(); numBetsCard.y = apY;
    numBetsCard.addChild(apCardBg(contentW, AP_CARD_H));
    const numBetsLbl = new PIXI.Text({ text: 'NUMBER OF BETS', style: apLblStyle });
    numBetsLbl.x = 12; numBetsLbl.y = AP_CARD_H / 2; numBetsLbl.anchor.set(0, 0.5);
    numBetsCard.addChild(numBetsLbl);
    const numBetsVal = new PIXI.Text({ text: '∞ Infinite', style: { ...apValStyle, fill: 0xc8a44a } });
    numBetsVal.anchor.set(1, 0.5); numBetsVal.x = contentW - 12 - AP_ARR_W - 4; numBetsVal.y = AP_CARD_H / 2;
    numBetsCard.addChild(numBetsVal);
    const nbUp = makeApArrow('▲', () => {
      const a = useGameStore.getState().auto;
      useGameStore.getState().setAuto({ autoCount: a.autoCount + 1 });
    });
    nbUp.x = contentW - AP_ARR_W - 6; nbUp.y = 3;
    numBetsCard.addChild(nbUp);
    const nbDown = makeApArrow('▼', () => {
      const a = useGameStore.getState().auto;
      useGameStore.getState().setAuto({ autoCount: Math.max(0, a.autoCount - 1) });
    });
    nbDown.x = contentW - AP_ARR_W - 6; nbDown.y = AP_CARD_H - AP_ARR_H - 3;
    numBetsCard.addChild(nbDown);
    // Tap value to edit
    const numBetsHit = new PIXI.Graphics();
    numBetsHit.rect(0, 0, contentW - AP_ARR_W - 10, AP_CARD_H).fill({ color: 0, alpha: 0.001 });
    numBetsHit.eventMode = 'static'; numBetsHit.cursor = 'pointer';
    numBetsHit.on('pointerup', () => {
      if (useGameStore.getState().autoRunning) return;
      const input = document.getElementById('mobile-auto-input') as HTMLInputElement | null;
      if (!input) return;
      const gs = useGameStore.getState();
      input.value = gs.auto.autoCount === 0 ? '' : String(gs.auto.autoCount);
      input.placeholder = '0 = Infinite';
      input.dataset.field = 'autoCount';
      showMobileAutoInput(input, numBetsVal);
    });
    numBetsCard.addChild(numBetsHit);
    autoPanel.addChild(numBetsCard);
    apY += AP_CARD_H + AP_GAP;

    // ── Auto Cashout At Row card — commented out for later use ──
    // const cashoutCard = new PIXI.Container(); cashoutCard.y = apY;
    // cashoutCard.addChild(apCardBg(contentW, AP_CARD_H));
    // const cashoutLbl = new PIXI.Text({ text: 'CASHOUT AT ROW', style: apLblStyle });
    // cashoutLbl.x = 12; cashoutLbl.y = AP_CARD_H / 2; cashoutLbl.anchor.set(0, 0.5);
    // cashoutCard.addChild(cashoutLbl);
    // const cashoutVal = new PIXI.Text({ text: 'Disabled', style: { ...apValStyle, fill: 0x4a7aaa } });
    // cashoutVal.anchor.set(1, 0.5); cashoutVal.x = contentW - 12 - AP_ARR_W - 4; cashoutVal.y = AP_CARD_H / 2;
    // cashoutCard.addChild(cashoutVal);
    // const coUp = makeApArrow('▲', () => {
    //   const a = useGameStore.getState().auto;
    //   const maxRow = DIFF[a.autoDiff]?.rows ?? 9;
    //   useGameStore.getState().setAuto({ autoCashoutRow: Math.min(a.autoCashoutRow + 1, maxRow) });
    //   updateAutoPanel();
    // });
    // coUp.x = contentW - AP_ARR_W - 6; coUp.y = 3;
    // cashoutCard.addChild(coUp);
    // const coDown = makeApArrow('▼', () => {
    //   const a = useGameStore.getState().auto;
    //   useGameStore.getState().setAuto({ autoCashoutRow: Math.max(0, a.autoCashoutRow - 1) });
    //   updateAutoPanel();
    // });
    // coDown.x = contentW - AP_ARR_W - 6; coDown.y = AP_CARD_H - AP_ARR_H - 3;
    // cashoutCard.addChild(coDown);
    // const cashoutHit = new PIXI.Graphics();
    // cashoutHit.rect(0, 0, contentW - AP_ARR_W - 10, AP_CARD_H).fill({ color: 0, alpha: 0.001 });
    // cashoutHit.eventMode = 'static'; cashoutHit.cursor = 'pointer';
    // cashoutHit.on('pointerdown', () => {
    //   if (useGameStore.getState().autoRunning) return;
    //   const hasP = useGameStore.getState().autoPattern.some((c: number | null) => c !== null);
    //   if (hasP) return;
    //   const input = document.getElementById('mobile-auto-input') as HTMLInputElement | null;
    //   if (!input) return;
    //   const v = useGameStore.getState().auto.autoCashoutRow;
    //   input.value = v === 0 ? '' : String(v);
    //   input.placeholder = '0 = Disabled';
    //   input.dataset.field = 'autoCashoutRow';
    //   showMobileAutoInput(input, cashoutVal);
    // });
    // cashoutCard.addChild(cashoutHit);
    // autoPanel.addChild(cashoutCard);
    // apY += AP_CARD_H + AP_GAP;

    // ── Advanced Settings toggle card ──
    const advCard = new PIXI.Container(); advCard.y = apY;
    advCard.addChild(apCardBg(contentW, AP_CARD_H));
    const advLbl = new PIXI.Text({ text: 'ADVANCED SETTINGS', style: apLblStyle });
    advLbl.x = 12; advLbl.y = AP_CARD_H / 2; advLbl.anchor.set(0, 0.5);
    advCard.addChild(advLbl);
    // Toggle button
    const toggleW = 44; const toggleH = 24; const toggleR = 12;
    const toggleBg = new PIXI.Graphics();
    toggleBg.roundRect(0, 0, toggleW, toggleH, toggleR).fill({ color: 0x100f13 });
    toggleBg.x = contentW - toggleW - 12; toggleBg.y = (AP_CARD_H - toggleH) / 2;
    advCard.addChild(toggleBg);
    const toggleKnob = new PIXI.Graphics();
    toggleKnob.circle(0, 0, 9).fill({ color: 0xc8d8e8 });
    toggleKnob.x = toggleBg.x + 12; toggleKnob.y = AP_CARD_H / 2;
    advCard.addChild(toggleKnob);
    const advHit = new PIXI.Graphics();
    advHit.rect(0, 0, toggleW + 24, AP_CARD_H).fill({ color: 0, alpha: 0.001 });
    advHit.x = contentW - toggleW - 24;
    advHit.eventMode = 'static'; advHit.cursor = 'pointer';
    advHit.on('pointerdown', () => {
      if (useGameStore.getState().autoRunning) return;
      const gs = useGameStore.getState();
      const newVal = !gs.auto.autoAdvanced;
      gs.setAuto({ autoAdvanced: newVal });
      updateAdvToggle(newVal);
      layoutAdvanced(newVal);
    });
    advCard.addChild(advHit);
    autoPanel.addChild(advCard);
    apY += AP_CARD_H + AP_GAP;

    const updateAdvToggle = (on: boolean) => {
      toggleBg.clear();
      toggleBg.roundRect(0, 0, toggleW, toggleH, toggleR).fill({ color: on ? 0x33333a : 0x100f13 });
      toggleKnob.x = on ? toggleBg.x + toggleW - 12 : toggleBg.x + 12;
    };

    // ── Advanced content container ──
    const advContent = new PIXI.Container(); advContent.y = apY; advContent.visible = false;
    autoPanel.addChild(advContent);
    let acY = 0;

    // Helper: mode button
    const makeModeBtn = (label: string, w: number, h: number) => {
      const c = new PIXI.Container();
      const bg = new PIXI.Graphics();
      bg.roundRect(0, 0, w, h, 6).fill({ color: PANEL_CARD_BG });
      bg.eventMode = 'none';
      c.addChild(bg);
      const txt = new PIXI.Text({ text: label, style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 13, fill: 0x8899aa, fontWeight: '700' } });
      txt.anchor.set(0.5); txt.x = w / 2; txt.y = h / 2;
      txt.eventMode = 'none';
      c.addChild(txt);
      const hitRect = new PIXI.Graphics();
      hitRect.rect(0, 0, w, h).fill({ color: 0x000000, alpha: 0.001 });
      hitRect.eventMode = 'static';
      c.addChild(hitRect);
      c.eventMode = 'static'; c.cursor = 'pointer';
      return { container: c, bg, txt, hitRect };
    };
    const setModeBtnActive = (btn: { container: PIXI.Container, bg: PIXI.Graphics, txt: PIXI.Text, hitRect: PIXI.Graphics }, active: boolean, w: number, h: number) => {
      btn.bg.clear();
      if (active) {
        btn.bg.roundRect(0, 0, w, h, 6).fill({ color: 0x2a3a4a, alpha: 0.7 });
      } else {
        btn.bg.roundRect(0, 0, w, h, 6).fill({ color: PANEL_CARD_BG });
      }
      btn.txt.style.fill = active ? 0xffffff : 0x8899aa;
      btn.container.setChildIndex(btn.hitRect, btn.container.children.length - 1);
    };

    // ── On Win card ──
    const onWinCard = new PIXI.Container(); onWinCard.y = acY;
    onWinCard.addChild(apCardBg(contentW, AP_ADV_ROW_H));
    const owLbl = new PIXI.Text({ text: 'ON WIN', style: apLblStyle });
    owLbl.x = 12; owLbl.y = 12;
    onWinCard.addChild(owLbl);
    const mbW = 70; const mbH = 30;
    const owReset = makeModeBtn('Reset', mbW, mbH);
    owReset.container.x = 12; owReset.container.y = 32;
    onWinCard.addChild(owReset.container);
    const owIncrease = makeModeBtn('Increase', mbW + 10, mbH);
    owIncrease.container.x = 12 + mbW + 5; owIncrease.container.y = 32;
    onWinCard.addChild(owIncrease.container);
    const owByLbl = new PIXI.Text({ text: 'by', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 13, fill: PANEL_LBL_COLOR, fontWeight: '600' } });
    owByLbl.x = 12 + mbW + 5 + mbW + 10 + 8; owByLbl.y = 38;
    onWinCard.addChild(owByLbl);
    const owPctVal = new PIXI.Text({ text: '0', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 14, fill: 0xffffff, fontWeight: '700' } });
    owPctVal.x = owByLbl.x + 22; owPctVal.y = 38;
    onWinCard.addChild(owPctVal);
    const owPctLbl = new PIXI.Text({ text: '%', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 13, fill: PANEL_LBL_COLOR, fontWeight: '600' } });
    owPctLbl.x = owPctVal.x + 30; owPctLbl.y = 38;
    onWinCard.addChild(owPctLbl);
    // Arrows for win %
    const owUp = makeApArrow('▲', () => {
      const a = useGameStore.getState().auto;
      if (a.onWinMode === 'reset') return;
      useGameStore.getState().setAuto({ winInc: Math.min((a.winInc || 0) + 1, 1000) });
    });
    owUp.x = contentW - AP_ARR_W - 6; owUp.y = (AP_ADV_ROW_H - AP_ARR_H * 2 - 2) / 2;
    onWinCard.addChild(owUp);
    const owDown = makeApArrow('▼', () => {
      const a = useGameStore.getState().auto;
      if (a.onWinMode === 'reset') return;
      useGameStore.getState().setAuto({ winInc: Math.max(0, (a.winInc || 0) - 1) });
    });
    owDown.x = contentW - AP_ARR_W - 6; owDown.y = (AP_ADV_ROW_H - AP_ARR_H * 2 - 2) / 2 + AP_ARR_H + 2;
    onWinCard.addChild(owDown);
    // Pct hit area
    const owPctHit = new PIXI.Graphics();
    owPctHit.rect(owByLbl.x + 18, 28, 50, mbH).fill({ color: 0, alpha: 0.001 });
    owPctHit.eventMode = 'static'; owPctHit.cursor = 'pointer';
    owPctHit.on('pointerup', () => {
      if (useGameStore.getState().autoRunning || useGameStore.getState().auto.onWinMode === 'reset') return;
      const input = document.getElementById('mobile-auto-input') as HTMLInputElement | null;
      if (!input) return;
      input.value = String(useGameStore.getState().auto.winInc || '');
      input.placeholder = '0';
      input.dataset.field = 'winInc';
      showMobileAutoInput(input, owPctVal);
    });
    onWinCard.addChild(owPctHit);
    owReset.hitRect.on('pointerdown', () => {
      if (useGameStore.getState().autoRunning) return;
      useGameStore.getState().setAuto({ onWinMode: 'reset' });
      setModeBtnActive(owReset, true, mbW, mbH);
      setModeBtnActive(owIncrease, false, mbW + 10, mbH);
      updateAutoPanelRef.fn();
    });
    owIncrease.hitRect.on('pointerdown', () => {
      if (useGameStore.getState().autoRunning) return;
      useGameStore.getState().setAuto({ onWinMode: 'increase' });
      setModeBtnActive(owReset, false, mbW, mbH);
      setModeBtnActive(owIncrease, true, mbW + 10, mbH);
      updateAutoPanelRef.fn();
    });
    advContent.addChild(onWinCard);
    acY += AP_ADV_ROW_H + AP_GAP;

    // ── On Loss card ──
    const onLossCard = new PIXI.Container(); onLossCard.y = acY;
    onLossCard.addChild(apCardBg(contentW, AP_ADV_ROW_H));
    const olLbl = new PIXI.Text({ text: 'ON LOSS', style: apLblStyle });
    olLbl.x = 12; olLbl.y = 12;
    onLossCard.addChild(olLbl);
    const olReset = makeModeBtn('Reset', mbW, mbH);
    olReset.container.x = 12; olReset.container.y = 32;
    onLossCard.addChild(olReset.container);
    const olIncrease = makeModeBtn('Increase', mbW + 10, mbH);
    olIncrease.container.x = 12 + mbW + 5; olIncrease.container.y = 32;
    onLossCard.addChild(olIncrease.container);
    const olByLbl = new PIXI.Text({ text: 'by', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 13, fill: PANEL_LBL_COLOR, fontWeight: '600' } });
    olByLbl.x = owByLbl.x; olByLbl.y = 38;
    onLossCard.addChild(olByLbl);
    const olPctVal = new PIXI.Text({ text: '0', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 14, fill: 0xffffff, fontWeight: '700' } });
    olPctVal.x = owPctVal.x; olPctVal.y = 38;
    onLossCard.addChild(olPctVal);
    const olPctLbl = new PIXI.Text({ text: '%', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 13, fill: PANEL_LBL_COLOR, fontWeight: '600' } });
    olPctLbl.x = owPctLbl.x; olPctLbl.y = 38;
    onLossCard.addChild(olPctLbl);
    // Arrows for loss %
    const olUp = makeApArrow('▲', () => {
      const a = useGameStore.getState().auto;
      if (a.onLossMode === 'reset') return;
      useGameStore.getState().setAuto({ lossInc: Math.min((a.lossInc || 0) + 1, 1000) });
    });
    olUp.x = contentW - AP_ARR_W - 6; olUp.y = (AP_ADV_ROW_H - AP_ARR_H * 2 - 2) / 2;
    onLossCard.addChild(olUp);
    const olDown = makeApArrow('▼', () => {
      const a = useGameStore.getState().auto;
      if (a.onLossMode === 'reset') return;
      useGameStore.getState().setAuto({ lossInc: Math.max(0, (a.lossInc || 0) - 1) });
    });
    olDown.x = contentW - AP_ARR_W - 6; olDown.y = (AP_ADV_ROW_H - AP_ARR_H * 2 - 2) / 2 + AP_ARR_H + 2;
    onLossCard.addChild(olDown);
    const olPctHit = new PIXI.Graphics();
    olPctHit.rect(olByLbl.x + 18, 28, 50, mbH).fill({ color: 0, alpha: 0.001 });
    olPctHit.eventMode = 'static'; olPctHit.cursor = 'pointer';
    olPctHit.on('pointerup', () => {
      if (useGameStore.getState().autoRunning || useGameStore.getState().auto.onLossMode === 'reset') return;
      const input = document.getElementById('mobile-auto-input') as HTMLInputElement | null;
      if (!input) return;
      input.value = String(useGameStore.getState().auto.lossInc || '');
      input.placeholder = '0';
      input.dataset.field = 'lossInc';
      showMobileAutoInput(input, olPctVal);
    });
    onLossCard.addChild(olPctHit);
    olReset.hitRect.on('pointerdown', () => {
      if (useGameStore.getState().autoRunning) return;
      useGameStore.getState().setAuto({ onLossMode: 'reset' });
      setModeBtnActive(olReset, true, mbW, mbH);
      setModeBtnActive(olIncrease, false, mbW + 10, mbH);
      updateAutoPanelRef.fn();
    });
    olIncrease.hitRect.on('pointerdown', () => {
      if (useGameStore.getState().autoRunning) return;
      useGameStore.getState().setAuto({ onLossMode: 'increase' });
      setModeBtnActive(olReset, false, mbW, mbH);
      setModeBtnActive(olIncrease, true, mbW + 10, mbH);
      updateAutoPanelRef.fn();
    });
    advContent.addChild(onLossCard);
    acY += AP_ADV_ROW_H + AP_GAP;

    // ── Stop Profit / Stop Loss row ──
    const stopW = (contentW - 8) / 2;
    const stopCard = new PIXI.Container(); stopCard.y = acY;
    // Stop Profit
    const spCard = new PIXI.Container();
    spCard.addChild(apCardBg(stopW, AP_STOP_H));
    const cSign = useSessionStore.getState().currencySign;
    const spLbl = new PIXI.Text({ text: `STOP PROFIT (${cSign})`, style: { ...apLblStyle, fontSize: 11, letterSpacing: 1 } });
    spLbl.x = 10; spLbl.y = 12;
    spCard.addChild(spLbl);
    const spVal = new PIXI.Text({ text: '0', style: { ...apValStyle, fontSize: 16 } });
    spVal.x = 10; spVal.y = 32;
    spCard.addChild(spVal);
    const spUpA = makeApArrow('▲', () => {
      const a = useGameStore.getState().auto;
      useGameStore.getState().setAuto({ stopProfit: (a.stopProfit || 0) + 1 });
    });
    spUpA.x = stopW - AP_ARR_W - 6; spUpA.y = (AP_STOP_H - AP_ARR_H * 2 - 2) / 2;
    spCard.addChild(spUpA);
    const spDownA = makeApArrow('▼', () => {
      const a = useGameStore.getState().auto;
      useGameStore.getState().setAuto({ stopProfit: Math.max(0, (a.stopProfit || 0) - 1) });
    });
    spDownA.x = stopW - AP_ARR_W - 6; spDownA.y = (AP_STOP_H - AP_ARR_H * 2 - 2) / 2 + AP_ARR_H + 2;
    spCard.addChild(spDownA);
    const spHit = new PIXI.Graphics();
    spHit.rect(0, 0, stopW - AP_ARR_W - 10, AP_STOP_H).fill({ color: 0, alpha: 0.001 });
    spHit.eventMode = 'static'; spHit.cursor = 'pointer';
    spHit.on('pointerup', () => {
      if (useGameStore.getState().autoRunning) return;
      const input = document.getElementById('mobile-auto-input') as HTMLInputElement | null;
      if (!input) return;
      const v = useGameStore.getState().auto.stopProfit;
      input.value = v === 0 ? '' : String(v);
      input.placeholder = '0';
      input.dataset.field = 'stopProfit';
      showMobileAutoInput(input, spVal);
    });
    spCard.addChild(spHit);
    stopCard.addChild(spCard);
    // Stop Loss
    const slCard = new PIXI.Container(); slCard.x = stopW + 8;
    slCard.addChild(apCardBg(stopW, AP_STOP_H));
    const slLbl = new PIXI.Text({ text: `STOP LOSS (${cSign})`, style: { ...apLblStyle, fontSize: 11, letterSpacing: 1 } });
    slLbl.x = 10; slLbl.y = 12;
    slCard.addChild(slLbl);
    const slVal = new PIXI.Text({ text: '0', style: { ...apValStyle, fontSize: 16 } });
    slVal.x = 10; slVal.y = 32;
    slCard.addChild(slVal);
    const slUpA = makeApArrow('▲', () => {
      const a = useGameStore.getState().auto;
      useGameStore.getState().setAuto({ stopLoss: (a.stopLoss || 0) + 1 });
    });
    slUpA.x = stopW - AP_ARR_W - 6; slUpA.y = (AP_STOP_H - AP_ARR_H * 2 - 2) / 2;
    slCard.addChild(slUpA);
    const slDownA = makeApArrow('▼', () => {
      const a = useGameStore.getState().auto;
      useGameStore.getState().setAuto({ stopLoss: Math.max(0, (a.stopLoss || 0) - 1) });
    });
    slDownA.x = stopW - AP_ARR_W - 6; slDownA.y = (AP_STOP_H - AP_ARR_H * 2 - 2) / 2 + AP_ARR_H + 2;
    slCard.addChild(slDownA);
    const slHit = new PIXI.Graphics();
    slHit.rect(0, 0, stopW - AP_ARR_W - 10, AP_STOP_H).fill({ color: 0, alpha: 0.001 });
    slHit.eventMode = 'static'; slHit.cursor = 'pointer';
    slHit.on('pointerup', () => {
      if (useGameStore.getState().autoRunning) return;
      const input = document.getElementById('mobile-auto-input') as HTMLInputElement | null;
      if (!input) return;
      const v = useGameStore.getState().auto.stopLoss;
      input.value = v === 0 ? '' : String(v);
      input.placeholder = '0';
      input.dataset.field = 'stopLoss';
      showMobileAutoInput(input, slVal);
    });
    slCard.addChild(slHit);
    stopCard.addChild(slCard);
    advContent.addChild(stopCard);
    acY += AP_STOP_H + AP_GAP;

    const advContentH = acY;

    const startBtnY_base = apY; // base position for items below advanced

    // ── Session Profit card ──
    const sessionCard = new PIXI.Container();
    sessionCard.addChild(apCardBg(contentW, AP_CARD_H));
    const sessLbl = new PIXI.Text({ text: 'SESSION PROFIT', style: apLblStyle });
    sessLbl.x = 12; sessLbl.y = AP_CARD_H / 2; sessLbl.anchor.set(0, 0.5);
    sessionCard.addChild(sessLbl);
    const sessVal = new PIXI.Text({ text: `+${cSign}0.00`, style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 15, fill: 0x38d080, fontWeight: '700' } });
    sessVal.anchor.set(1, 0.5); sessVal.x = contentW - 12; sessVal.y = AP_CARD_H / 2;
    sessionCard.addChild(sessVal);
    sessionCard.visible = false;
    autoPanel.addChild(sessionCard);

    // ── No-pattern warning (disabled) ──
    const noPatternLbl = new PIXI.Text({ text: '', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: 10, fill: 0xc8a44a, fontWeight: '600' } });
    noPatternLbl.visible = false;
    autoPanel.addChild(noPatternLbl);

    // Layout helper: positions sessionCard, noPatternLbl based on advanced state
    const layoutAdvanced = (showAdv: boolean) => {
      advContent.visible = showAdv;
      let itemY = startBtnY_base;
      if (showAdv) itemY += advContentH;
      // sessionCard hidden — skip its space
      sessionCard.y = itemY;
      noPatternLbl.y = itemY + 6;
      // Resize canvas
      const totalAutoPanelH = itemY + 20;
      resizeMobileForAutoPanel(totalAutoPanelH);
    };

    // ── Resize canvas for auto panel ──
    const resizeMobileForAutoPanel = (autoPanelH: number) => {
      const app = appRef.current;
      if (!app) return;
      if (!autoTabActiveRef.current) return;
      // Always store the reapply ref so mode-switch/resize can call it later
      reapplyAutoPanelRef.current = () => resizeMobileForAutoPanel(autoPanelH);
      // Only apply canvas CSS when actually on mobile
      if (!isMobileRef.current) { scaleCanvas(); return; }
      const canvasH = CH_MOBILE + autoPanelH;
      app.renderer.resize(CW, canvasH);
      const wrap = canvasWrapRef.current;
      if (!wrap) return;
      // Use same scale as manual mode (fit CH_MOBILE portion to viewport)
      const wrapW = wrap.clientWidth || window.innerWidth;
      const maxH = window.innerHeight;
      const aspect = CW / CH_MOBILE;
      let manualW = wrapW;
      let manualH = Math.round(manualW / aspect);
      if (manualH > maxH) { manualH = maxH; manualW = Math.round(manualH * aspect); }
      // Scale factor: how the manual portion maps to CSS pixels
      const scale = manualW / CW;
      const canvas = app.canvas as HTMLCanvasElement;
      canvas.style.width = `${manualW}px`;
      canvas.style.height = `${Math.round(canvasH * scale)}px`;
      canvas.style.maxHeight = 'none';
      // Allow native vertical scrolling on touch devices
      canvas.style.touchAction = 'pan-y';
      // Clamp scroll so bottom over-scroll never reveals browser chrome
      if (!(canvas as any)._scrollClamp) {
        const clampScroll = () => {
          const gp = canvasWrapRef.current?.closest('#game-panel') as HTMLElement | null;
          if (!gp) return;
          const maxScroll = gp.scrollHeight - gp.clientHeight;
          if (gp.scrollTop >= maxScroll) {
            gp.scrollTop = maxScroll;
          }
        };
        canvas.addEventListener('touchmove', clampScroll, { passive: true });
        (canvas as any)._scrollClamp = clampScroll;
      }
      // Let canvas-wrap grow; scrolling enabled via CSS class on #game-panel
      wrap.style.flex = '0 0 auto';
      const gamePanel = wrap.closest('#game-panel') as HTMLElement | null;
      if (gamePanel) {
        gamePanel.classList.add('auto-panel-open');
      }
    };

    // Initial layout
    layoutAdvanced(useGameStore.getState().auto.autoAdvanced);
    updateAdvToggle(useGameStore.getState().auto.autoAdvanced);
    // Init mode buttons
    setModeBtnActive(owReset, useGameStore.getState().auto.onWinMode === 'reset', mbW, mbH);
    setModeBtnActive(owIncrease, useGameStore.getState().auto.onWinMode === 'increase', mbW + 10, mbH);
    setModeBtnActive(olReset, useGameStore.getState().auto.onLossMode === 'reset', mbW, mbH);
    setModeBtnActive(olIncrease, useGameStore.getState().auto.onLossMode === 'increase', mbW + 10, mbH);

    // ── Shared HTML input for auto fields ──
    const showMobileAutoInput = (input: HTMLInputElement, targetText: PIXI.Text) => {
      const canvas = appRef.current?.canvas as HTMLCanvasElement | null;
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const canvasH = appRef.current!.renderer.height / (appRef.current!.renderer.resolution || 1);
      const scaleX = rect.width / CW;
      const scaleY = rect.height / canvasH;
      // Get world position of targetText
      const worldPos = targetText.getGlobalPosition();
      input.style.position = 'fixed';
      input.style.left = `${rect.left + worldPos.x * scaleX - 20}px`;
      input.style.top = `${rect.top + worldPos.y * scaleY - 15}px`;
      input.style.width = `${80 * scaleX}px`;
      input.style.height = `${30 * scaleY}px`;
      input.style.opacity = '0';
      input.style.pointerEvents = 'auto';
      input.style.background = 'transparent';
      input.style.color = 'transparent';
      input.style.fontSize = '16px';
      input.style.border = 'none';
      input.style.borderRadius = '0';
      input.style.padding = '0';
      input.style.zIndex = '9999';
      input.style.outline = 'none';
      input.style.caretColor = 'transparent';
      input.style.fontFamily = 'Poppins, sans-serif';
      input.style.fontWeight = '700';
      // When canvas is touched while input is focused, blur the input so
      // the keyboard dismisses and the touch propagates to Pixi normally.
      const onCanvasTouch = () => {
        if (document.activeElement === input) input.blur();
      };
      canvas.addEventListener('touchstart', onCanvasTouch, { passive: true });
      canvas.addEventListener('mousedown', onCanvasTouch);
      const cleanup = () => {
        canvas.removeEventListener('touchstart', onCanvasTouch);
        canvas.removeEventListener('mousedown', onCanvasTouch);
        input.removeEventListener('blur', cleanup);
      };
      input.addEventListener('blur', cleanup);
      requestAnimationFrame(() => {
        input.focus();
        input.select();
      });
    };

    // Tab handlers: show/hide auto panel + resize canvas
    const showAutoPanel = () => {
      autoPanel.visible = true;
      const gs = useGameStore.getState();
      layoutAdvanced(gs.auto.autoAdvanced);
      updateAutoPanel();
    };
    const hideAutoPanel = () => {
      autoPanel.visible = false;
      reapplyAutoPanelRef.current = null;
      const app = appRef.current;
      if (app && isMobileRef.current) {
        app.renderer.resize(CW, CH_MOBILE);
        const canvas = app.canvas as HTMLCanvasElement;
        canvas.style.touchAction = '';
        // Remove scroll clamp listener
        if ((canvas as any)._scrollClamp) {
          canvas.removeEventListener('touchmove', (canvas as any)._scrollClamp);
          (canvas as any)._scrollClamp = null;
        }
        
        const wrap = canvasWrapRef.current;
        if (wrap) {
          wrap.style.flex = '';
        }
        scaleCanvas();
      }
    };

    // Update auto panel values from store
    const updateAutoPanel = () => {
      const gs = useGameStore.getState();
      const a = gs.auto;
      // Num bets
      numBetsVal.text = a.autoCount === 0 ? '∞ Infinite' : `${a.autoCount}`;
      numBetsVal.style.fill = a.autoCount === 0 ? 0xc8a44a : 0xffffff;
      nbUp.alpha = a.autoCount >= 99999 ? 0.3 : 1;
      nbUp.eventMode = a.autoCount >= 99999 ? 'none' : 'static';
      nbDown.alpha = a.autoCount === 0 ? 0.3 : 1;
      nbDown.eventMode = a.autoCount === 0 ? 'none' : 'static';
      // Cashout row — commented out for later use
      // const hasPattern = gs.autoPattern.some((c: number | null) => c !== null);
      // const maxRow = DIFF[a.autoDiff]?.rows ?? 9;
      // if (hasPattern) {
      //   cashoutVal.text = 'Pattern active';
      //   cashoutVal.style.fill = 0x4a7aaa;
      //   cashoutCard.alpha = 0.4;
      // } else if (a.autoCashoutRow === 0) {
      //   cashoutVal.text = 'Disabled';
      //   cashoutVal.style.fill = 0x4a7aaa;
      //   cashoutCard.alpha = 1;
      // } else {
      //   cashoutVal.text = `Row ${a.autoCashoutRow} / ${maxRow}`;
      //   cashoutVal.style.fill = 0xc8a44a;
      //   cashoutCard.alpha = 1;
      // }
      // Advanced — sync layout if toggle changed
      updateAdvToggle(a.autoAdvanced);
      if (advContent.visible !== a.autoAdvanced) {
        layoutAdvanced(a.autoAdvanced);
      }
      // On Win
      const winIsInc = a.onWinMode === 'increase';
      owPctVal.text = String(a.winInc || 0);
      owPctVal.visible = winIsInc;
      owByLbl.visible = winIsInc;
      owPctLbl.visible = winIsInc;
      owUp.visible = winIsInc;
      owDown.visible = winIsInc;
      owDown.alpha = (a.winInc || 0) === 0 ? 0.3 : 1;
      owDown.eventMode = (a.winInc || 0) === 0 ? 'none' : 'static';
      owPctHit.visible = winIsInc;
      setModeBtnActive(owReset, !winIsInc, mbW, mbH);
      setModeBtnActive(owIncrease, winIsInc, mbW + 10, mbH);
      // On Loss
      const lossIsInc = a.onLossMode === 'increase';
      olPctVal.text = String(a.lossInc || 0);
      olPctVal.visible = lossIsInc;
      olByLbl.visible = lossIsInc;
      olPctLbl.visible = lossIsInc;
      olUp.visible = lossIsInc;
      olDown.visible = lossIsInc;
      olDown.alpha = (a.lossInc || 0) === 0 ? 0.3 : 1;
      olDown.eventMode = (a.lossInc || 0) === 0 ? 'none' : 'static';
      olPctHit.visible = lossIsInc;
      setModeBtnActive(olReset, !lossIsInc, mbW, mbH);
      setModeBtnActive(olIncrease, lossIsInc, mbW + 10, mbH);
      // Stop values
      const cs = useSessionStore.getState().currencySign;
      spVal.text = a.stopProfit === 0 ? '0' : `${cs}${a.stopProfit}`;
      spDownA.alpha = a.stopProfit === 0 ? 0.3 : 1;
      spDownA.eventMode = a.stopProfit === 0 ? 'none' : 'static';
      slVal.text = a.stopLoss === 0 ? '0' : `${cs}${a.stopLoss}`;
      slDownA.alpha = a.stopLoss === 0 ? 0.3 : 1;
      slDownA.eventMode = a.stopLoss === 0 ? 'none' : 'static';
      // Session profit — disabled for now
      sessionCard.visible = false;
      // No pattern warning (disabled)
      noPatternLbl.visible = false;
      // Disable controls when running
      numBetsCard.alpha = 1;
      advCard.alpha = 1;
      advContent.alpha = 1;
      onWinCard.alpha = 1;
      onLossCard.alpha = 1;
      stopCard.alpha = 1;
      sessionCard.alpha = 1;
    };
    // Wire deferred ref NOW that updateAutoPanel is fully defined
    updateAutoPanelRef.fn = updateAutoPanel;
    // Wire tab handlers to show/hide auto panel
    manualHit.removeAllListeners('pointerdown');
    manualHit.on('pointerdown', () => {
      const gs = useGameStore.getState();
      if (gs.autoRunning || gs.gstate === 'playing' || gs.playLock) return;

      tabHighlight.clear();
      tabHighlight.roundRect(4, 4, tabW / 2 - 4, PANEL_TAB_H - 8, 6).fill({ color: 0x2a3a4a, alpha: 0.7 });
      manualLbl.style.fill = 0xffffff;
      autoLbl.style.fill = 0x8899aa;
      autoTabActiveRef.current = false;
      useGameStore.getState().setMobileAutoTab(false);
      hideAutoPanel();
      const gs2 = useGameStore.getState();
      refreshGrid(gs2.diff, gs2.gstate, gs2.curRow, gs2.revealed);
    });
    autoHit.removeAllListeners('pointerdown');
    autoHit.on('pointerdown', () => {
      const gs = useGameStore.getState();
      if (gs.autoRunning || gs.gstate === 'playing' || gs.playLock) return;

      if (gs.gstate === 'ended') {
        gs.setRgstate('playagain');
        gs.resetRound();
        gs.setGstate('idle');
        gs.setPlayLock(false);
        panelCooldownRef.current = false;
        hideResultOverlay();
        resetAnimationState();
        swapDragonSprite(false);
        showFlameEffects(false);
        stopLoseSound();
        buildGrid(gs.diff);
        refreshGrid(gs.diff, 'idle', 0, {});
      }

      tabHighlight.clear();
      tabHighlight.roundRect(tabW / 2, 4, tabW / 2 - 4, PANEL_TAB_H - 8, 6).fill({ color: 0x2a3a4a, alpha: 0.7 });
      manualLbl.style.fill = 0x8899aa;
      autoLbl.style.fill = 0xffffff;
      autoTabActiveRef.current = true;
      useGameStore.getState().setMobileAutoTab(true);
      showAutoPanel();
      const gs2 = useGameStore.getState();
      refreshGrid(gs2.diff, gs2.gstate, gs2.curRow, gs2.revealed);
    });

    // Store refs for updateMobilePanel
    panelTextsRef.current.autoPanel = autoPanel;
    panelTextsRef.current.updateAutoPanel = updateAutoPanel;
    panelTextsRef.current.showAutoPanel = showAutoPanel;
    panelTextsRef.current.hideAutoPanel = hideAutoPanel;
    panelTextsRef.current.onAutoToggle = onAutoToggleRef;
    panelTextsRef.current.manualHit = manualHit;
    panelTextsRef.current.autoHit = autoHit;
    panelTextsRef.current.manualLbl = manualLbl;
    panelTextsRef.current.autoLbl = autoLbl;
    panelTextsRef.current.tabHighlight = tabHighlight;
    panelTextsRef.current.tabW = tabW;

    // Restore auto tab if it was active before reload
    if (useGameStore.getState().mobileAutoTab) {
      tabHighlight.clear();
      tabHighlight.roundRect(tabW / 2, 4, tabW / 2 - 4, PANEL_TAB_H - 8, 6).fill({ color: 0x2a3a4a, alpha: 0.7 });
      manualLbl.style.fill = 0x8899aa;
      autoLbl.style.fill = 0xffffff;
      autoTabActiveRef.current = true;
      showAutoPanel();
    }

    // ── Create shared HTML input for auto fields ──
    if (!document.getElementById('mobile-auto-input')) {
      const inp = document.createElement('input');
      inp.id = 'mobile-auto-input';
      inp.type = 'text';
      inp.inputMode = 'numeric';
      inp.style.opacity = '0';
      inp.style.pointerEvents = 'none';
      inp.style.position = 'fixed';
      inp.style.width = '1px';
      inp.style.height = '1px';
      inp.style.zIndex = '9999';
      document.body.appendChild(inp);
      inp.addEventListener('keydown', (e) => {
        if (['e', 'E', '-', '+'].includes(e.key)) e.preventDefault();
        if (inp.dataset.field === 'autoCount' && e.key === '.') e.preventDefault();
      });
      inp.addEventListener('input', () => {
        const field = inp.dataset.field;
        if (!field) return;
        if (field === 'autoCount') {
          inp.value = inp.value.replace(/[^0-9]/g, '');
          const parsed = parseInt(inp.value, 10);
          const clamped = isNaN(parsed) || parsed < 0 ? 0 : Math.min(parsed, 99999);
          useGameStore.getState().setAuto({ autoCount: clamped });
        } else if (field === 'autoCashoutRow') {
          inp.value = inp.value.replace(/[^0-9]/g, '');
          const parsed = parseInt(inp.value, 10);
          const maxRow = DIFF[useGameStore.getState().auto.autoDiff]?.rows ?? 9;
          const clamped = isNaN(parsed) || parsed < 0 ? 0 : Math.min(parsed, maxRow);
          useGameStore.getState().setAuto({ autoCashoutRow: clamped });
        } else {
          inp.value = inp.value.replace(/[^0-9.]/g, '');
          const firstDot = inp.value.indexOf('.');
          if (firstDot !== -1) inp.value = inp.value.slice(0, firstDot + 1) + inp.value.slice(firstDot + 1).replace(/\./g, '');
          const dotIdx = inp.value.indexOf('.');
          if (dotIdx !== -1 && inp.value.length - dotIdx - 1 > 2) inp.value = inp.value.slice(0, dotIdx + 3);
          let parsed = parseFloat(inp.value) || 0;
          if ((field === 'winInc' || field === 'lossInc') && parsed > 1000) { parsed = 1000; inp.value = '1000'; }
          if ((field === 'stopProfit' || field === 'stopLoss') && parsed > 999999.99) { parsed = 999999.99; inp.value = '999999.99'; }
          useGameStore.getState().setAuto({ [field]: parsed });
        }
        updateAutoPanel();
      });
      inp.addEventListener('blur', () => {
        inp.style.opacity = '0';
        inp.style.pointerEvents = 'none';
        inp.style.width = '1px';
        inp.style.height = '1px';
        updateAutoPanel();
      });
    }

    // ── Create mobile bet input ──
    if (!document.getElementById('mobile-bet-input')) {
      const betInp = document.createElement('input');
      betInp.id = 'mobile-bet-input';
      betInp.type = 'text';
      betInp.inputMode = 'decimal';
      betInp.style.opacity = '0';
      betInp.style.pointerEvents = 'none';
      betInp.style.position = 'fixed';
      betInp.style.width = '1px';
      betInp.style.height = '1px';
      betInp.style.zIndex = '9999';
      document.body.appendChild(betInp);
      betInp.addEventListener('keydown', (e) => {
        if (['e', 'E', '-', '+'].includes(e.key)) e.preventDefault();
      });
      betInp.addEventListener('input', () => {
        let raw = betInp.value;
        raw = raw.replace(/[^0-9.]/g, '');
        const firstDot = raw.indexOf('.');
        if (firstDot !== -1) {
          raw = raw.slice(0, firstDot + 1) + raw.slice(firstDot + 1).replace(/\./g, '');
        }
        raw = raw.replace(/^0+(\d)/, '$1');
        if (/^0{2,}$/.test(raw)) raw = '0';
        const dotIdx = raw.indexOf('.');
        if (dotIdx !== -1 && raw.length - dotIdx - 1 > 2) {
          raw = raw.slice(0, dotIdx + 3);
        }
        betInp.value = raw;
        const t = panelTextsRef.current;
        const parsed = parseFloat(raw);
        const insuff = panelTextsRef.current?.insuffText as PIXI.Text | undefined;
        if (!isNaN(parsed)) {
          const gs = useGameStore.getState();
          const effMax = gs.userMaxBet > 0 ? Math.min(gs.userMaxBet, gs.maxBet) : gs.maxBet;
          const maxVal = Math.min(effMax, gs.balance);
          if (parsed > maxVal) {
            betInp.value = parseFloat(maxVal.toFixed(2)).toString();
            if (t?.betText) t.betText.text = parseFloat(maxVal.toFixed(2)).toString();
            onBetChangeRef.current?.(maxVal);
            if (insuff) {
              insuff.text = parsed > gs.balance ? 'Insufficient funds' : 'Max bet is ' + effMax.toFixed(2) + '!';
              insuff.visible = true;
              setTimeout(() => { insuff.visible = false; }, 2000);
            }
            return;
          }
          if (parsed > 0 && parsed < gs.minBet) {
            if (insuff) {
              insuff.text = 'Min bet is ' + gs.minBet.toFixed(2) + '!';
              insuff.visible = true;
              setTimeout(() => { insuff.visible = false; }, 2000);
            }
            if (t?.betText) t.betText.text = raw || '0.00';
            onBetChangeRef.current?.(parsed);
            return;
          }
          if (t?.betText) t.betText.text = raw || '0.00';
          if (parsed >= gs.minBet && parsed <= maxVal) {
            onBetChangeRef.current?.(parseFloat(parsed.toFixed(2)));
          } else {
            onBetChangeRef.current?.(parsed);
          }
        } else {
          if (t?.betText) t.betText.text = raw || '0.00';
          onBetChangeRef.current?.(0);
        }
      });
      betInp.addEventListener('blur', () => {
        if (Date.now() - betInputOpenedAt < 300) {
          setTimeout(() => { betInp.focus(); }, 50);
          return;
        }
        const raw = betInp.value.replace(/^0+(\d)/, '$1');
        const parsed = parseFloat(raw);
        const bal = useGameStore.getState().balance;
        const gs = useGameStore.getState();
        const effMaxBlur = gs.userMaxBet > 0 ? Math.min(gs.userMaxBet, gs.maxBet) : gs.maxBet;
        if (!isNaN(parsed) && parsed >= gs.minBet) {
          const clamped = Math.min(parseFloat(parsed.toFixed(2)), bal, effMaxBlur);
          if (clamped !== parseFloat(parsed.toFixed(2))) {
            betInp.value = clamped.toString();
          }
          onBetChangeRef.current?.(clamped);
          const t = panelTextsRef.current;
          if (t?.betText) {
            const formatted = clamped >= 1000
              ? clamped.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
              : betInp.value;
            t.betText.text = formatted;
          }
        }
        betInp.style.opacity = '0';
        betInp.style.pointerEvents = 'none';
        betInp.style.width = '1px';
        betInp.style.height = '1px';
      });
    }

    document.fonts.ready.then(() => {
      balText.text = balText.text;
      profitText.text = profitText.text;
      profitLbl.text = profitLbl.text;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        balText.text = balText.text;
        const maxBalW = midW - PANEL_BAL_AMT_RIGHT - PANEL_COIN_SIZE - 8;
        if (balText.width > maxBalW) {
          balText.scale.x = maxBalW / balText.width;
        } else {
          balText.scale.x = 1;
        }
        balCoin.x = PANEL_BAL_AMT_RIGHT + balText.width + PANEL_COIN_SIZE / 2 + 4;
        profitCoin.x = Math.min(profitText.x + profitText.width / 2 + PANEL_PROFIT_COIN_GAP + PANEL_PROFIT_COIN_X_OFFSET, maxCoinX);
        multText.x = botSideW - PANEL_PROFIT_MULT_RIGHT;
      }));
    });

    // ── Play Button (centered in gap between Balance/Random & Bet/Profit rows) ──────
    const playX = CW / 2;
    const playY = playBtnYY - PANEL_ROW_GAP / 2 + PLAY_BTN_Y_OFFSET;
    let playCircle: PIXI.Sprite | PIXI.Graphics;
    if (TEX.play_btn) {
      playCircle = new PIXI.Sprite(TEX.play_btn);
      playCircle.anchor.set(0.5);
      playCircle.width = PLAY_R * 2;
      playCircle.height = PLAY_R * 2;
    } else {
      const g = new PIXI.Graphics();
      g.circle(0, 0, PLAY_R + 4).fill({ color: 0xEAFF00, alpha: 0.3 });
      g.circle(0, 0, PLAY_R).fill({ color: 0xEAFF00 });
      g.circle(0, 0, PLAY_R - 8).fill({ color: 0xf5ff80, alpha: 0.5 });
      playCircle = g;
    }
    playCircle.x = playX; playCircle.y = playY;
    playCircle.eventMode = 'static'; playCircle.cursor = 'pointer';
    playCircle.on('pointerdown', () => {
      const gs = useGameStore.getState();
      if (autoTabActiveRef.current && gs.autoRunning) {
        // Only allow stopping between rounds (not mid-play)
        if (gs.gstate === 'playing') return;
        onAutoToggleRef.current?.();
        return;
      }
      if (panelCooldownRef.current) return;
      if (autoTabActiveRef.current) {
        // Auto tab: play button starts autobet
        if (gs.gstate === 'playing') return;
        onAutoToggleRef.current?.();
      } else if (gs.gstate === 'playing') {
        onRandomRef.current?.();
      } else {
        onPlayActionRef.current?.();
      }
    });
    panelLayer.addChild(playCircle);

    // Play triangle (only needed if no play_btn texture)
    const playTriangle = new PIXI.Graphics();
    if (!TEX.play_btn) {
      playTriangle.poly([
        { x: -10, y: -14 },
        { x: -10, y: 14 },
        { x: 16, y: 0 },
      ]).fill({ color: 0x1c2e00 });
    }
    playTriangle.x = playX + 3; playTriangle.y = playY;
    panelLayer.addChild(playTriangle);

    // Cash-out coin icon (hidden by default, shown when canCash)
    let playCoin: PIXI.Sprite | PIXI.Text;
    if (TEX.gcoin) {
      playCoin = new PIXI.Sprite(TEX.gcoin);
      playCoin.width = PLAY_COIN_SIZE; playCoin.height = PLAY_COIN_SIZE;
      playCoin.anchor.set(0.5);
    } else {
      playCoin = new PIXI.Text({ text: '💰', style: { fontSize: PLAY_LABEL_FONT } });
      (playCoin as PIXI.Text).anchor.set(0.5);
    }
    playCoin.x = playX; playCoin.y = playY - 10;
    playCoin.visible = false;
    panelLayer.addChild(playCoin);

    // Cash-out amount text (hidden by default)
    const playAmtText = new PIXI.Text({ text: '', style: { fontFamily: 'Poppins, Verdana, sans-serif', fontSize: PLAY_AMT_FONT, fill: 0x1c2e00, fontWeight: '800' } });
    playAmtText.anchor.set(0.5); playAmtText.x = playX; playAmtText.y = playY + 14;
    playAmtText.visible = false;
    panelLayer.addChild(playAmtText);

    // Add dropdown overlay last so it renders on top of everything
    panelLayer.addChild(dropdownContainer);

    // Store all refs
    // ── Mobile bet input wiring ──
    const mobileBetInput = document.getElementById('mobile-bet-input') as HTMLInputElement | null;
    if (mobileBetInput) {
      mobileBetInput.value = String(useGameStore.getState().bet);

      mobileBetInput.addEventListener('keydown', (e) => {
        if (['e', 'E', '-', '+'].includes(e.key)) e.preventDefault();
      });
      mobileBetInput.addEventListener('input', () => {
        let raw = mobileBetInput.value;
        raw = raw.replace(/[^0-9.]/g, '');
        const firstDot = raw.indexOf('.');
        if (firstDot !== -1) raw = raw.slice(0, firstDot + 1) + raw.slice(firstDot + 1).replace(/\./g, '');
        raw = raw.replace(/^0+(\d)/, '$1');
        if (/^0{2,}$/.test(raw)) raw = '0';
        const dotIdx = raw.indexOf('.');
        if (dotIdx !== -1 && raw.length - dotIdx - 1 > 2) {
          raw = raw.slice(0, dotIdx + 3);
        }
        mobileBetInput.value = raw;
        const parsed = parseFloat(raw);
        const insuff = panelTextsRef.current?.insuffText as PIXI.Text | undefined;
        if (!isNaN(parsed)) {
          const gs = useGameStore.getState();
          const effMax2 = gs.userMaxBet > 0 ? Math.min(gs.userMaxBet, gs.maxBet) : gs.maxBet;
          const maxVal = Math.min(effMax2, gs.balance);
          const t2 = panelTextsRef.current;
          if (parsed > maxVal) {
            const clampedStr2 = parseFloat(maxVal.toFixed(2)).toString();
            mobileBetInput.value = clampedStr2;
            if (t2?.betText) t2.betText.text = clampedStr2;
            onBetChangeRef.current?.(maxVal);
            if (insuff) {
              insuff.text = parsed > gs.balance ? 'Insufficient funds' : 'Max bet is ' + effMax2.toFixed(2) + '!';
              insuff.visible = true;
              setTimeout(() => { insuff.visible = false; }, 2000);
            }
            return;
          }
          if (parsed > 0 && parsed < gs.minBet) {
            if (insuff) {
              insuff.text = 'Min bet is ' + gs.minBet.toFixed(2) + '!';
              insuff.visible = true;
              setTimeout(() => { insuff.visible = false; }, 2000);
            }
            if (t2?.betText) t2.betText.text = raw || '0.00';
            onBetChangeRef.current?.(parsed);
            return;
          }
          if (t2?.betText) t2.betText.text = raw || '0.00';
          if (parsed >= gs.minBet && parsed <= maxVal) {
            onBetChangeRef.current?.(parseFloat(parsed.toFixed(2)));
          } else {
            onBetChangeRef.current?.(parsed);
          }
        } else {
          const t2 = panelTextsRef.current;
          if (t2?.betText) t2.betText.text = raw || '0.00';
          onBetChangeRef.current?.(0);
        }
      });

      mobileBetInput.addEventListener('blur', () => {
        const parsed = parseFloat(mobileBetInput.value);
        const bal = useGameStore.getState().balance;
        const gs = useGameStore.getState();
        const effMaxMobileBlur = gs.userMaxBet > 0 ? Math.min(gs.userMaxBet, gs.maxBet) : gs.maxBet;
        if (!isNaN(parsed) && parsed >= gs.minBet) {
          const clamped = Math.min(parsed, bal, effMaxMobileBlur);
          if (clamped !== parsed) {
            mobileBetInput.value = clamped.toString();
          }
          onBetChangeRef.current?.(clamped);
        }
        // Hide input after blur
        mobileBetInput.style.opacity = '0';
        mobileBetInput.style.pointerEvents = 'none';
        mobileBetInput.style.width = '1px';
        mobileBetInput.style.height = '1px';
        });
    }

    // Make betText tappable to open input
    betText.eventMode = 'static';
    betText.cursor = 'pointer';
    betCoin.eventMode = 'static';
    betCoin.cursor = 'pointer';

    let betInputOpenedAt = 0;
    const openBetInput = () => {
      const input = document.getElementById('mobile-bet-input') as HTMLInputElement | null;
      if (!input) return;
      const gs = useGameStore.getState();
      if (gs.gstate === 'playing') return;

      // Position input over the bet text area
      const canvas = appRef.current?.canvas as HTMLCanvasElement | null;
      if (!canvas) return;
      const canvasRect = canvas.getBoundingClientRect();
      const scaleX = canvasRect.width / CW;
      const scaleY = canvasRect.height / (isMobileRef.current ? CH_MOBILE : CH);

      // Get betText world position
      const betCardScreenX = canvasRect.left + (px + PANEL_PX) * scaleX;
      const betCardScreenY = canvasRect.top + (CH - PANEL_Y_OFFSET + yy) * scaleY;

      input.style.position = 'fixed';
      input.style.left = `${betCardScreenX}px`;
      input.style.top = `${betCardScreenY}px`;
      input.style.width = `${botSideW * scaleX * 0.7}px`;
      input.style.height = `${PANEL_BET_AMT_FONT * 2 * scaleY}px`;
      input.style.opacity = '0';
      input.style.pointerEvents = 'auto';
      input.style.background = 'transparent';
      input.style.color = 'transparent';
      input.style.fontSize = '16px';
      input.style.border = 'none';
      input.style.borderRadius = '0';
      input.style.padding = '0';
      input.style.zIndex = '9999';
      input.style.outline = 'none';
      input.style.caretColor = 'transparent';
      input.value = parseFloat(gs.bet.toFixed(2)).toString();
      betInputOpenedAt = Date.now();
      input.focus();
      input.setSelectionRange(0, input.value.length);
    };

    betText.on('pointerup', openBetInput);
    betCoin.on('pointerup', openBetInput);

    panelTextsRef.current = {
      ...panelTextsRef.current,
      balanceText: balText,
      balanceCoin: balCoin,
      betText: betText,
      diffText: diffText,
      multText: multText,
      profitLbl: profitLbl,
      profitText: profitText,
      profitCoin: profitCoin,
      playCircle: playCircle,
      playTriangle: playTriangle,
      playCoin: playCoin,
      playAmtText: playAmtText,
      randomBtn: randomBtn,
      rndLbl: rndLbl,
      rndBgSprite: rndBgSprite,
      diffHit: diffHit,
      diffCard: diffCard,
      profitCardW: botSideW,
      balanceCardW: midW,
      autoHit: autoHit,
      autoLbl: autoLbl,
      tabHighlight: tabHighlight,
      manualLbl: manualLbl,
      tabW: tabW,
    };
  }, []);

  interface PanelState {
    balance: number;
    bet: number;
    diff: Difficulty;
    gstate: GameState;
    curMult: number;
    curWin: number;
  }

  const updateMobilePanel = useCallback((state: PanelState) => {
    const t = panelTextsRef.current;

     if (t.balanceText) {
      const maxBalW = (t.balanceCardW || 244) - PANEL_BAL_AMT_RIGHT - PANEL_COIN_SIZE - PANEL_COIN_GAP - 8;
      t.balanceText.style = new PIXI.TextStyle({
        fontFamily: 'Poppins, Verdana, sans-serif',
        fontSize: PANEL_AMT_FONT,
        fill: PANEL_GOLD_COLOR,
        fontWeight: '700',
      });
      t.balanceText.text = state.balance.toFixed(2);
      t.balanceText.scale.x = 1;
      const applyBalScale = () => {
        if (!t.balanceText) return;
        t.balanceText.text = t.balanceText.text;
        const actualWidth = t.balanceText.width;
        if (actualWidth > maxBalW) {
          t.balanceText.scale.x = maxBalW / actualWidth;
        } else {
          t.balanceText.scale.x = 1;
        }
        if (t.balanceCoin) {
          t.balanceCoin.x =
            t.balanceText.x +
            t.balanceText.width * t.balanceText.scale.x +
            PANEL_COIN_SIZE / 2 + 4;
        }
      };
      if (poppinsLoadedRef.current) {
        applyBalScale();
      } else {
        document.fonts.load(`700 ${PANEL_AMT_FONT}px Poppins`).then(() => {
          poppinsLoadedRef.current = true;
          requestAnimationFrame(applyBalScale);
        });
      }
    }

    // Keep hidden input in sync — skip if user is actively editing or value unchanged
    const mobileInput = document.getElementById('mobile-bet-input') as HTMLInputElement | null;
    const betInputFocused = mobileInput && document.activeElement === mobileInput;
    const skipBetSync = skipBetSyncRef.current;
    if (skipBetSync) skipBetSyncRef.current = false;
    if (mobileInput && !betInputFocused && !skipBetSync) {
      const curParsed = parseFloat(mobileInput.value);
      if (isNaN(curParsed) || curParsed !== parseFloat(state.bet.toFixed(2))) {
        mobileInput.value = parseFloat(state.bet.toFixed(2)).toString();
      }
    }

    if (t.betText && !betInputFocused && !skipBetSync) {
      const curVal = parseFloat((t.betText as PIXI.Text).text.replace(/,/g, ''));
      const newVal = parseFloat(state.bet.toFixed(2));
      const formatted = (isNaN(curVal) || curVal !== newVal)
        ? (state.bet >= 1000
          ? state.bet.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
          : parseFloat(state.bet.toFixed(2)).toString())
        : (t.betText as PIXI.Text).text;
      const baseFont = (t.betText as any)._baseFont ?? PANEL_BET_AMT_FONT;
      const newSize = formatted.length > 10
        ? baseFont * 0.65
        : formatted.length > 7
        ? baseFont * 0.8
        : baseFont;
      // Reassign full style object to force PixiJS re-render
      t.betText.style = new PIXI.TextStyle({
        fontFamily: 'Poppins, Verdana, sans-serif',
        fontSize: newSize,
        fill: PANEL_GOLD_COLOR,
        fontWeight: '700',
      });
      t.betText.text = formatted;
    }
    if (t.diffText) {
      t.diffText.text = state.diff;
      if (t.updateDropdownChecks) t.updateDropdownChecks(state.diff);
      // Close dropdown during play
      if (t.diffDropdown && state.gstate === 'playing') t.diffDropdown.visible = false;
    }
    if (t.multText) {
      t.multText.text = `(${state.curMult.toFixed(2)}×)`;
      if (t.profitCardW) t.multText.x = t.profitCardW - PANEL_PROFIT_MULT_RIGHT;
    }
    if (t.profitText) {
      const maxProfitW = (t.profitCardW || 192) - PANEL_PROFIT_INNER_PX * 2;
      t.profitText.style = new PIXI.TextStyle({
        fontFamily: 'Poppins, Verdana, sans-serif',
        fontSize: PANEL_PROFIT_AMT_FONT,
        fill: PANEL_GOLD_COLOR,
        fontWeight: '700',
      });
      t.profitText.text = state.curWin.toFixed(2);
      t.profitText.scale.x = 1;
      const applyProfitScale = () => {
        if (!t.profitText) return;
        t.profitText.text = t.profitText.text;
        const actualWidth = t.profitText.width;
        if (actualWidth > maxProfitW) {
          t.profitText.scale.x = maxProfitW / actualWidth;
        } else {
          t.profitText.scale.x = 1;
        }
        if (t.profitCoin) {
          const maxX = (t.profitCardW || 192) - PANEL_COIN_SIZE / 2 - 6;
          t.profitCoin.x = Math.min(
            t.profitText.x + t.profitText.width * t.profitText.scale.x / 2 + PANEL_PROFIT_COIN_GAP + PANEL_PROFIT_COIN_X_OFFSET,
            maxX
          );
        }
      };
      if (poppinsLoadedRef.current) {
        applyProfitScale();
      } else {
        document.fonts.load(`700 ${PANEL_PROFIT_AMT_FONT}px Poppins`).then(() => {
          poppinsLoadedRef.current = true;
          requestAnimationFrame(applyProfitScale);
        });
      }
    }

    const playing = state.gstate === 'playing';
    const canCash = playing && state.curMult > 1;
    const disabled = (playing && !canCash) || panelCooldownRef.current;
    const autoRunning = useGameStore.getState().autoRunning;
    // Sync mobile tab visual with store (handles LeftPanel → mobile sync)
    const storeAutoTab = useGameStore.getState().mobileAutoTab;
    const instantBetOn = useGameStore.getState().instantBet;
    // instantBet=false is an explicit user override — it wins over mobileAutoTab
    const desiredAutoActive = instantBetOn === false ? false : (storeAutoTab || !!instantBetOn);
    if (desiredAutoActive !== autoTabActiveRef.current) {
      console.log('[updateMobilePanel] ref override:', autoTabActiveRef.current, '->', desiredAutoActive,
        '| instantBetOn=', instantBetOn, '| storeAutoTab=', storeAutoTab);
      autoTabActiveRef.current = desiredAutoActive;
      if (t.tabHighlight && t.tabW) {
        t.tabHighlight.clear();
        if (storeAutoTab) {
          t.tabHighlight.roundRect(t.tabW / 2, 4, t.tabW / 2 - 4, PANEL_TAB_H - 8, 6).fill({ color: 0x2a3a4a, alpha: 0.7 });
        } else {
          t.tabHighlight.roundRect(4, 4, t.tabW / 2 - 4, PANEL_TAB_H - 8, 6).fill({ color: 0x2a3a4a, alpha: 0.7 });
        }
      }
      if (t.manualLbl) t.manualLbl.style.fill = storeAutoTab ? 0x8899aa : 0xffffff;
      if (t.autoLbl) t.autoLbl.style.fill = storeAutoTab ? 0xffffff : 0x8899aa;
    }
    const autoTab = autoTabActiveRef.current;
    const manualPlaying = playing && !autoRunning;
    const autoPlaying = playing || autoRunning;

    // Disable tab switching while playing (manual or auto)
    if (t.autoHit) {
      t.autoHit.eventMode = manualPlaying ? 'none' : 'static';
    }
    if (t.autoLbl) {
      t.autoLbl.alpha = manualPlaying ? 0.35 : 1;
    }
    if (t.manualHit) {
      t.manualHit.eventMode = autoPlaying ? 'none' : 'static';
    }
    if (t.manualLbl) {
      t.manualLbl.alpha = autoPlaying ? 0.35 : 1;
    }

    // Random Pick card: show "CASHOUT" only after picking a tile (canCash), hidden in autobet
    const showCashout = canCash && !autoRunning;
    if (t.rndLbl) {
      t.rndLbl.visible = showCashout;
      if (showCashout) {
        t.rndLbl.style.fill = 0x000000;
      } else {
        t.rndLbl.style.fill = 0xffffff;
      }
    }
    if (t.randomBtn) {
      t.randomBtn.alpha = showCashout ? 1 : 0.4;
      t.randomBtn.eventMode = showCashout ? 'static' : 'none';
    }
    // Swap rndCard background: checkout_active when cashout available, default otherwise
    const TEX_RND = texRef.current;
    if (t.rndBgSprite && TEX_RND.checkout_active && TEX_RND.randompic_bg) {
      if (showCashout) {
        t.rndBgSprite.texture = TEX_RND.checkout_active;
      } else {
        t.rndBgSprite.texture = TEX_RND.randompic_bg;
      }
    }

    // Play button: adapt based on auto tab state
    const TEX = texRef.current;
    if (t.playCircle) {
      if (autoTab && autoRunning) {
        // Auto running: stop — always looks full opacity but only clickable between rounds
        t.playCircle.alpha = 1;
        t.playCircle.eventMode = 'static';
        if (t.playCircle instanceof PIXI.Sprite && TEX.stop_btn) {
          t.playCircle.texture = TEX.stop_btn;
          t.playCircle.tint = 0xffffff;
        }
      } else if (autoTab) {
        // Auto tab idle: use play_btn_empty
        t.playCircle.alpha = disabled ? 0.45 : 1;
        t.playCircle.eventMode = 'static';
        if (t.playCircle instanceof PIXI.Sprite && TEX.play_btn_empty) {
          t.playCircle.texture = TEX.play_btn_empty;
          t.playCircle.tint = 0xffffff;
        }
      } else if (playing) {
        t.playCircle.alpha = 1;
        if (t.playCircle instanceof PIXI.Sprite && TEX.play_btn_empty) {
          t.playCircle.texture = TEX.play_btn_empty;
          t.playCircle.tint = 0xffffff;
        }
      } else {
        t.playCircle.alpha = disabled ? 0.45 : 1;
        if (t.playCircle instanceof PIXI.Sprite && TEX.play_btn) {
          t.playCircle.texture = TEX.play_btn;
          t.playCircle.tint = 0xffffff;
        }
      }
    }
    if (t.playTriangle && t.playCoin && t.playAmtText) {
      if (autoTab && autoRunning) {
        // Auto running: show STOP text
        t.playTriangle.visible = false;
        t.playCoin.visible = false;
        t.playAmtText.visible = true;
        t.playAmtText.text = 'STOP';
        t.playAmtText.style.fill = 0xffffff;
        t.playAmtText.style.fontSize = PLAY_AUTO_FONT;
        t.playAmtText.style.fontWeight = '800';
        t.playAmtText.style.align = 'center';
        t.playAmtText.y = (t.playCircle?.y ?? 0);
      } else if (autoTab && !playing) {
        // Auto tab idle: show AUTO label
        t.playTriangle.visible = false;
        t.playCoin.visible = false;
        t.playAmtText.visible = true;
        t.playAmtText.text = 'AUTO';
        t.playAmtText.style.fill = 0xffffff;
        t.playAmtText.style.fontSize = PLAY_AUTO_FONT;
        t.playAmtText.style.fontWeight = '800';
        t.playAmtText.style.align = 'center';
        t.playAmtText.y = (t.playCircle?.y ?? 0);
      } else if (playing) {
        // Manual play: show RANDOM PICK
        t.playTriangle.visible = false;
        t.playCoin.visible = false;
        t.playAmtText.visible = true;
        t.playAmtText.text = 'RANDOM\nPICK';
        t.playAmtText.style.fill = 0xffffff;
        t.playAmtText.style.fontSize = 15;
        t.playAmtText.style.fontWeight = '800';
        t.playAmtText.style.align = 'center';
        t.playAmtText.y = (t.playCircle?.y ?? 0);
      } else {
        // Idle: show play triangle
        t.playTriangle.visible = true;
        t.playCoin.visible = false;
        t.playAmtText.visible = false;
      }
    }
    // Disable arrows and diff during play or autobet
    const disableBet = playing || autoRunning;
    const curBet = useGameStore.getState().bet;
    const _gsArrow = useGameStore.getState();
    const _effMaxArrow = _gsArrow.userMaxBet > 0 ? Math.min(_gsArrow.userMaxBet, _gsArrow.maxBet) : _gsArrow.maxBet;
    const upLimitDim = parseFloat((curBet + 1).toFixed(2)) > _effMaxArrow || parseFloat((curBet + 1).toFixed(2)) > _gsArrow.balance;
    const downLimitDim = curBet <= useGameStore.getState().minBet;
    if (t.upArrow) { t.upArrow.alpha = (disableBet || upLimitDim) ? 0.3 : 1; t.upArrow.eventMode = disableBet ? 'none' : 'static'; }
    if (t.downArrow) { t.downArrow.alpha = (disableBet || downLimitDim) ? 0.3 : 1; t.downArrow.eventMode = disableBet ? 'none' : 'static'; }
    if (t.diffHit) { t.diffHit.eventMode = disableBet ? 'none' : 'static'; }
    if (t.diffCard) { t.diffCard.alpha = disableBet ? 0.45 : 1; }

    // Sync auto panel when auto tab is active
    if (autoTabActiveRef.current) {
      if (isMobileRef.current && t.showAutoPanel) {
        // Always re-apply auto panel layout + canvas resize + overflow CSS
        // Handles: LeftPanel→auto sync, reload, viewport changes
        t.showAutoPanel();
      } else if (t.updateAutoPanel) {
        t.updateAutoPanel();
      }
    }
  }, []);

  return {
    buildGrid,
    refreshGrid,
    buildVignette,
    buildStoneBackground,
    buildMobilePanel,
    updateMobilePanel,
    loadTextures,
    preloadSounds,
    spawnFX,
    spawnWinCelebration,
    spawnLoseExplosion,
    screenShake,
    swapDragonSprite,
    showFlameEffects,
    playNormalBgSound,
    stopNormalBgSound,
    playPlaceBetSound,
    playGameActiveSound,
    stopGameActiveSound,
    playLoseSound,
    stopLoseSound,
    playEggSound,
    scaleCanvas,
    showResultOverlay,
    hideResultOverlay,
    resetAnimationState,
    updateAllSoundVolumes,
    texRef,
    panelCooldownRef,
    autoTabActiveRef,
    pendingTileRef,
    panelTextsRef,
    appReady: !!appRef.current,
  };
}