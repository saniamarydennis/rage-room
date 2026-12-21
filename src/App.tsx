import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { LegalModal, type LegalTab } from './components/LegalModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { TouchControls } from './components/TouchControls';
import { RageRoomEngine } from './game/engine';
import { detectTouchDevice, loadSettings, type GameSettings } from './game/settings';
import type { GraphicsQuality, HudSnapshot, MeleeWeaponKind, RoomId } from './game/types';

const INITIAL_HUD: HudSnapshot = {
  mode: 'loading',
  quality: 'high',
  lookMode: 'pointer-lock',
  fps: 60,
  minFps: 60,
  frameMs: 16.6,
  isGrounded: true,
  isCrouching: false,
  isSprinting: false,
  playerPosition: [0, 0, 3.2],
  targetedPropName: null,
  heldPropName: null,
  throwCharge: 0,
  isChargingThrow: false,
  debrisCount: 0,
  muted: false,
  score: 0,
  bestScore: 0,
  money: 0,
  combo: 0,
  comboProgress: 0,
  comboMultiplier: 1,
  lastRewardText: null,
  lastRewardSeq: 0,
  unlockedWeapons: ['bat', 'hammer'],
  unlockedRooms: ['bay-01'],
  activeRoom: 'bay-01',
  errorMessage: null,
  contextLost: false,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<RageRoomEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [isTouchDevice] = useState<boolean>(() => detectTouchDevice());
  const [shopOpen, setShopOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalTab | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new RageRoomEngine(container, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    void engine.init();

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleEnter = useCallback(() => {
    engineRef.current?.enterRoom();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeRoom();
  }, []);

  const handlePause = useCallback(() => {
    engineRef.current?.pauseRoom();
  }, []);

  const handleReset = useCallback(() => {
    engineRef.current?.resetPlayer();
  }, []);

  const handleResetProps = useCallback(() => {
    engineRef.current?.resetProps();
  }, []);

  const handleQualityChange = useCallback((quality: GraphicsQuality) => {
    const next = engineRef.current?.updateSettings({ quality });
    if (next) setSettings(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    const next = engineRef.current?.updateSettings({ muted: !hud.muted });
    if (next) setSettings(next);
  }, [hud.muted]);

  const handleUpdateSettings = useCallback((patch: Partial<GameSettings>) => {
    const next = engineRef.current?.updateSettings(patch);
    if (next) setSettings(next);
  }, []);

  const handleResetSettings = useCallback(() => {
    const next = engineRef.current?.resetSettings();
    if (next) setSettings(next);
  }, []);

  const handleOpenShop = useCallback(() => {
    setLegalTab(null);
    setSettingsOpen(false);
    setShopOpen(true);
    engineRef.current?.pauseRoom();
  }, []);

  const handleCloseShop = useCallback(() => {
    setShopOpen(false);
  }, []);

  const handleOpenSettings = useCallback(() => {
    setLegalTab(null);
    setShopOpen(false);
    setSettingsOpen(true);
    engineRef.current?.pauseRoom();
  }, []);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
  }, []);

  const handleBuyWeapon = useCallback((id: MeleeWeaponKind) => {
    engineRef.current?.buyWeapon(id);
  }, []);

  const handleSelectRoom = useCallback((id: RoomId) => {
    engineRef.current?.selectOrBuyRoom(id);
  }, []);

  const handleResetProgress = useCallback(() => {
    engineRef.current?.resetSavedProgress();
  }, []);

  const handleOpenLegal = useCallback((tab: LegalTab) => {
    setShopOpen(false);
    setSettingsOpen(false);
    setLegalTab(tab);
    engineRef.current?.pauseRoom();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyB' && !e.repeat) {
        if (legalTab || settingsOpen) return;
        setShopOpen((prev) => {
          const next = !prev;
          if (next) {
            engineRef.current?.pauseRoom();
          }
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [legalTab, settingsOpen]);

  // Keep React settings synced if toggled via hotkeys G / M during gameplay
  useEffect(() => {
    setSettings((prev) =>
      prev.quality === hud.quality && prev.muted === hud.muted
        ? prev
        : { ...prev, quality: hud.quality, muted: hud.muted },
    );
  }, [hud.quality, hud.muted]);

  const showTouchControls =
    hud.mode === 'playing' &&
    !hud.contextLost &&
    (settings.touchControls === 'on' || (settings.touchControls === 'auto' && isTouchDevice));

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#14161a]">
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />
      <GameHud
        hud={hud}
        onEnter={handleEnter}
        onResume={handleResume}
        onPause={handlePause}
        onReset={handleReset}
        onResetProps={handleResetProps}
        onQualityChange={handleQualityChange}
        onToggleMute={handleToggleMute}
        onOpenShop={handleOpenShop}
        onOpenSettings={handleOpenSettings}
        onOpenLegal={handleOpenLegal}
      />
      {showTouchControls && (
        <TouchControls
          heldPropName={hud.heldPropName}
          targetedPropName={hud.targetedPropName}
          onMove={(f, r) => engineRef.current?.setTouchMove(f, r)}
          onJump={() => engineRef.current?.triggerTouchJump()}
          onGrabOrDrop={() => engineRef.current?.touchGrabOrDrop()}
          onPrimaryDown={() => engineRef.current?.touchPrimaryDown()}
          onPrimaryUp={() => engineRef.current?.touchPrimaryUp()}
          onThrowStart={() => engineRef.current?.touchThrowStart()}
          onThrowRelease={() => engineRef.current?.touchThrowRelease()}
        />
      )}
      {shopOpen && (
        <ShopModal
          hud={hud}
          onClose={handleCloseShop}
          onBuyWeapon={handleBuyWeapon}
          onSelectRoom={handleSelectRoom}
          onResetProgress={handleResetProgress}
        />
      )}
      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onChange={handleUpdateSettings}
          onResetDefaults={handleResetSettings}
          onClose={handleCloseSettings}
        />
      )}
      {legalTab && (
        <LegalModal
          activeTab={legalTab}
          onTabChange={setLegalTab}
          onClose={() => setLegalTab(null)}
        />
      )}
    </main>
  );
}
