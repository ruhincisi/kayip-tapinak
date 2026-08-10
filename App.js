import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  AppState,
  BackHandler,
  Dimensions,
  ImageBackground,
  PanResponder,
  Pressable,
  SafeAreaView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Temple3DScene from './Temple3DScene';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAudioPlayer } from 'expo-audio';
import { Accelerometer } from 'expo-sensors';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const LANES = [-1, 0, 1];
const WATER_LANE_KINDS = new Set(['boat', 'buoy', 'waterRock', 'whirlpool', 'floatingLog', 'fishSchool', 'shipwreck']);
const CAVE_LANE_KINDS = new Set(['fallingRock', 'caveSpike', 'batSwarm', 'caveCart', 'crystalCluster', 'caveBarrel', 'caveChest']);
const WORLD_LANE_KINDS = new Set(['rockBarrier', ...WATER_LANE_KINDS, ...CAVE_LANE_KINDS]);
const COLLISION_HALF_WIDTH = {
  boat: 1.08,
  buoy: 0.62,
  waterRock: 0.92,
  whirlpool: 0.92,
  floatingLog: 1.16,
  fishSchool: 1.05,
  shipwreck: 1.12,
  caveCart: 1.02,
  crystalCluster: 0.76,
  caveBarrel: 0.78,
  caveChest: 0.96,
  statue: 0.68,
  fallenColumn: 2.25,
  blade: 2.3,
  caveSpike: 1.25,
  fallingRock: 0.82,
  batSwarm: 1.08,
  stoneTrap: 2.3,
  undergroundRiver: 2.55,
  rockBarrier: 0.98,
};
const RUNNER_COLLISION_RADIUS = 0.34;
const LANE_X = SCREEN_WIDTH * 0.245;
const ROAD_TOP = SCREEN_HEIGHT * 0.2;
const ROAD_HEIGHT = SCREEN_HEIGHT * 0.74;
const PLAYER_Y = SCREEN_HEIGHT * 0.75;
const TICK = 1000 / 60;
const COLORS = {
  ink: '#07130f',
  cream: '#f5e7c0',
  gold: '#f5b942',
  jade: '#1da87d',
  moss: '#163d2e',
  stone: '#755f46',
};
let HAPTICS_ENABLED = true;
const notifyHaptic = (type) => HAPTICS_ENABLED ? Haptics.notificationAsync(type) : Promise.resolve();
const selectHaptic = () => HAPTICS_ENABLED ? Haptics.selectionAsync() : Promise.resolve();
const WORLD_UI = {
  temple: { accent: '#f5b942', glow: '#8d5b1d', panel: 'rgba(8,25,19,0.88)', edge: '#6f5930' },
  water: { accent: '#7de0dc', glow: '#176f79', panel: 'rgba(5,35,45,0.88)', edge: '#3d8d94' },
  cave: { accent: '#ff9b42', glow: '#713519', panel: 'rgba(24,20,17,0.92)', edge: '#825434' },
};
const CHARACTER_OPTIONS = [
  { id: 'rogue', label: 'HAYDUT', color: '#287451', ability: 'Keskin Refleks', symbol: '◆' },
  { id: 'mage', label: 'BÜYÜCÜ', color: '#3c72a8', ability: 'Zaman Büyüsü', symbol: '✦' },
  { id: 'knight', label: 'ŞÖVALYE', color: '#a9afb2', ability: 'Taş Zırh', symbol: '⬟' },
  { id: 'barbarian', label: 'BARBAR', color: '#a84937', ability: 'Sarsılmaz Adım', symbol: '✕' },
];
const CHARACTER_SIGNATURE_MOTION = {
  rogue: 'slide',
  mage: 'jump',
  knight: 'idle',
  barbarian: 'run',
};
const CHARACTER_SIGNATURE_LABEL = {
  rogue: 'GÖLGE TAKLASI',
  mage: 'BÜYÜLÜ SIÇRAYIŞ',
  knight: 'MUHAFIZ DURUŞU',
  barbarian: 'SAVAŞ KOŞUSU',
};

const OBSTACLE_PATTERNS = [
  ['gap'],
  ['arch'],
  ['fallenColumn'],
  ['crumble'],
  ['blade'],
  ['movingGate'],
  ['statue'],
  ['rockBarrier'],
  ['swingingPillar'],
  ['narrow'],
  ['gap', 'arch'],
  ['arch', 'gap'],
  ['crumble', 'movingGate'],
  ['swingingPillar', 'arch'],
  ['suspensionBridge'],
  ['stairs', 'collapsingArch'],
  ['tunnel'],
  ['wallRun'],
  ['gap', 'movingGate'],
  ['arch', 'crumble'],
  ['suspensionBridge', 'arch'],
  ['stairs', 'gap'],
  ['tunnel', 'crumble'],
  ['fallenColumn', 'blade'],
  ['statue', 'arch'],
  ['rockBarrier', 'arch'],
];
const COURSE_PATTERNS = {
  water: [['boat'], ['buoy'], ['waterRock'], ['whirlpool'], ['floatingLog'], ['fishSchool'], ['waveBarrier'], ['shipwreck']],
  cave: [['fallingRock'], ['caveSpike'], ['stoneTrap'], ['undergroundRiver'], ['batSwarm'], ['caveCart'], ['crystalCluster'], ['caveBarrel'], ['caveChest'], ['fallingRock', 'caveSpike']],
};
const COURSE_LABELS = {
  temple: 'KAYIP TAPINAK',
  water: 'AÇIK SU ROTASI',
  cave: 'YERALTI MAĞARASI',
};
const CHALLENGES = [
  { id: 'runner', title: 'Tapınak Koşucusu', description: 'Tek koşuda 750 mesafeye ulaş.', target: 750 },
  { id: 'acrobat', title: 'Akrobat', description: 'Tek koşuda 12 engeli aş.', target: 12 },
  { id: 'survivor', title: 'Yol Ustası', description: 'Toplam 5 koşu tamamla.', target: 5 },
  { id: 'legend', title: 'Tapınak Efsanesi', description: '2500 rekor puanına ulaş.', target: 2500 },
  { id: 'precision', title: 'Kusursuz Seri', description: 'Tek koşuda 8 hareketlik seri yap.', target: 8 },
  { id: 'specialist', title: 'Koşucu Ustalığı', description: 'Tek koşuda 18 engeli aş.', target: 18 },
];
const RUNNER_RANKS = [
  { score: 2500, label: 'EFSANE İZİ' },
  { score: 1400, label: 'ALTIN İZ' },
  { score: 650, label: 'YEŞİM İZİ' },
  { score: 0, label: 'TAŞ İZİ' },
];
const todayKey = () => new Date().toISOString().slice(0, 10);

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function courseForScore(value) {
  if (value < 650) return 'temple';
  const section = Math.floor((value - 650) / 1200) % 4;
  return ['water', 'temple', 'cave', 'temple'][section];
}

function newEntity(id, kind, distance, lane) {
  return {
    id,
    kind,
    lane: lane ?? randomItem(LANES),
    distance,
    hit: false,
  };
}

function project(distance, lane) {
  const progress = Math.max(0, Math.min(1.12, 1 - distance / 110));
  const eased = progress * progress;
  const y = ROAD_TOP + eased * ROAD_HEIGHT;
  const spread = 14 + eased * LANE_X;
  const scale = 0.25 + eased * 1.12;
  return { x: SCREEN_WIDTH / 2 + lane * spread, y, scale, progress };
}

function Coin({ entity }) {
  const p = project(entity.distance, entity.lane);
  const size = 23 * p.scale;
  return (
    <View
      style={[
        styles.coin,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          left: p.x - size / 2,
          top: p.y - size / 2,
          opacity: entity.hit ? 0 : Math.min(1, p.progress * 3),
        },
      ]}
    >
      <Text style={[styles.coinMark, { fontSize: Math.max(7, size * 0.55) }]}>◆</Text>
    </View>
  );
}

function Powerup({ entity }) {
  const p = project(entity.distance, entity.lane);
  const size = 42 * p.scale;
  const symbol = entity.kind === 'magnet' ? '🧲' : entity.kind === 'shield' ? '◆' : '2×';
  return (
    <View
      style={[
        styles.powerup,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          left: p.x - size / 2,
          top: p.y - size / 2,
          opacity: Math.min(1, p.progress * 4),
        },
      ]}
    >
      <Text style={[styles.powerupText, { fontSize: Math.max(9, size * 0.48) }]}>{symbol}</Text>
    </View>
  );
}

function Obstacle({ entity }) {
  const p = project(entity.distance, entity.lane);
  const base = entity.kind === 'arch' ? 66 : 62;
  const width = base * p.scale;
  const height = (entity.kind === 'arch' ? 72 : 24) * p.scale;
  return (
    <View
      style={[
        styles.obstacle,
        styles[entity.kind],
        {
          width,
          height,
          left: p.x - width / 2,
          top: p.y - height * 0.78,
          opacity: Math.min(1, p.progress * 4),
          borderRadius: 5,
        },
      ]}
    >
      {entity.kind === 'arch' && <View style={styles.gateGap} />}
    </View>
  );
}

function Junction({ turn }) {
  if (!turn) return null;
  const p = project(turn.distance, 0);
  const roadWidth = SCREEN_WIDTH * (0.18 + p.progress * 0.54);
  const branchLength = SCREEN_WIDTH * 0.62;
  const branchHeight = Math.max(20, 62 * p.scale);
  const roadLeft = SCREEN_WIDTH / 2 - roadWidth / 2;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View
        style={[
          styles.roadCutoff,
          {
            left: roadLeft,
            width: roadWidth,
            top: ROAD_TOP,
            height: Math.max(0, p.y - ROAD_TOP - branchHeight * 0.3),
          },
        ]}
      >
        <View style={styles.chasmMist} />
      </View>
      <View
        style={[
          styles.branchRoad,
          {
            top: p.y - branchHeight / 2,
            height: branchHeight,
            width: branchLength,
            left: turn.direction === -1 ? SCREEN_WIDTH / 2 - branchLength : SCREEN_WIDTH / 2,
            borderLeftWidth: turn.direction === 1 ? 8 : 0,
            borderRightWidth: turn.direction === -1 ? 8 : 0,
          },
        ]}
      >
        {[0.25, 0.5, 0.75].map((position) => (
          <View key={position} style={[styles.branchCrack, { left: `${position * 100}%` }]} />
        ))}
      </View>
      <View
        style={[
          styles.turnBeacon,
          {
            top: p.y - 68 * p.scale,
            left: turn.direction === -1 ? roadLeft - 13 : roadLeft + roadWidth - 29,
            transform: [{ scale: Math.max(0.45, p.scale) }],
          },
        ]}
      >
        <Text style={styles.turnBeaconArrow}>{turn.direction === -1 ? '←' : '→'}</Text>
      </View>
      <View style={[styles.cliffLip, { top: p.y + branchHeight * 0.34, left: roadLeft, width: roadWidth }]} />
    </View>
  );
}

function JungleSide({ side }) {
  return (
    <View style={[styles.jungleSide, side === 'left' ? styles.jungleLeft : styles.jungleRight]}>
      <View style={[styles.cliffFace, side === 'left' ? styles.cliffFaceLeft : styles.cliffFaceRight]} />
      {[0, 1, 2, 3].map((i) => (
        <View
          key={`ledge-${i}`}
          style={[
            styles.cliffLedge,
            {
              top: 80 + i * 172,
              [side === 'left' ? 'right' : 'left']: -18,
              transform: [{ rotate: side === 'left' ? '-8deg' : '8deg' }],
            },
          ]}
        />
      ))}
      {[0, 1, 2].map((i) => (
        <View
          key={i}
          style={[
            styles.tree,
            {
              top: 35 + i * 215,
              [side === 'left' ? 'right' : 'left']: -25 + (i % 2) * 12,
              transform: [{ scale: 0.55 + i * 0.16 }],
            },
          ]}
        >
          <View style={styles.leaves} />
          <View style={styles.trunk} />
        </View>
      ))}
    </View>
  );
}

export default function App() {
  const [phase, setPhase] = useState('menu');
  const [lane, setLane] = useState(0);
  const [motion, setMotion] = useState('run');
  const [score, setScore] = useState(0);
  const [coins, setCoins] = useState(0);
  const [best, setBest] = useState(0);
  const [speed, setSpeed] = useState(30);
  const [entities, setEntities] = useState([]);
  const [turn, setTurn] = useState(null);
  const [turnFlash, setTurnFlash] = useState('');
  const [buffs, setBuffs] = useState({ magnet: 0, shield: 0, double: 0 });
  const [deathType, setDeathType] = useState('crash');
  const [sceneReady, setSceneReady] = useState(false);
  const [career, setCareer] = useState({ runs: 0, distance: 0 });
  const [daily, setDaily] = useState({ date: todayKey(), best: 0, dodges: 0 });
  const [menuPanel, setMenuPanel] = useState(null);
  const [preferences, setPreferences] = useState({
    skin: 'rogue',
    cameraMotion: true,
    particles: true,
    graphics: 'medium',
    sound: true,
    haptics: true,
    sensitivity: 'normal',
    largeUi: false,
    highContrast: false,
  });
  const [abilityUsed, setAbilityUsed] = useState(false);
  const [combo, setCombo] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [runStats, setRunStats] = useState({ jumps: 0, slides: 0, dodges: 0, turns: 0 });
  const [achievements, setAchievements] = useState([]);
  const [perfectText, setPerfectText] = useState('');
  const [previewMotion, setPreviewMotion] = useState('run');
  const [tutorialSeen, setTutorialSeen] = useState(false);
  const [tutorialStep, setTutorialStep] = useState(0);
  const [tilt, setTilt] = useState(0);
  const [courseMode, setCourseMode] = useState('temple');
  const [portal, setPortal] = useState(null);
  const entityId = useRef(1);
  const frame = useRef(null);
  const lastTime = useRef(0);
  const lastUiUpdate = useRef(0);
  const lastTurnUpdate = useRef(0);
  const spawnAt = useRef(0);
  const laneRef = useRef(lane);
  const motionRef = useRef(motion);
  const phaseRef = useRef(phase);
  const scoreRef = useRef(score);
  const buffsRef = useRef(buffs);
  const entitiesRef = useRef(entities);
  const preferencesRef = useRef(preferences);
  const abilityUsedRef = useRef(false);
  const comboRef = useRef(0);
  const runStatsRef = useRef({ jumps: 0, slides: 0, dodges: 0, turns: 0 });
  const lastActionAt = useRef(0);
  const lastActionType = useRef('run');
  const maxComboRef = useRef(0);
  const edgeDangerSince = useRef(0);
  const tiltRef = useRef(0);
  const courseModeRef = useRef('temple');
  const portalRef = useRef(null);
  const lastPortalUpdate = useRef(0);
  const lastEntityUpdate = useRef(0);
  const recentObstacleKindsRef = useRef([]);
  const worldObstacleCursorRef = useRef({ water: 0, cave: 0 });
  const waterEscapeRef = useRef({ count: 0, expires: 0 });
  const turnRef = useRef(null);
  const nextTurnAt = useRef(170);
  const queuedTurn = useRef(null);
  const bob = useRef(new Animated.Value(0)).current;
  const laneAnim = useRef(new Animated.Value(0)).current;
  const jumpAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const worldTurn = useRef(new Animated.Value(0)).current;
  const loadingPulse = useRef(new Animated.Value(0)).current;
  const motionActionId = useRef(0);
  const ambientPlayer = useAudioPlayer(require('./assets/audio/ambient.ogg'));
  const actionPlayer = useAudioPlayer(require('./assets/audio/action.ogg'));

  useEffect(() => void (laneRef.current = lane), [lane]);
  useEffect(() => void (motionRef.current = motion), [motion]);
  useEffect(() => void (phaseRef.current = phase), [phase]);
  useEffect(() => void (scoreRef.current = score), [score]);
  useEffect(() => void (buffsRef.current = buffs), [buffs]);
  useEffect(() => void (entitiesRef.current = entities), [entities]);
  useEffect(() => void (preferencesRef.current = preferences), [preferences]);

  useEffect(() => {
    if (menuPanel === 'character') {
      setPreviewMotion(CHARACTER_SIGNATURE_MOTION[preferences.skin] || 'run');
    }
  }, [menuPanel, preferences.skin]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (menuPanel) {
        setMenuPanel(null);
        return true;
      }
      if (phaseRef.current === 'paused') {
        setCountdown(3);
        phaseRef.current = 'resuming';
        setPhase('resuming');
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [menuPanel]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState !== 'active' && phaseRef.current === 'playing') {
        phaseRef.current = 'paused';
        setPhase('paused');
        lastTime.current = 0;
      }
    });
    return () => subscription.remove();
  }, []);

  useEffect(() => {
    ambientPlayer.loop = true;
    actionPlayer.loop = true;
    const shouldPlay = preferences.sound && ['countdown', 'playing'].includes(phase);
    if (shouldPlay) {
      ambientPlayer.play();
      actionPlayer.play();
    } else {
      ambientPlayer.pause();
      actionPlayer.pause();
    }
    return undefined;
  }, [actionPlayer, ambientPlayer, phase, preferences.sound]);

  useEffect(() => {
    if (!preferences.sound) return;
    const intensity = Math.max(0, Math.min(1, (speed - 30) / 30));
    ambientPlayer.volume = 0.34 - intensity * 0.2;
    actionPlayer.volume = 0.08 + intensity * 0.42;
    actionPlayer.setPlaybackRate(0.94 + intensity * 0.12, 'medium');
  }, [actionPlayer, ambientPlayer, preferences.sound, speed]);

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: -5, duration: 170, useNativeDriver: true }),
        Animated.timing(bob, { toValue: 2, duration: 170, useNativeDriver: true }),
      ])
    );
    if (phase === 'playing') loop.start();
    else loop.stop();
    return () => loop.stop();
  }, [phase, bob]);

  useEffect(() => {
    if (sceneReady) return undefined;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(loadingPulse, { toValue: 1, duration: 720, useNativeDriver: true }),
        Animated.timing(loadingPulse, { toValue: 0, duration: 720, useNativeDriver: true }),
      ])
    );
    pulse.start();
    const fallbackTimer = setTimeout(() => setSceneReady(true), 2200);
    return () => {
      pulse.stop();
      clearTimeout(fallbackTimer);
    };
  }, [loadingPulse, sceneReady]);

  useEffect(() => {
    AsyncStorage.getItem('kayip-tapinak-progress')
      .then((saved) => {
        if (!saved) return;
        const progress = JSON.parse(saved);
        setBest(Number(progress.best) || 0);
        setCareer({
          runs: Number(progress.runs) || 0,
          distance: Number(progress.distance) || 0,
        });
        setAchievements(Array.isArray(progress.achievements) ? progress.achievements : []);
        setDaily(progress.daily?.date === todayKey() ? progress.daily : { date: todayKey(), best: 0, dodges: 0 });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem('kayip-tapinak-tutorial').then((saved) => setTutorialSeen(saved === 'done')).catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.getItem('kayip-tapinak-preferences')
      .then((saved) => {
        if (saved) {
          const parsed = JSON.parse(saved);
          const validCharacters = ['rogue', 'mage', 'knight', 'barbarian'];
          setPreferences((current) => ({
            ...current,
            ...parsed,
            skin: validCharacters.includes(parsed.skin) ? parsed.skin : 'rogue',
          }));
        }
      })
      .catch(() => {});
  }, []);

  const updatePreferences = useCallback((changes) => {
    setPreferences((current) => {
      const next = { ...current, ...changes };
      AsyncStorage.setItem('kayip-tapinak-preferences', JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  useEffect(() => {
    HAPTICS_ENABLED = preferences.haptics !== false;
  }, [preferences.haptics]);

  const finishGame = useCallback(() => {
    if (phaseRef.current !== 'playing') return;
    phaseRef.current = 'dying';
    setPhase('dying');
    setTimeout(() => {
      phaseRef.current = 'gameover';
      setPhase('gameover');
    }, 850);
    const completedDistance = Math.floor(scoreRef.current);
    const nextDaily = daily.date === todayKey()
      ? { date: todayKey(), best: Math.max(daily.best, completedDistance), dodges: Math.max(daily.dodges, runStatsRef.current.dodges) }
      : { date: todayKey(), best: completedDistance, dodges: runStatsRef.current.dodges };
    setDaily(nextDaily);
    const newlyUnlocked = new Set(achievements);
    if (completedDistance >= 750) newlyUnlocked.add('runner');
    if (runStatsRef.current.dodges >= 12) newlyUnlocked.add('acrobat');
    if (maxComboRef.current >= 8) newlyUnlocked.add('precision');
    if (runStatsRef.current.dodges >= 18) newlyUnlocked.add('specialist');
    setBest((old) => {
      const nextBest = Math.max(old, completedDistance);
      if (nextBest >= 2500) newlyUnlocked.add('legend');
      setCareer((current) => {
        const nextCareer = {
          runs: current.runs + 1,
          distance: current.distance + completedDistance,
        };
        if (nextCareer.runs >= 5) newlyUnlocked.add('survivor');
        const unlocked = [...newlyUnlocked];
        setAchievements(unlocked);
        AsyncStorage.setItem(
          'kayip-tapinak-progress',
          JSON.stringify({ best: nextBest, ...nextCareer, achievements: unlocked, daily: nextDaily })
        ).catch(() => {});
        return nextCareer;
      });
      return nextBest;
    });
  }, [achievements, daily]);

  useEffect(() => {
    if (phase !== 'playing') {
      edgeDangerSince.current = 0;
      tiltRef.current = 0;
      setTilt(0);
      return undefined;
    }
    // Sensor packets should not force a full React render at the display rate.
    Accelerometer.setUpdateInterval(55);
    let lastVisualTilt = 0;
    let lastVisualUpdate = 0;
    const subscription = Accelerometer.addListener(({ x }) => {
      const sensitivityFactor = preferencesRef.current.sensitivity === 'low' ? 1.72 : preferencesRef.current.sensitivity === 'high' ? 2.85 : 2.25;
      const sensed = Math.max(-1, Math.min(1, x * sensitivityFactor));
      const smoothTilt = tiltRef.current * 0.62 + sensed * 0.38;
      tiltRef.current = smoothTilt;
      const sensorNow = Date.now();
      if (Math.abs(smoothTilt - lastVisualTilt) > 0.018 || sensorNow - lastVisualUpdate > 90) {
        lastVisualTilt = smoothTilt;
        lastVisualUpdate = sensorNow;
        setTilt(smoothTilt);
      }
      const lateral = laneRef.current * 2 + smoothTilt * 0.92;
      const roadLimit = courseMode === 'water' ? 3.1 : 2.62;
      if (Math.abs(lateral) > roadLimit) {
        if (!edgeDangerSince.current) edgeDangerSince.current = Date.now();
        const grace = 460;
        if (Date.now() - edgeDangerSince.current > grace && phaseRef.current === 'playing') {
          setDeathType('fall');
          notifyHaptic(Haptics.NotificationFeedbackType.Error).catch(() => {});
          finishGame();
        }
      } else {
        edgeDangerSince.current = 0;
      }
    });
    return () => subscription.remove();
  }, [courseMode, finishGame, phase]);

  useEffect(() => {
    if (!['countdown', 'resuming'].includes(phase)) return undefined;
    if (countdown <= 0) {
      lastTime.current = 0;
      lastUiUpdate.current = 0;
      lastTurnUpdate.current = 0;
      phaseRef.current = 'playing';
      setPhase('playing');
      return undefined;
    }
    const timer = setTimeout(() => setCountdown((value) => value - 1), 650);
    return () => clearTimeout(timer);
  }, [countdown, phase]);

  const activateBuff = useCallback((kind, now) => {
    const duration = kind === 'shield' ? 12000 : 9000;
    notifyHaptic(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setBuffs((current) => ({ ...current, [kind]: now + duration }));
  }, []);

  const awardScore = useCallback((amount) => {
    scoreRef.current += amount;
    setScore(scoreRef.current);
  }, []);

  const moveLane = useCallback(
    (direction) => {
      if (phaseRef.current !== 'playing') return;
      if (courseModeRef.current === 'water') {
        const nextLane = Math.max(-1, Math.min(1, laneRef.current + direction));
        if (nextLane === laneRef.current) return;
        laneRef.current = nextLane;
        setLane(nextLane);
        laneAnim.stopAnimation();
        Animated.spring(laneAnim, {
          toValue: nextLane * LANE_X,
          speed: 18,
          bounciness: 4,
          useNativeDriver: true,
        }).start();
        selectHaptic().catch(() => {});
        return;
      }
      const turnWindow = preferencesRef.current.skin === 'rogue' ? 23 : 16;
      if (turnRef.current && turnRef.current.distance < turnWindow) {
        if (direction !== turnRef.current.direction) {
          setTurnFlash('wrong');
          setDeathType('fall');
          notifyHaptic(Haptics.NotificationFeedbackType.Error).catch(() => {});
          setTimeout(finishGame, 180);
          return;
        }
        queuedTurn.current = direction;
        turnRef.current = { ...turnRef.current, queued: true };
        setTurn(turnRef.current);
        setTurnFlash('good');
        return;
      }
      // Tek hatlı parkurda yatay hareket yalnızca kavşak dönüşü için kullanılır.
    },
    [finishGame, laneAnim, worldTurn]
  );

  const jump = useCallback(() => {
    if (phaseRef.current !== 'playing' || motionRef.current === 'jump') return;
    const actionId = ++motionActionId.current;
    slideAnim.stopAnimation();
    slideAnim.setValue(0);
    motionRef.current = 'jump';
    lastActionType.current = 'jump';
    setMotion('jump');
    lastActionAt.current = Date.now();
    runStatsRef.current.jumps += 1;
    setRunStats({ ...runStatsRef.current });
    jumpAnim.setValue(0);
    Animated.sequence([
      Animated.timing(jumpAnim, { toValue: -115, duration: 230, useNativeDriver: true }),
      Animated.timing(jumpAnim, { toValue: 0, duration: 280, useNativeDriver: true }),
    ]).start(() => {
      if (motionActionId.current !== actionId) return;
      selectHaptic().catch(() => {});
      motionRef.current = 'run';
      setMotion('run');
    });
  }, [jumpAnim, slideAnim]);

  const slide = useCallback(() => {
    if (phaseRef.current !== 'playing' || motionRef.current === 'slide') return;
    const actionId = ++motionActionId.current;
    jumpAnim.stopAnimation();
    jumpAnim.setValue(0);
    motionRef.current = 'slide';
    lastActionType.current = 'slide';
    setMotion('slide');
    lastActionAt.current = Date.now();
    runStatsRef.current.slides += 1;
    setRunStats({ ...runStatsRef.current });
    slideAnim.setValue(0);
    Animated.sequence([
      Animated.timing(slideAnim, { toValue: 1, duration: 100, useNativeDriver: true }),
      Animated.delay(430),
      Animated.timing(slideAnim, { toValue: 0, duration: 130, useNativeDriver: true }),
    ]).start(() => {
      if (motionActionId.current !== actionId) return;
      motionRef.current = 'run';
      setMotion('run');
    });
  }, [jumpAnim, slideAnim]);

  const handleTutorialGesture = useCallback((gesture) => {
    const expected = ['jump', 'slide', 'turn'][tutorialStep];
    if (gesture !== expected) return;
    if (tutorialStep < 2) {
      setTutorialStep((value) => value + 1);
      selectHaptic().catch(() => {});
      return;
    }
    setTutorialSeen(true);
    AsyncStorage.setItem('kayip-tapinak-tutorial', 'done').catch(() => {});
    setCountdown(3);
    phaseRef.current = 'countdown';
    setPhase('countdown');
  }, [tutorialStep]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => ['playing', 'tutorial'].includes(phaseRef.current),
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 || Math.abs(g.dy) > 8,
        onPanResponderRelease: (_, g) => {
          if (Math.max(Math.abs(g.dx), Math.abs(g.dy)) < 28) return;
          const horizontal = Math.abs(g.dx) >= 28;
          const vertical = Math.abs(g.dy) >= 28;
          if (courseModeRef.current === 'water') {
            const timestamp = Date.now();
            const current = waterEscapeRef.current;
            waterEscapeRef.current = {
              count: timestamp <= current.expires ? Math.min(5, current.count + 1) : 1,
              expires: timestamp + 1150,
            };
          }
          if (phaseRef.current === 'tutorial') {
            handleTutorialGesture(horizontal && Math.abs(g.dx) >= Math.abs(g.dy) * 0.7 ? 'turn' : g.dy < 0 ? 'jump' : 'slide');
            return;
          }
          if (horizontal) moveLane(g.dx > 0 ? 1 : -1);
          if (vertical) {
            if (g.dy < 0) jump();
            else slide();
          }
        },
      }),
    [handleTutorialGesture, jump, moveLane, slide]
  );

  useEffect(() => {
    if (phase !== 'playing') {
      if (frame.current) cancelAnimationFrame(frame.current);
      return;
    }

    const update = (now) => {
      if (!lastTime.current) lastTime.current = now;
      const dt = Math.min(0.035, (now - lastTime.current) / 1000 || TICK / 1000);
      lastTime.current = now;
      const currentSpeed = 34 + Math.min(24, scoreRef.current / 165);
      scoreRef.current += dt * currentSpeed * 1.7;
      if (now - lastUiUpdate.current >= 50) {
        lastUiUpdate.current = now;
        setSpeed(currentSpeed);
        setScore(scoreRef.current);
      }
      spawnAt.current -= dt * currentSpeed;
      const desiredCourse = courseForScore(scoreRef.current);
      let sectionChanged = false;
      if (
        desiredCourse !== courseModeRef.current &&
        !turnRef.current &&
        entitiesRef.current.length === 0 &&
        !portalRef.current
      ) {
        const nextPortal = { id: entityId.current++, from: courseModeRef.current, target: desiredCourse, distance: 112 };
        portalRef.current = nextPortal;
        setPortal(nextPortal);
        spawnAt.current = 999;
        sectionChanged = true;
      }
      if (portalRef.current) {
        let advancedPortal = { ...portalRef.current, distance: portalRef.current.distance - dt * currentSpeed };
        portalRef.current = advancedPortal;
        if (advancedPortal.distance <= 18 && !advancedPortal.transitionMotionPlayed) {
          advancedPortal = { ...advancedPortal, transitionMotionPlayed: true };
          portalRef.current = advancedPortal;
          if (advancedPortal.target === 'water' || advancedPortal.from === 'water') jump();
          else if (advancedPortal.target === 'cave' || advancedPortal.from === 'cave') slide();
        }
        if (now - lastPortalUpdate.current >= 34) {
          lastPortalUpdate.current = now;
          setPortal(advancedPortal);
        }
        if (advancedPortal.distance <= 4 && !advancedPortal.completing) {
          notifyHaptic(Haptics.NotificationFeedbackType.Success).catch(() => {});
          courseModeRef.current = advancedPortal.target;
          setCourseMode(advancedPortal.target);
          laneRef.current = 0;
          setLane(0);
          laneAnim.setValue(0);
          portalRef.current = { ...advancedPortal, completing: true };
          setPortal(portalRef.current);
          spawnAt.current = 38;
          setTimeout(() => {
            portalRef.current = null;
            setPortal(null);
          }, 520);
        }
      }
      if (
        !sectionChanged &&
        !portalRef.current &&
        !turnRef.current &&
        courseModeRef.current === 'temple' &&
        scoreRef.current >= nextTurnAt.current &&
        entitiesRef.current.length === 0
      ) {
        const direction = Math.random() > 0.5 ? 1 : -1;
        const reactionReduction = Math.min(14, scoreRef.current / 260);
        const junction = { id: entityId.current++, direction, distance: 74 - reactionReduction };
        turnRef.current = junction;
        const sectionRoll = Math.random();
        const sectionLength =
          sectionRoll < 0.34
            ? 95 + Math.random() * 65
            : sectionRoll < 0.78
              ? 185 + Math.random() * 110
              : 340 + Math.random() * 150;
        nextTurnAt.current = scoreRef.current + sectionLength;
        setTurn(junction);
      }
      if (turnRef.current) {
        const advancedTurn = {
          ...turnRef.current,
          distance: turnRef.current.distance - dt * currentSpeed,
        };
        turnRef.current = advancedTurn;
        if (now - lastTurnUpdate.current >= 34) {
          lastTurnUpdate.current = now;
          setTurn(advancedTurn);
        }
        if (advancedTurn.queued && advancedTurn.distance < 18) {
          const completed = advancedTurn.direction;
          queuedTurn.current = null;
          turnRef.current = null;
          setTurn({ ...advancedTurn, completing: true });
          Animated.sequence([
            Animated.timing(worldTurn, { toValue: completed, duration: 180, useNativeDriver: true }),
            Animated.spring(worldTurn, { toValue: 0, speed: 13, bounciness: 5, useNativeDriver: true }),
          ]).start(() => setTurnFlash(''));
          awardScore(75);
          runStatsRef.current.turns += 1;
          setRunStats({ ...runStatsRef.current });
          setTimeout(() => setTurn((current) => (current?.id === advancedTurn.id ? null : current)), 360);
        }
        if (advancedTurn.distance < -1 && !advancedTurn.queued) {
          if (preferencesRef.current.skin === 'mage' && !abilityUsedRef.current) {
            abilityUsedRef.current = true;
            setAbilityUsed(true);
            const rescuedTurn = { ...advancedTurn, queued: true };
            turnRef.current = rescuedTurn;
            setTurn(rescuedTurn);
            notifyHaptic(Haptics.NotificationFeedbackType.Warning).catch(() => {});
          } else {
            turnRef.current = null;
            setTurn(null);
            setDeathType('fall');
            notifyHaptic(Haptics.NotificationFeedbackType.Error).catch(() => {});
            setTimeout(finishGame, 0);
          }
        }
      }

      {
        const current = entitiesRef.current;
        let next = current.map((entity) => ({
          ...entity,
          distance: entity.distance - dt * currentSpeed,
        }));

        next = next.map((entity) => {
          const magnetPickup =
            entity.kind === 'coin' &&
            buffsRef.current.magnet > now &&
            entity.distance < 19 &&
            entity.distance > -2;
          const collisionDistance = {
            gap: 3.5, crumble: 3.4, fallenColumn: 3.2, statue: 3.0,
            arch: 3.15, movingGate: 3.35, blade: 3.25,
            tunnel: 3.45, collapsingArch: 3.45, swingingPillar: 3.35,
            boat: 3.35, waterRock: 3.05, whirlpool: 3.55, floatingLog: 3.2,
            fishSchool: 3.1, waveBarrier: 3.35, shipwreck: 3.3,
            fallingRock: 3.3, caveSpike: 3.15, stoneTrap: 3.4,
            undergroundRiver: 3.5, batSwarm: 3.25, caveCart: 3.25, crystalCluster: 3.15,
            caveBarrel: 3.15, caveChest: 3.2,
          }[entity.kind] || 2.8;
          const currentRunnerX = laneRef.current * 2 + tiltRef.current * 0.92 + (courseModeRef.current === 'water' ? Math.sin(scoreRef.current * 0.045) * 0.34 : 0);
          const usesLanePosition = WORLD_LANE_KINDS.has(entity.kind) || ['coin', 'magnet', 'shield', 'double'].includes(entity.kind);
          const entityWorldX = usesLanePosition ? entity.lane * 2 : 0;
          const obstacleHalfWidth = COLLISION_HALF_WIDTH[entity.kind] ?? 2.55;
          const lateralOverlap = Math.abs(currentRunnerX - entityWorldX) <= obstacleHalfWidth + RUNNER_COLLISION_RADIUS;
          if (
            entity.hit ||
            entity.distance > (magnetPickup ? 19 : collisionDistance) ||
            entity.distance < -4 ||
            (!lateralOverlap && !magnetPickup)
          ) {
            return entity;
          }
          if (entity.kind === 'coin') {
            setCoins((value) => value + 1);
            awardScore(buffsRef.current.double > now ? 24 : 12);
            selectHaptic().catch(() => {});
            return { ...entity, hit: true };
          }
          if (entity.kind === 'magnet' || entity.kind === 'shield' || entity.kind === 'double') {
            activateBuff(entity.kind, now);
            return { ...entity, hit: true };
          }
          const bufferedActionAge = Date.now() - lastActionAt.current;
          const jumpAccepted = motionRef.current === 'jump' || (lastActionType.current === 'jump' && bufferedActionAge <= 760);
          const slideAccepted = motionRef.current === 'slide' || (lastActionType.current === 'slide' && bufferedActionAge <= 720);
          const safe =
            ((entity.kind === 'gap' ||
              entity.kind === 'crumble' ||
              entity.kind === 'swingingPillar' ||
              entity.kind === 'fallenColumn' ||
              entity.kind === 'statue') &&
              jumpAccepted) ||
            (['caveSpike', 'undergroundRiver', 'floatingLog', 'waveBarrier'].includes(entity.kind) && jumpAccepted) ||
            ((entity.kind === 'arch' ||
              entity.kind === 'movingGate' ||
              entity.kind === 'tunnel' ||
              entity.kind === 'collapsingArch' ||
              entity.kind === 'blade') &&
              slideAccepted) ||
            (['fallingRock', 'stoneTrap', 'fishSchool', 'batSwarm'].includes(entity.kind) && slideAccepted) ||
            (entity.kind === 'whirlpool' && waterEscapeRef.current.count >= 3 && Date.now() <= waterEscapeRef.current.expires) ||
            ['narrow', 'suspensionBridge', 'stairs', 'wallRun'].includes(entity.kind) ||
            (preferencesRef.current.skin === 'barbarian' && entity.kind === 'crumble');
          if (!safe) {
            const knightBlock =
              preferencesRef.current.skin === 'knight' &&
              !abilityUsedRef.current &&
              (entity.kind === 'arch' || entity.kind === 'movingGate');
            if (knightBlock) {
              abilityUsedRef.current = true;
              setAbilityUsed(true);
              notifyHaptic(Haptics.NotificationFeedbackType.Warning).catch(() => {});
              return { ...entity, hit: true };
            }
            if (buffsRef.current.shield > now) {
              buffsRef.current = { ...buffsRef.current, shield: 0 };
              setBuffs((current) => ({ ...current, shield: 0 }));
              notifyHaptic(Haptics.NotificationFeedbackType.Warning).catch(() => {});
              return { ...entity, hit: true };
            }
            setDeathType('crash');
            notifyHaptic(Haptics.NotificationFeedbackType.Error).catch(() => {});
            setTimeout(finishGame, 0);
            return { ...entity, hit: true };
          }
          comboRef.current = Math.min(25, comboRef.current + 1);
          if (entity.kind === 'whirlpool') waterEscapeRef.current = { count: 0, expires: 0 };
          maxComboRef.current = Math.max(maxComboRef.current, comboRef.current);
          runStatsRef.current.dodges += 1;
          setCombo(comboRef.current);
          setRunStats({ ...runStatsRef.current });
          awardScore(comboRef.current * 2);
          const actionAge = bufferedActionAge;
          if (
            actionAge >= 180 &&
            actionAge <= 620 &&
            !['narrow', 'suspensionBridge', 'stairs', 'wallRun'].includes(entity.kind)
          ) {
            awardScore(50);
            setPerfectText('MÜKEMMEL! +50');
            setTimeout(() => setPerfectText(''), 700);
          }
          return { ...entity, hit: true, survived: true };
        });

        if (
          spawnAt.current <= 0 &&
          !portalRef.current &&
          !turnRef.current &&
          (courseModeRef.current !== 'temple' || nextTurnAt.current - scoreRef.current > 95)
        ) {
          const baseDifficulty = (scoreRef.current - 450) / 2600;
          const performanceBoost = Math.min(0.22, comboRef.current / 70 + runStatsRef.current.dodges / 180);
          const difficulty = Math.max(0, Math.min(1, baseDifficulty + performanceBoost));
          const currentCourse = courseModeRef.current;
          const themedPatterns = COURSE_PATTERNS[currentCourse];
          const availablePatterns = themedPatterns || (
            difficulty < 0.28
              ? OBSTACLE_PATTERNS.slice(0, 6)
              : difficulty < 0.68
                ? OBSTACLE_PATTERNS.slice(0, 8)
                : OBSTACLE_PATTERNS
          );
          const recentKinds = recentObstacleKindsRef.current;
          const filteredPatterns = availablePatterns.filter((candidate) => !candidate.some((kind) => recentKinds.slice(-2).includes(kind)));
          let pattern;
          if (themedPatterns) {
            const cursor = worldObstacleCursorRef.current[currentCourse] || 0;
            pattern = themedPatterns[cursor % themedPatterns.length];
            worldObstacleCursorRef.current[currentCourse] = cursor + 1;
          } else {
            pattern = randomItem(filteredPatterns.length ? filteredPatterns : availablePatterns);
          }
          const reactionSpacing = Math.max(13.5, currentSpeed * (0.52 - difficulty * 0.08));
          const spacing = Math.max(reactionSpacing, 18 - difficulty * 4);
          if (currentCourse === 'water') {
            const blockedLane = randomItem(LANES);
            next.push(newEntity(entityId.current++, pattern[0], 84, blockedLane));
            if (difficulty > 0.45 && Math.random() > 0.48) {
              const openChoices = LANES.filter((laneValue) => laneValue !== blockedLane);
              next.push(newEntity(entityId.current++, randomItem(['boat', 'waterRock', 'buoy']), 84, randomItem(openChoices)));
            }
          } else if (currentCourse === 'cave' && CAVE_LANE_KINDS.has(pattern[0])) {
            const blockedLane = randomItem(LANES);
            next.push(newEntity(entityId.current++, pattern[0], 84, blockedLane));
            if (difficulty > 0.62 && Math.random() > 0.55) {
              const secondLane = randomItem(LANES.filter((laneValue) => laneValue !== blockedLane));
              next.push(newEntity(entityId.current++, randomItem(['caveCart', 'caveBarrel', 'caveChest']), 84, secondLane));
            }
          } else {
            pattern.forEach((kind, index) => {
              next.push(newEntity(entityId.current++, kind, 84 + index * spacing, 0));
            });
          }
          recentObstacleKindsRef.current = [...recentKinds, ...pattern].slice(-5);
          const safeReactionDistance = currentSpeed * (1.22 - difficulty * 0.18);
          spawnAt.current = Math.max(safeReactionDistance, 58 - difficulty * 11 + Math.random() * 12);
        }
        const filteredEntities = next.filter((entity) => entity.distance > -8 && (!entity.hit || entity.survived));
        entitiesRef.current = filteredEntities;
        if (now - lastEntityUpdate.current >= 33) {
          lastEntityUpdate.current = now;
          setEntities(filteredEntities);
        }
      }
      if (phaseRef.current === 'playing') frame.current = requestAnimationFrame(update);
    };
    frame.current = requestAnimationFrame(update);
    return () => {
      if (frame.current) cancelAnimationFrame(frame.current);
      lastTime.current = 0;
    };
  }, [activateBuff, awardScore, finishGame, jump, phase, slide]);

  const startGame = () => {
    entityId.current = 1;
    spawnAt.current = 58;
    laneRef.current = 0;
    motionRef.current = 'run';
    motionActionId.current += 1;
    scoreRef.current = 0;
    lastTime.current = 0;
    lastUiUpdate.current = 0;
    lastTurnUpdate.current = 0;
    lastEntityUpdate.current = 0;
    setLane(0);
    setMotion('run');
    setScore(0);
    setCoins(0);
    setSpeed(34);
    const openingEntities = [
      newEntity(entityId.current++, 'arch', 55, 0),
      newEntity(entityId.current++, 'gap', 82, 0),
    ];
    entitiesRef.current = openingEntities;
    setEntities(openingEntities);
    setTurn(null);
    setTurnFlash('');
    setBuffs({ magnet: 0, shield: 0, double: 0 });
    buffsRef.current = { magnet: 0, shield: 0, double: 0 };
    setDeathType('crash');
    setAbilityUsed(false);
    abilityUsedRef.current = false;
    turnRef.current = null;
    queuedTurn.current = null;
    nextTurnAt.current = 150 + Math.random() * 75;
    laneAnim.setValue(0);
    jumpAnim.setValue(0);
    slideAnim.setValue(0);
    worldTurn.setValue(0);
    comboRef.current = 0;
    maxComboRef.current = 0;
    lastActionType.current = 'run';
    courseModeRef.current = 'temple';
    setCourseMode('temple');
    portalRef.current = null;
    setPortal(null);
    recentObstacleKindsRef.current = [];
    waterEscapeRef.current = { count: 0, expires: 0 };
    setCombo(0);
    runStatsRef.current = { jumps: 0, slides: 0, dodges: 0, turns: 0 };
    setRunStats({ ...runStatsRef.current });
    if (tutorialSeen) {
      setCountdown(3);
      phaseRef.current = 'countdown';
      setPhase('countdown');
    } else {
      setTutorialStep(0);
      phaseRef.current = 'tutorial';
      setPhase('tutorial');
    }
  };

  const returnToMainMenu = () => {
    phaseRef.current = 'menu';
    motionRef.current = 'run';
    turnRef.current = null;
    queuedTurn.current = null;
    entitiesRef.current = [];
    portalRef.current = null;
    courseModeRef.current = 'temple';
    laneRef.current = 0;
    setPhase('menu');
    setMotion('run');
    setEntities([]);
    setPortal(null);
    setCourseMode('temple');
    setLane(0);
    setBuffs({ magnet: 0, shield: 0, double: 0 });
    setTurn(null);
    setMenuPanel(null);
  };

  const slideScaleY = slideAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0.48] });
  const slideRotate = slideAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '72deg'] });
  const worldTranslateX = worldTurn.interpolate({ inputRange: [-1, 0, 1], outputRange: [120, 0, -120] });
  const worldRotate = worldTurn.interpolate({ inputRange: [-1, 0, 1], outputRange: ['-7deg', '0deg', '7deg'] });
  const runnerRank = RUNNER_RANKS.find((rank) => best >= rank.score) || RUNNER_RANKS[RUNNER_RANKS.length - 1];
  const runnerLevel = Math.max(1, Math.floor(career.distance / 2500) + 1);
  const underwater = courseMode === 'water' && Math.floor(score / 240) % 5 === 3;
  const waterDrift = courseMode === 'water' ? Math.sin(score * 0.045) * 0.34 : 0;
  const baseWorldUi = WORLD_UI[courseMode] || WORLD_UI.temple;
  const worldUi = preferences.highContrast
    ? { ...baseWorldUi, accent: '#fff06a', panel: 'rgba(0,0,0,0.94)', edge: '#ffffff', glow: '#fff06a' }
    : baseWorldUi;
  const portalTransitionStrength = portal
    ? Math.max(0, Math.min(1, 1 - Math.abs(portal.distance - 4) / 12))
    : 0;
  const portalTransitionColor = portal?.target === 'water' ? '#277f8c' : portal?.target === 'cave' ? '#130f0c' : '#d7b86d';

  return (
    <View style={styles.root} {...panResponder.panHandlers}>
      <StatusBar barStyle="light-content" />
      <Temple3DScene
        active={phase === 'playing'}
        lane={lane}
        motion={phase === 'gameover' || phase === 'dying' ? (deathType === 'fall' ? 'fall' : 'crash') : motion}
        turn={turn}
        zone={0}
        entities={entities}
        speed={speed}
        skin={preferences.skin}
        cameraMotion={preferences.cameraMotion}
        particlesEnabled={preferences.particles}
        graphics={preferences.graphics}
        cinematic={phase === 'countdown'}
        characterPreview={menuPanel === 'character'}
        previewMotion={previewMotion}
        trailTier={best >= 2500 ? 3 : best >= 1400 ? 2 : best >= 650 ? 1 : 0}
        roadScale={1}
        courseMode={courseMode}
        tilt={tilt}
        runnerX={lane * 2 + tilt * 0.92 + waterDrift}
        portal={portal}
        underwater={underwater}
        onReady={() => setSceneReady(true)}
      />
      {!!portal?.completing && (
        <View
          pointerEvents="none"
          style={[
            styles.worldTransitionVeil,
            { backgroundColor: portalTransitionColor, opacity: portalTransitionStrength * 0.34 },
          ]}
        >
          {portal.completing && (
            <View style={styles.worldTransitionTitleWrap}>
              <Text style={styles.worldTransitionKicker}>YENİ ROTA</Text>
              <Text style={styles.worldTransitionTitle}>{COURSE_LABELS[portal.target] || 'KAYIP TAPINAK'}</Text>
            </View>
          )}
        </View>
      )}
      {!sceneReady && <Animated.View style={[styles.world, styles.legacyWorld, { transform: [{ translateX: worldTranslateX }, { rotateZ: worldRotate }] }]}> 
        <View style={styles.sky}>
          <View style={styles.sun} />
          <View style={styles.cloudSea} />
          <View style={styles.mountainBack} />
          <View style={styles.mountainFront} />
          <View style={styles.temple}>
            <View style={styles.templeRoof} />
            <View style={styles.templeBody}>
              <View style={styles.templeDoor} />
            </View>
          </View>
        </View>
        <JungleSide side="left" />
        <JungleSide side="right" />
        <View style={styles.roadShadow} />
        <View style={styles.road}>
          <View style={[styles.laneLine, { left: '33%' }]} />
          <View style={[styles.laneLine, { left: '66%' }]} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={[styles.roadSlab, { top: `${i * 18}%` }]} />
          ))}
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={`rune-${i}`} style={[styles.roadRune, { top: `${11 + i * 21}%` }]}>
              <Text style={styles.roadRuneText}>◇</Text>
            </View>
          ))}
        </View>
      </Animated.View>}

      {entities
        .slice()
        .sort((a, b) => b.distance - a.distance)
        .map((entity) =>
          entity.kind === 'coin' ? (
            <Coin key={entity.id} entity={entity} />
          ) : ['magnet', 'shield', 'double'].includes(entity.kind) ? (
            <Powerup key={entity.id} entity={entity} />
          ) : null
        )}

      {phase === 'playing' && (
        <SafeAreaView style={[styles.hud, preferences.largeUi && styles.hudLarge]}>
          <View style={[styles.hudPill, { backgroundColor: worldUi.panel, borderColor: worldUi.edge, shadowColor: worldUi.glow }]}>
            <View style={[styles.hudAccent, { backgroundColor: worldUi.accent }]} />
            <Text style={[styles.hudLabel, { color: worldUi.accent }]}>MESAFE</Text>
            <Text style={styles.hudValue}>{Math.floor(score).toString().padStart(5, '0')}</Text>
          </View>
          <View style={[styles.coursePill, { backgroundColor: worldUi.panel, borderColor: worldUi.edge, shadowColor: worldUi.glow }]}>
            <View style={[styles.courseDiamond, { borderColor: worldUi.accent }]} />
            <Text style={[styles.coursePillText, { color: worldUi.accent }]}>{COURSE_LABELS[courseMode]}</Text>
          </View>
          <Pressable
            style={({ pressed }) => [styles.pauseButton, { backgroundColor: worldUi.panel, borderColor: worldUi.edge }, pressed && styles.hudButtonPressed]}
            onPress={() => {
              phaseRef.current = 'paused';
              setPhase('paused');
            }}
          >
            <Text style={styles.pauseIcon}>Ⅱ</Text>
          </Pressable>
        </SafeAreaView>
      )}
      {phase === 'playing' && combo >= 2 && (
        <View style={styles.comboHud}>
          <Text style={styles.comboValue}>x{combo}</Text>
          <Text style={styles.comboLabel}>KUSURSUZ SERİ</Text>
        </View>
      )}
      {phase === 'playing' && entities.some((entity) => entity.kind === 'whirlpool' && entity.lane === lane && entity.distance < 34 && entity.distance > 2) && (
        <View style={styles.mechanicHint} pointerEvents="none">
          <Text style={styles.mechanicHintTitle}>GİRDAP!</Text>
          <Text style={styles.mechanicHintText}>HIZLI KAYDIR ×3</Text>
        </View>
      )}
      {phase === 'playing' && underwater && (
        <View style={styles.underwaterBadge} pointerEvents="none">
          <Text style={styles.underwaterBadgeText}>SU ALTI GEÇİDİ</Text>
        </View>
      )}
      {!!perfectText && (
        <View pointerEvents="none" style={styles.perfectToast}>
          <Text style={styles.perfectToastText}>{perfectText}</Text>
        </View>
      )}
      {['countdown', 'resuming'].includes(phase) && (
        <View style={styles.countdownOverlay}>
          <View style={styles.countdownFrameOuter} />
          <View style={styles.countdownFrameInner} />
          <Text style={styles.countdownKicker}>{phase === 'resuming' ? 'HAZIR OL' : 'KAÇIŞ BAŞLIYOR'}</Text>
          <Text style={styles.countdownValue}>{countdown > 0 ? countdown : 'KOŞ!'}</Text>
          <Text style={styles.countdownHint}>{phase === 'resuming' ? 'Yol kaldığı yerden devam edecek' : 'Yukarı zıpla · Aşağı kay · Kavşakta yön ver'}</Text>
        </View>
      )}
      {phase === 'tutorial' && (
        <View style={styles.tutorialOverlay} pointerEvents="none">
          <View style={styles.tutorialCard}>
            <Text style={styles.tutorialStep}>EĞİTİM {tutorialStep + 1}/3</Text>
            <Text style={styles.tutorialGesture}>{['↑', '↓', '← →'][tutorialStep]}</Text>
            <Text style={styles.tutorialTitle}>{['YUKARI KAYDIR', 'AŞAĞI KAYDIR', 'SAĞA VEYA SOLA KAYDIR'][tutorialStep]}</Text>
            <Text style={styles.tutorialDescription}>{['Engellerin üzerinden zıpla.', 'Alçak engellerin altından kay.', 'Yolun sonunda doğru yöne dön.'][tutorialStep]}</Text>
          </View>
        </View>
      )}
      {phase === 'playing' && !abilityUsed && (
        <View style={[styles.abilityHud, abilityUsed && styles.abilityHudUsed]}>
          <Text style={styles.abilityHudIcon}>{abilityUsed ? '◇' : '◆'}</Text>
          <Text style={styles.abilityHudText}>
            {abilityUsed
              ? 'YETENEK KULLANILDI'
              : preferences.skin === 'rogue'
                ? 'KESKİN REFLEKS'
                : preferences.skin === 'mage'
                  ? 'ZAMAN BÜYÜSÜ'
                  : preferences.skin === 'knight'
                    ? 'TAŞ ZIRH'
                    : 'SARSILMAZ ADIM'}
          </Text>
        </View>
      )}

      {!sceneReady && (
        <View style={styles.loadingScreen}>
          <View style={styles.loadingMistTop} />
          <View style={styles.loadingHorizon} />
          <View style={styles.loadingTempleSilhouette}>
            <View style={styles.loadingTempleRoof} />
            <View style={styles.loadingTempleBody} />
            <View style={styles.loadingTempleDoor} />
          </View>
          <Text style={styles.loadingChapter}>KAYIP DÜNYALAR • BÖLÜM I</Text>
          <Animated.View
            style={[
              styles.loadingEmblem,
              {
                opacity: loadingPulse.interpolate({ inputRange: [0, 1], outputRange: [0.48, 1] }),
                transform: [
                  { scale: loadingPulse.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.08] }) },
                  { rotate: '45deg' },
                ],
              },
            ]}
          >
            <View style={styles.loadingEmblemInner} />
          </Animated.View>
          <Text style={styles.loadingTitle}>KAYIP TAPINAK</Text>
          <Text style={styles.loadingSubtitle}>Antik geçitler hazırlanıyor</Text>
          <View style={styles.loadingTrack}>
            <Animated.View
              style={[
                styles.loadingFill,
                {
                  transform: [
                    {
                      scaleX: loadingPulse.interpolate({
                        inputRange: [0, 1],
                        outputRange: [0.25, 1],
                      }),
                    },
                  ],
                },
              ]}
            />
          </View>
          <View style={styles.loadingWorldRow}>
            <Text style={styles.loadingWorldOn}>TAPINAK</Text><Text style={styles.loadingWorldDot}>◆</Text>
            <Text style={styles.loadingWorldText}>SU</Text><Text style={styles.loadingWorldDot}>◆</Text>
            <Text style={styles.loadingWorldText}>MAĞARA</Text>
          </View>
          <Text style={styles.loadingHint}>Yolun sonuna güvenme.</Text>
        </View>
      )}

      {phase === 'menu' && menuPanel !== 'character' && (
        <ImageBackground
          source={require('./assets/branding/store-screenshot-02.jpg')}
          resizeMode="cover"
          style={styles.menuBackdrop}
          imageStyle={styles.menuBackdropImage}
        >
          <View style={styles.menuBackdropShade} />
        </ImageBackground>
      )}

      {phase === 'menu' && !menuPanel && (
        <View style={styles.mainMenuOverlay}>
          <View style={styles.menuHero}>
            <View style={styles.eyebrow}>
              <Text style={styles.eyebrowText}>3D SONSUZ KAÇIŞ</Text>
            </View>
            <Text style={styles.title}>KAYIP{'\n'}TAPINAK</Text>
            <Text style={styles.subtitle}>Uçurumun üzerindeki antik yol seni çağırıyor.</Text>
            <View style={styles.selectedRunnerPill}>
              <View style={[styles.selectedRunnerDot, { backgroundColor: CHARACTER_OPTIONS.find((item) => item.id === preferences.skin)?.color }]} />
              <View>
                <Text style={styles.selectedRunnerLabel}>SEÇİLİ KOŞUCU</Text>
                <Text style={styles.selectedRunnerName}>{CHARACTER_OPTIONS.find((item) => item.id === preferences.skin)?.label}</Text>
                <Text style={styles.selectedRunnerRank}>SEVİYE {runnerLevel} · {runnerRank.label}</Text>
              </View>
            </View>
          </View>
          <View style={styles.menuDock}>
            <View style={styles.cardTopBevel} />
            <View style={[styles.cardRivet, styles.cardRivetLeft]} />
            <View style={[styles.cardRivet, styles.cardRivetRight]} />
            <View style={styles.careerRow}>
              <View style={styles.careerItem}><Text style={styles.careerValue}>{best}</Text><Text style={styles.careerLabel}>REKOR</Text></View>
              <View style={styles.careerDivider} />
              <View style={styles.careerItem}><Text style={styles.careerValue}>{career.runs}</Text><Text style={styles.careerLabel}>KOŞU</Text></View>
              <View style={styles.careerDivider} />
              <View style={styles.careerItem}><Text style={styles.careerValue}>{career.distance}</Text><Text style={styles.careerLabel}>TOPLAM</Text></View>
            </View>
            <View style={styles.levelTrackWrap}>
              <View style={styles.levelTrackHeader}><Text style={styles.levelTrackLabel}>KOŞUCU SEVİYESİ {runnerLevel}</Text><Text style={styles.levelTrackValue}>{career.distance % 2500}/2500 XP</Text></View>
              <View style={styles.levelTrack}><View style={[styles.levelTrackFill, { width: `${Math.max(4, (career.distance % 2500) / 25)}%` }]} /></View>
            </View>
            <View style={styles.dailyMissionRow}>
              <View><Text style={styles.dailyMissionKicker}>GÜNLÜK ROTA</Text><Text style={styles.dailyMissionTitle}>1200 mesafe · 8 engel</Text></View>
              <Text style={[styles.dailyMissionState, daily.best >= 1200 && daily.dodges >= 8 && styles.dailyMissionDone]}>{daily.best >= 1200 && daily.dodges >= 8 ? 'TAMAMLANDI' : `${Math.min(1200, daily.best)}/1200`}</Text>
            </View>
            <Pressable style={({ pressed }) => [styles.mainButton, pressed && styles.buttonPressed]} onPress={startGame}>
              <View style={styles.playGlyph}><Text style={styles.playGlyphText}>▶</Text></View>
              <View style={styles.playCopy}><Text style={styles.mainButtonText}>KOŞUYA BAŞLA</Text><Text style={styles.mainButtonSub}>Tapınaktan kaçış başlasın</Text></View>
              <Text style={styles.buttonArrow}>›</Text>
            </Pressable>
            <View style={styles.menuNav}>
              <Pressable style={styles.menuNavButton} onPress={() => setMenuPanel('character')}><Text style={styles.menuNavIcon}>♟</Text><Text style={styles.menuNavText}>KARAKTER</Text><Text style={styles.menuNavSub}>Koşucunu seç</Text></Pressable>
              <Pressable style={styles.menuNavButton} onPress={() => setMenuPanel('challenges')}><Text style={styles.menuNavIcon}>★</Text><Text style={styles.menuNavText}>GÖREVLER</Text><Text style={styles.menuNavSub}>{achievements.length}/{CHALLENGES.length} tamamlandı</Text></Pressable>
              <Pressable style={styles.menuNavButton} onPress={() => setMenuPanel('settings')}><Text style={styles.menuNavIcon}>⚙</Text><Text style={styles.menuNavText}>AYARLAR</Text><Text style={styles.menuNavSub}>{preferences.graphics.toUpperCase()} grafik</Text></Pressable>
            </View>
            <View style={styles.controlStrip}><Text style={styles.controlStripText}>↑ ZIPLA</Text><View style={styles.controlDot} /><Text style={styles.controlStripText}>↓ KAY</Text><View style={styles.controlDot} /><Text style={styles.controlStripText}>← → DÖN</Text></View>
          </View>
        </View>
      )}

      {menuPanel === 'character' && (
        <View style={[styles.panelOverlay, styles.characterPanelOverlay]}>
          <View pointerEvents="none" style={styles.characterStudioVignette} />
          <Pressable style={styles.panelBack} onPress={() => setMenuPanel(null)}>
            <Text style={styles.panelBackArrow}>‹</Text>
            <Text style={styles.panelBackText}>GERİ</Text>
          </Pressable>
          <View style={styles.livePreviewPill}>
            <View style={styles.livePreviewDot} />
            <Text style={styles.livePreviewText}>CANLI İMZA ANİMASYONU</Text>
          </View>
          <View style={styles.characterPreviewBadge} pointerEvents="none">
            <Text style={styles.characterPreviewKicker}>SEÇİLİ KOŞUCU</Text>
            <Text style={styles.characterPreviewName}>{CHARACTER_OPTIONS.find((item) => item.id === preferences.skin)?.label}</Text>
            <View style={styles.characterPreviewDivider} />
            <Text style={styles.characterPreviewMotion}>{CHARACTER_SIGNATURE_LABEL[preferences.skin]}</Text>
          </View>
          <View style={[styles.panelCard, styles.characterPanelCard]}>
            <View style={styles.cardTopBevel} />
            <View style={styles.characterPanelHeader}>
              <View>
                <Text style={[styles.panelTitle, styles.characterPanelTitle]}>Koşucunu seç</Text>
                <Text style={styles.characterSelectedAbility}>
                  {CHARACTER_OPTIONS.find((item) => item.id === preferences.skin)?.ability}
                </Text>
              </View>
              <View style={styles.signatureMotionCard}>
                <Text style={styles.signatureMotionKicker}>İMZA HAREKETİ</Text>
                <Text style={styles.signatureMotionName}>{CHARACTER_SIGNATURE_LABEL[preferences.skin]}</Text>
              </View>
            </View>
            <View style={styles.skinGrid}>
              {CHARACTER_OPTIONS.map((skin) => (
                <Pressable
                  key={skin.id}
                  style={[styles.skinChoice, preferences.skin === skin.id && styles.skinChoiceSelected]}
                  onPress={() => updatePreferences({ skin: skin.id })}
                >
                  <View style={[styles.skinSwatch, { backgroundColor: skin.color }]}><Text style={styles.skinSwatchText}>{skin.symbol}</Text></View>
                  <View style={styles.skinTextBlock}><Text style={styles.skinName}>{skin.label}</Text><Text style={styles.skinAbility}>{skin.ability}</Text></View>
                  {preferences.skin === skin.id && <Text style={styles.skinCheck}>✓</Text>}
                </Pressable>
              ))}
            </View>
            <Pressable style={styles.panelClose} onPress={() => setMenuPanel(null)}>
              <Text style={styles.panelCloseText}>TAMAM</Text>
            </Pressable>
          </View>
        </View>
      )}

      {menuPanel === 'settings' && (
        <View style={styles.panelOverlay}>
          <View style={styles.panelCard}>
            <View style={styles.cardTopBevel} />
            <Pressable style={styles.panelBackInline} onPress={() => setMenuPanel(null)}>
              <Text style={styles.panelBackArrow}>‹</Text><Text style={styles.panelBackText}>GERİ</Text>
            </Pressable>
            <Text style={styles.panelKicker}>AYARLAR</Text>
            <Text style={styles.panelTitle}>Oyun deneyimi</Text>
            <Pressable
              style={styles.settingRow}
              onPress={() => updatePreferences({ cameraMotion: !preferences.cameraMotion })}
            >
              <View>
                <Text style={styles.settingName}>Kamera hareketi</Text>
                <Text style={styles.settingDescription}>Koşu salınımı ve hız efekti</Text>
              </View>
              <View style={[styles.toggle, preferences.cameraMotion && styles.toggleOn]}>
                <View style={[styles.toggleKnob, preferences.cameraMotion && styles.toggleKnobOn]} />
              </View>
            </Pressable>
            <View style={styles.graphicsBlock}>
              <Text style={styles.settingName}>Grafik kalitesi</Text>
              <Text style={styles.settingDescription}>Cihazına uygun kaliteyi seç</Text>
              <View style={styles.graphicsChoices}>
                {[
                  ['low', 'DÜŞÜK'],
                  ['medium', 'ORTA'],
                  ['high', 'YÜKSEK'],
                ].map(([id, label]) => (
                  <Pressable
                    key={id}
                    style={[styles.graphicsChoice, preferences.graphics === id && styles.graphicsChoiceOn]}
                    onPress={() => updatePreferences({ graphics: id })}
                  >
                    <Text style={[styles.graphicsChoiceText, preferences.graphics === id && styles.graphicsChoiceTextOn]}>
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <Pressable
              style={styles.settingRow}
              onPress={() => updatePreferences({ particles: !preferences.particles })}
            >
              <View>
                <Text style={styles.settingName}>Taş tozu efekti</Text>
                <Text style={styles.settingDescription}>Düşük cihazlarda kapatılabilir</Text>
              </View>
              <View style={[styles.toggle, preferences.particles && styles.toggleOn]}>
                <View style={[styles.toggleKnob, preferences.particles && styles.toggleKnobOn]} />
              </View>
            </Pressable>
            <Pressable
              style={styles.settingRow}
              onPress={() => updatePreferences({ sound: !preferences.sound })}
            >
              <View>
                <Text style={styles.settingName}>Müzik ve ortam sesi</Text>
                <Text style={styles.settingDescription}>Hıza göre değişen dinamik ses</Text>
              </View>
              <View style={[styles.toggle, preferences.sound && styles.toggleOn]}>
                <View style={[styles.toggleKnob, preferences.sound && styles.toggleKnobOn]} />
              </View>
            </Pressable>
            <View style={styles.graphicsBlock}>
              <Text style={styles.settingName}>Kontrol hassasiyeti</Text>
              <View style={styles.graphicsChoices}>
                {[['low', 'DÜŞÜK'], ['normal', 'NORMAL'], ['high', 'YÜKSEK']].map(([id, label]) => (
                  <Pressable key={id} style={[styles.graphicsChoice, preferences.sensitivity === id && styles.graphicsChoiceOn]} onPress={() => updatePreferences({ sensitivity: id })}>
                    <Text style={[styles.graphicsChoiceText, preferences.sensitivity === id && styles.graphicsChoiceTextOn]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={styles.accessibilityRow}>
              <Pressable style={[styles.accessibilityChoice, preferences.haptics && styles.accessibilityChoiceOn]} onPress={() => updatePreferences({ haptics: !preferences.haptics })}>
                <Text style={styles.accessibilityChoiceTitle}>TİTREŞİM</Text><Text style={styles.accessibilityChoiceState}>{preferences.haptics ? 'AÇIK' : 'KAPALI'}</Text>
              </Pressable>
              <Pressable style={[styles.accessibilityChoice, preferences.largeUi && styles.accessibilityChoiceOn]} onPress={() => updatePreferences({ largeUi: !preferences.largeUi })}>
                <Text style={styles.accessibilityChoiceTitle}>BÜYÜK HUD</Text><Text style={styles.accessibilityChoiceState}>{preferences.largeUi ? 'AÇIK' : 'KAPALI'}</Text>
              </Pressable>
              <Pressable style={[styles.accessibilityChoice, preferences.highContrast && styles.accessibilityChoiceOn]} onPress={() => updatePreferences({ highContrast: !preferences.highContrast })}>
                <Text style={styles.accessibilityChoiceTitle}>KONTRAST</Text><Text style={styles.accessibilityChoiceState}>{preferences.highContrast ? 'YÜKSEK' : 'NORMAL'}</Text>
              </Pressable>
            </View>
            <Pressable style={styles.panelClose} onPress={() => setMenuPanel(null)}>
              <Text style={styles.panelCloseText}>TAMAM</Text>
            </Pressable>
          </View>
        </View>
      )}

      {menuPanel === 'challenges' && (
        <View style={styles.panelOverlay}>
          <View style={styles.panelCard}>
            <View style={styles.cardTopBevel} />
            <Pressable style={styles.panelBackInline} onPress={() => setMenuPanel(null)}>
              <Text style={styles.panelBackArrow}>‹</Text><Text style={styles.panelBackText}>GERİ</Text>
            </Pressable>
            <Text style={styles.panelKicker}>BAŞARIMLAR</Text>
            <Text style={styles.panelTitle}>{achievements.length}/{CHALLENGES.length} tamamlandı</Text>
            {CHALLENGES.map((challenge) => {
              const unlocked = achievements.includes(challenge.id);
              return (
                <View key={challenge.id} style={[styles.challengeRow, unlocked && styles.challengeRowDone]}>
                  <Text style={styles.challengeIcon}>{unlocked ? '✓' : '◇'}</Text>
                  <View style={styles.challengeCopy}>
                    <Text style={styles.challengeTitle}>{challenge.title}</Text>
                    <Text style={styles.challengeDescription}>{challenge.description}</Text>
                  </View>
                </View>
              );
            })}
            <Pressable style={styles.panelClose} onPress={() => setMenuPanel(null)}>
              <Text style={styles.panelCloseText}>TAMAM</Text>
            </Pressable>
          </View>
        </View>
      )}

      {phase === 'gameover' && (
        <View style={styles.overlay}>
          <View style={styles.gameOverCard}>
            <View style={styles.cardTopBevel} />
            <Text style={styles.gameOverKicker}>KOŞU SONA ERDİ</Text>
            <Text style={styles.gameOverTitle}>{deathType === 'fall' ? 'Uçurum yolu yuttu' : 'Engele çarptın'}</Text>
            <View style={styles.resultRow}>
              <View style={styles.resultItem}>
                <Text style={styles.resultLabel}>SKOR</Text>
                <Text style={styles.resultValue}>{Math.floor(score)}</Text>
              </View>
              <View style={styles.resultDivider} />
              <View style={styles.resultItem}>
                <Text style={styles.resultLabel}>REKOR</Text>
                <Text style={styles.resultValue}>{Math.max(best, Math.floor(score))}</Text>
              </View>
            </View>
            <View style={styles.runSummary}>
              <Text style={styles.runSummaryText}>ZIPLAMA {runStats.jumps}</Text>
              <Text style={styles.runSummaryText}>KAYMA {runStats.slides}</Text>
              <Text style={styles.runSummaryText}>ENGEL {runStats.dodges}</Text>
              <Text style={styles.runSummaryText}>DÖNÜŞ {runStats.turns}</Text>
            </View>
            <Text style={styles.resultRank}>AÇILAN KOŞU İZİ · {runnerRank.label}</Text>
            <Pressable style={({ pressed }) => [styles.mainButton, pressed && styles.buttonPressed]} onPress={startGame}>
              <Text style={styles.mainButtonText}>TEKRAR KOŞ</Text>
              <Text style={styles.buttonArrow}>↻</Text>
            </Pressable>
          </View>
        </View>
      )}

      {phase === 'paused' && (
        <View style={styles.overlay}>
          <View style={styles.pauseCard}>
            <View style={styles.cardTopBevel} />
            <Text style={styles.gameOverKicker}>OYUN DURAKLATILDI</Text>
            <Text style={styles.gameOverTitle}>Nefesini topla</Text>
            <Pressable
              style={({ pressed }) => [styles.mainButton, pressed && styles.buttonPressed]}
              onPress={() => {
                setCountdown(3);
                phaseRef.current = 'resuming';
                setPhase('resuming');
              }}
            >
              <Text style={styles.mainButtonText}>DEVAM ET</Text>
              <Text style={styles.buttonArrow}>›</Text>
            </Pressable>
            <Pressable style={styles.secondaryButton} onPress={startGame}>
              <Text style={styles.secondaryButtonText}>YENİDEN BAŞLAT</Text>
            </Pressable>
            <Pressable style={styles.menuExitButton} onPress={returnToMainMenu}>
              <Text style={styles.menuExitIcon}>⌂</Text>
              <Text style={styles.menuExitText}>ANA MENÜ</Text>
            </Pressable>
          </View>
        </View>
      )}

      {phase === 'playing' && (
        <View style={styles.speedBar}>
          <View style={[styles.speedFill, { width: `${Math.min(100, ((speed - 30) / 30) * 100)}%` }]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.ink, overflow: 'hidden' },
  worldTransitionVeil: { ...StyleSheet.absoluteFillObject, zIndex: 88, alignItems: 'center', justifyContent: 'center' },
  worldTransitionLine: { position: 'absolute', width: '78%', height: '42%', borderWidth: 2, transform: [{ perspective: 420 }, { rotateX: '14deg' }, { rotateZ: '45deg' }], opacity: 0.72 },
  worldTransitionTitleWrap: { paddingHorizontal: 24, paddingVertical: 14, borderRadius: 12, backgroundColor: 'rgba(3,12,9,0.78)', borderWidth: 1, borderColor: 'rgba(255,239,196,0.55)', alignItems: 'center' },
  worldTransitionKicker: { color: '#b8bca9', fontSize: 8, fontWeight: '900', letterSpacing: 2.5 },
  worldTransitionTitle: { color: '#fff0c8', fontSize: 19, fontWeight: '900', letterSpacing: 1.2, marginTop: 3 },
  world: { ...StyleSheet.absoluteFillObject },
  legacyWorld: { opacity: 0 },
  sky: { ...StyleSheet.absoluteFillObject, bottom: '67%', backgroundColor: '#d8894d' },
  cloudSea: { position: 'absolute', left: -60, right: -60, bottom: -28, height: 68, borderRadius: 34, backgroundColor: 'rgba(236,207,163,0.42)' },
  sun: { position: 'absolute', width: 116, height: 116, borderRadius: 58, backgroundColor: '#ffd88b', top: 54, left: SCREEN_WIDTH / 2 - 58, opacity: 0.9 },
  mountainBack: { position: 'absolute', width: 320, height: 180, backgroundColor: '#486447', transform: [{ rotate: '45deg' }], bottom: -128, left: -60 },
  mountainFront: { position: 'absolute', width: 360, height: 210, backgroundColor: '#284b38', transform: [{ rotate: '45deg' }], bottom: -155, right: -70 },
  temple: { position: 'absolute', top: 98, left: SCREEN_WIDTH / 2 - 47, width: 94, alignItems: 'center' },
  templeRoof: { width: 110, height: 22, backgroundColor: '#463c2f', transform: [{ perspective: 100 }, { rotateX: '35deg' }], borderTopLeftRadius: 5, borderTopRightRadius: 5 },
  templeBody: { width: 82, height: 74, backgroundColor: '#695a42', borderWidth: 4, borderColor: '#3d392d', alignItems: 'center', justifyContent: 'flex-end' },
  templeDoor: { width: 26, height: 40, backgroundColor: '#13231c', borderTopLeftRadius: 13, borderTopRightRadius: 13 },
  roadShadow: { position: 'absolute', top: ROAD_TOP + 18, left: SCREEN_WIDTH * 0.2, width: SCREEN_WIDTH * 0.6, height: ROAD_HEIGHT + 110, backgroundColor: '#020504', shadowColor: '#000', shadowOpacity: 1, shadowRadius: 25 },
  road: { position: 'absolute', top: ROAD_TOP, left: SCREEN_WIDTH * 0.14, width: SCREEN_WIDTH * 0.72, height: ROAD_HEIGHT + 100, backgroundColor: '#927a58', borderLeftWidth: 10, borderRightWidth: 10, borderColor: '#383b2b', transform: [{ perspective: 430 }, { rotateX: '17deg' }] },
  roadSlab: { position: 'absolute', left: 0, right: 0, height: 2, backgroundColor: 'rgba(52,41,29,0.34)' },
  roadRune: { position: 'absolute', left: '48%', opacity: 0.22 },
  roadRuneText: { color: '#f3cf78', fontSize: 21, fontWeight: '900' },
  roadCutoff: { position: 'absolute', zIndex: 9, backgroundColor: '#020706', overflow: 'hidden', borderBottomWidth: 7, borderBottomColor: '#384339' },
  chasmMist: { position: 'absolute', left: -20, right: -20, bottom: 0, height: 42, borderRadius: 22, backgroundColor: 'rgba(132,157,134,0.12)' },
  branchRoad: { position: 'absolute', zIndex: 10, backgroundColor: '#8d7655', borderTopWidth: 7, borderBottomWidth: 7, borderColor: '#393d2e', overflow: 'hidden' },
  branchCrack: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(45,36,27,0.32)', transform: [{ rotate: '12deg' }] },
  cliffLip: { position: 'absolute', zIndex: 12, height: 10, backgroundColor: '#252d27', borderTopWidth: 3, borderTopColor: '#4d594b' },
  turnBeacon: { position: 'absolute', zIndex: 14, width: 42, height: 67, backgroundColor: '#493a28', borderWidth: 4, borderColor: '#24251e', borderTopLeftRadius: 9, borderTopRightRadius: 9, alignItems: 'center', justifyContent: 'center' },
  turnBeaconArrow: { color: '#ffd25d', fontSize: 27, fontWeight: '900', textShadowColor: '#8d5418', textShadowRadius: 7 },
  laneLine: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(245,231,192,0.18)' },
  jungleSide: { position: 'absolute', top: ROAD_TOP - 25, bottom: 0, width: SCREEN_WIDTH * 0.18, backgroundColor: '#020706', overflow: 'visible' },
  jungleLeft: { left: 0 },
  jungleRight: { right: 0 },
  cliffFace: { position: 'absolute', top: 0, bottom: 0, width: 58, backgroundColor: '#192b24', borderColor: '#31483b' },
  cliffFaceLeft: { right: -4, borderRightWidth: 5 },
  cliffFaceRight: { left: -4, borderLeftWidth: 5 },
  cliffLedge: { position: 'absolute', width: 74, height: 28, borderRadius: 8, backgroundColor: '#263b30', borderTopWidth: 7, borderTopColor: '#3d5543' },
  tree: { position: 'absolute', width: 70, height: 95, alignItems: 'center' },
  leaves: { width: 70, height: 68, borderRadius: 35, backgroundColor: '#1b5e3c', borderWidth: 8, borderColor: '#164d32', zIndex: 2 },
  trunk: { width: 14, height: 43, backgroundColor: '#59422e', marginTop: -11 },
  coin: { position: 'absolute', zIndex: 8, backgroundColor: COLORS.gold, borderWidth: 3, borderColor: '#ffe59a', alignItems: 'center', justifyContent: 'center', shadowColor: '#ffcf55', shadowRadius: 10, shadowOpacity: 0.8 },
  coinMark: { color: '#9a6213', fontWeight: '900' },
  powerup: { position: 'absolute', zIndex: 11, backgroundColor: '#133d34', borderWidth: 3, borderColor: '#71e1bc', alignItems: 'center', justifyContent: 'center', shadowColor: '#5fffd0', shadowRadius: 14, shadowOpacity: 0.9 },
  powerupText: { color: '#f8e9b7', fontWeight: '900' },
  obstacle: { position: 'absolute', zIndex: 7, alignItems: 'center', justifyContent: 'center' },
  rock: { backgroundColor: '#514a42', borderWidth: 4, borderColor: '#776c5d', transform: [{ rotate: '-4deg' }] },
  gate: { backgroundColor: '#72542f', borderWidth: 5, borderColor: '#3e3727' },
  arch: { backgroundColor: '#665334', borderWidth: 6, borderColor: '#30291e', borderTopLeftRadius: 20, borderTopRightRadius: 20 },
  gap: { backgroundColor: '#030807', borderWidth: 5, borderColor: '#30291e', transform: [{ perspective: 180 }, { rotateX: '58deg' }], shadowColor: '#000', shadowOpacity: 1, shadowRadius: 14 },
  gateGap: { width: '58%', height: '66%', backgroundColor: '#151f19', position: 'absolute', bottom: -5, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  fire: { backgroundColor: 'rgba(178,62,26,0.38)', borderWidth: 2, borderColor: '#e56b28' },
  player: { position: 'absolute', left: SCREEN_WIDTH / 2 - 32, top: PLAYER_Y - 96, width: 64, height: 104, alignItems: 'center', zIndex: 20, opacity: 0 },
  playerShadow: { position: 'absolute', width: 60, height: 18, borderRadius: 30, backgroundColor: 'rgba(0,0,0,0.35)', bottom: -6, transform: [{ scaleX: 1.35 }] },
  playerHead: { width: 31, height: 32, borderRadius: 14, backgroundColor: '#bd744c', borderWidth: 3, borderColor: '#2b241e', zIndex: 5 },
  hood: { position: 'absolute', width: 37, height: 25, borderTopLeftRadius: 18, borderTopRightRadius: 18, backgroundColor: '#284b3d', borderWidth: 3, borderColor: '#202b25', top: -8, left: -6 },
  hair: { position: 'absolute', top: 5, left: -1, width: 8, height: 17, borderRadius: 5, backgroundColor: '#251e19', zIndex: 2 },
  ear: { position: 'absolute', right: -5, top: 12, width: 7, height: 9, borderRadius: 4, backgroundColor: '#c98157' },
  playerBody: { width: 40, height: 47, marginTop: -2, backgroundColor: '#d68b32', borderWidth: 4, borderColor: '#30271f', borderRadius: 9, overflow: 'visible', zIndex: 3 },
  sash: { width: 55, height: 9, backgroundColor: '#a92f2b', transform: [{ rotate: '-37deg' }], marginTop: 12, marginLeft: -9 },
  backpack: { position: 'absolute', width: 32, height: 34, borderRadius: 8, backgroundColor: '#695035', borderWidth: 3, borderColor: '#302820', left: 5, top: 4 },
  backpackFlap: { width: 21, height: 9, borderRadius: 3, backgroundColor: '#8a6a44', margin: 3 },
  playerArmLeft: { position: 'absolute', width: 12, height: 42, borderRadius: 7, backgroundColor: '#c57c45', borderWidth: 3, borderColor: '#2b241e', left: 4, top: 39, transform: [{ rotate: '22deg' }], zIndex: 2 },
  playerArmRight: { position: 'absolute', width: 12, height: 42, borderRadius: 7, backgroundColor: '#c57c45', borderWidth: 3, borderColor: '#2b241e', right: 4, top: 36, transform: [{ rotate: '-24deg' }], zIndex: 4 },
  playerHand: { position: 'absolute', bottom: -5, left: -1, width: 9, height: 10, borderRadius: 5, backgroundColor: '#bd744c' },
  playerLegs: { flexDirection: 'row', gap: 7, marginTop: -3, zIndex: 2 },
  leg: { width: 13, height: 31, borderRadius: 5, backgroundColor: '#253a32', borderWidth: 3, borderColor: '#241f1b' },
  legLeft: { transform: [{ rotate: '7deg' }] },
  legRight: { transform: [{ rotate: '-7deg' }] },
  boot: { position: 'absolute', bottom: -5, left: -4, width: 17, height: 9, borderRadius: 4, backgroundColor: '#30271f' },
  hud: { position: 'absolute', top: 0, left: 18, right: 18, flexDirection: 'row', justifyContent: 'space-between', zIndex: 50 },
  hudLarge: { left: 10, right: 10, transform: [{ scale: 1.08 }] },
  hudPill: { marginTop: 12, minWidth: 83, paddingHorizontal: 15, paddingTop: 12, paddingBottom: 9, borderRadius: 12, borderWidth: 1.5, borderBottomWidth: 4, overflow: 'hidden', shadowOpacity: 0.65, shadowRadius: 12, elevation: 9 },
  hudAccent: { position: 'absolute', left: 0, right: 0, top: 0, height: 3, opacity: 0.9 },
  coursePill: { position: 'absolute', top: 14, left: 96, right: 69, minHeight: 38, paddingHorizontal: 22, borderRadius: 11, borderWidth: 1.5, borderBottomWidth: 3, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', shadowOpacity: 0.55, shadowRadius: 10, elevation: 8 },
  courseDiamond: { width: 9, height: 9, borderWidth: 2, transform: [{ rotate: '45deg' }], opacity: 0.9 },
  coursePillDanger: { borderColor: 'rgba(234,113,68,0.76)', backgroundColor: 'rgba(46,22,14,0.82)' },
  coursePillText: { color: COLORS.cream, fontSize: 9, fontWeight: '900', letterSpacing: 0.8, textAlign: 'center' },
  mechanicHint: { position: 'absolute', top: 112, alignSelf: 'center', minWidth: 150, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 16, backgroundColor: 'rgba(7,38,46,0.88)', borderWidth: 1, borderColor: '#8de0da', alignItems: 'center', zIndex: 60 },
  mechanicHintTitle: { color: '#d8fffb', fontSize: 14, fontWeight: '900', letterSpacing: 2 },
  mechanicHintText: { color: '#7fd4d0', fontSize: 10, fontWeight: '800', letterSpacing: 1.2, marginTop: 2 },
  underwaterBadge: { position: 'absolute', bottom: 92, alignSelf: 'center', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 13, backgroundColor: 'rgba(8,45,57,0.72)', borderWidth: 1, borderColor: 'rgba(157,224,221,0.55)', zIndex: 40 },
  underwaterBadgeText: { color: '#c8efec', fontSize: 9, fontWeight: '900', letterSpacing: 1.5 },
  coinPill: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  pauseButton: { marginTop: 12, width: 46, height: 46, borderRadius: 11, borderWidth: 1.5, borderBottomWidth: 4, alignItems: 'center', justifyContent: 'center', elevation: 8 },
  hudButtonPressed: { transform: [{ translateY: 2 }], borderBottomWidth: 2, opacity: 0.88 },
  pauseIcon: { color: COLORS.cream, fontSize: 17, fontWeight: '900', letterSpacing: -2 },
  hudLabel: { color: '#aaa98f', fontSize: 9, fontWeight: '800', letterSpacing: 1.8 },
  hudValue: { color: COLORS.cream, fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  smallCoin: { color: COLORS.gold, fontSize: 18 },
  buffBar: { position: 'absolute', zIndex: 70, top: 91, left: 18, gap: 7, alignItems: 'flex-start' },
  abilityHud: { position: 'absolute', zIndex: 72, top: 92, right: 18, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 11, backgroundColor: 'rgba(10,42,34,0.9)', borderWidth: 1, borderColor: COLORS.gold },
  abilityHudUsed: { opacity: 0.48, borderColor: '#65736a' },
  abilityHudIcon: { color: COLORS.gold, fontSize: 11, fontWeight: '900' },
  abilityHudText: { color: COLORS.cream, fontSize: 7, fontWeight: '900', letterSpacing: 0.8 },
  comboHud: { position: 'absolute', zIndex: 74, top: 154, right: 18, alignItems: 'flex-end', paddingHorizontal: 11, paddingVertical: 7, borderRadius: 12, backgroundColor: 'rgba(80,45,10,0.88)', borderWidth: 1, borderColor: COLORS.gold },
  comboValue: { color: COLORS.gold, fontSize: 20, lineHeight: 21, fontWeight: '900' },
  comboLabel: { color: COLORS.cream, fontSize: 7, fontWeight: '900', letterSpacing: 1 },
  perfectToast: { position: 'absolute', zIndex: 96, top: '34%', left: 0, right: 0, alignItems: 'center' },
  perfectToastText: { color: '#ffe175', fontSize: 24, fontWeight: '900', letterSpacing: 1.5, textShadowColor: '#5e2e08', textShadowOffset: { width: 2, height: 3 }, textShadowRadius: 2 },
  buffPill: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 12, backgroundColor: 'rgba(10,42,34,0.9)', borderWidth: 1, borderColor: '#55b999' },
  buffIcon: { color: '#f4ca57', fontSize: 13, fontWeight: '900' },
  buffName: { color: '#e7f4e8', fontSize: 9, fontWeight: '900', letterSpacing: 1.1 },
  turnWarning: { position: 'absolute', top: 104, left: SCREEN_WIDTH / 2 - 62, width: 124, minHeight: 104, zIndex: 90, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(7,19,15,0.91)', borderWidth: 3, borderColor: COLORS.gold, borderRadius: 18, shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 18 },
  turnWarningFar: { opacity: 0.72, transform: [{ scale: 0.78 }] },
  turnWarningWrong: { borderColor: '#e24b3f', backgroundColor: 'rgba(80,13,10,0.94)' },
  turnKicker: { color: '#bdb79e', fontSize: 9, fontWeight: '900', letterSpacing: 2 },
  turnArrow: { color: COLORS.gold, fontSize: 44, lineHeight: 47, fontWeight: '900' },
  turnText: { color: COLORS.cream, fontSize: 10, fontWeight: '900', letterSpacing: 1.3 },
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 100, backgroundColor: 'rgba(1,8,6,0.72)', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28 },
  mainMenuOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 100, justifyContent: 'space-between', paddingTop: 58, paddingHorizontal: 18, paddingBottom: 16, backgroundColor: 'rgba(2,10,8,0.24)' },
  menuBackdrop: { ...StyleSheet.absoluteFillObject, zIndex: 90 },
  menuBackdropImage: { opacity: 0.94 },
  menuBackdropShade: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(2,12,9,0.28)' },
  menuHero: { alignItems: 'flex-start', paddingHorizontal: 7 },
  eyebrow: { backgroundColor: COLORS.gold, paddingHorizontal: 13, paddingVertical: 5, borderRadius: 4, transform: [{ rotate: '-2deg' }] },
  eyebrowText: { color: '#3a2816', fontSize: 11, fontWeight: '900', letterSpacing: 2.2 },
  title: { color: COLORS.cream, fontSize: Math.min(55, SCREEN_WIDTH * 0.14), lineHeight: Math.min(52, SCREEN_WIDTH * 0.13), textAlign: 'left', fontWeight: '900', letterSpacing: -1, marginTop: 12, textShadowColor: '#1d1b15', textShadowOffset: { width: 3, height: 4 }, textShadowRadius: 0 },
  subtitle: { color: '#d7d3b9', fontSize: 13, textAlign: 'left', maxWidth: 270, lineHeight: 19, marginTop: 8 },
  selectedRunnerPill: { marginTop: 13, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 12, backgroundColor: 'rgba(4,18,14,0.78)', borderWidth: 1, borderColor: 'rgba(240,192,91,0.42)' },
  selectedRunnerDot: { width: 23, height: 23, borderRadius: 8, borderWidth: 2, borderColor: '#f0d596' },
  selectedRunnerLabel: { color: '#8fa396', fontSize: 6.5, fontWeight: '900', letterSpacing: 1.1 },
  selectedRunnerName: { color: COLORS.cream, fontSize: 10, fontWeight: '900', marginTop: 1 },
  selectedRunnerRank: { color: COLORS.gold, fontSize: 6.5, fontWeight: '900', letterSpacing: 0.8, marginTop: 2 },
  menuDock: { width: '100%', borderRadius: 20, padding: 14, paddingTop: 18, backgroundColor: 'rgba(6,23,18,0.96)', borderWidth: 1.5, borderBottomWidth: 6, borderColor: '#69562f', borderBottomColor: '#171d17', shadowColor: '#000', shadowOpacity: 0.72, shadowRadius: 24, elevation: 20, overflow: 'hidden' },
  cardTopBevel: { position: 'absolute', top: 0, left: 16, right: 16, height: 4, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, backgroundColor: 'rgba(245,185,66,0.78)' },
  cardRivet: { position: 'absolute', top: 8, width: 5, height: 5, borderRadius: 3, backgroundColor: '#b29354', borderWidth: 1, borderColor: '#4a3c22' },
  cardRivetLeft: { left: 9 },
  cardRivetRight: { right: 9 },
  careerRow: { flexDirection: 'row', alignItems: 'center', width: '100%', marginBottom: 13 },
  careerItem: { flex: 1, alignItems: 'center' },
  careerValue: { color: COLORS.cream, fontSize: 18, fontWeight: '900' },
  careerLabel: { color: '#829485', fontSize: 8, fontWeight: '900', letterSpacing: 1.3, marginTop: 3 },
  careerDivider: { width: 1, height: 25, backgroundColor: '#526253' },
  levelTrackWrap: { marginBottom: 12 },
  levelTrackHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  levelTrackLabel: { color: COLORS.gold, fontSize: 7, fontWeight: '900', letterSpacing: 1 },
  levelTrackValue: { color: '#8ea094', fontSize: 7, fontWeight: '800' },
  levelTrack: { height: 5, borderRadius: 3, backgroundColor: '#243a30', overflow: 'hidden' },
  levelTrackFill: { height: '100%', borderRadius: 3, backgroundColor: COLORS.gold },
  dailyMissionRow: { minHeight: 40, marginBottom: 11, paddingHorizontal: 10, borderRadius: 9, borderWidth: 1, borderColor: '#355345', backgroundColor: 'rgba(10,35,27,0.86)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dailyMissionKicker: { color: '#65cba4', fontSize: 6.5, fontWeight: '900', letterSpacing: 1.2 },
  dailyMissionTitle: { color: COLORS.cream, fontSize: 8, fontWeight: '800', marginTop: 2 },
  dailyMissionState: { color: '#9ba99d', fontSize: 7, fontWeight: '900' },
  dailyMissionDone: { color: COLORS.gold },
  mainButton: { width: '100%', maxWidth: 330, height: 62, borderRadius: 12, backgroundColor: COLORS.gold, borderWidth: 1.5, borderTopColor: '#ffe19a', borderLeftColor: '#e6a933', borderRightColor: '#a76b18', borderBottomWidth: 7, borderBottomColor: '#7b4810', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 13, alignSelf: 'center', shadowColor: '#f5b942', shadowOpacity: 0.32, shadowRadius: 12, elevation: 10 },
  buttonPressed: { transform: [{ translateY: 4 }, { scale: 0.992 }], borderBottomWidth: 3, shadowOpacity: 0.12 },
  mainButtonText: { color: '#332517', fontSize: 17, fontWeight: '900', letterSpacing: 1.4 },
  mainButtonSub: { color: '#6a4517', fontSize: 8, fontWeight: '800', marginTop: 2 },
  playGlyph: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#312311' },
  playGlyphText: { color: COLORS.gold, fontSize: 14, marginLeft: 2 },
  playCopy: { flex: 1 },
  buttonArrow: { color: '#332517', fontSize: 29, lineHeight: 30, fontWeight: '900' },
  instructions: { flexDirection: 'row', marginTop: 30, gap: 22 },
  instruction: { alignItems: 'center', gap: 6 },
  gesture: { color: COLORS.cream, fontSize: 22, fontWeight: '800' },
  instructionText: { color: '#b8b49d', fontSize: 8, fontWeight: '800', letterSpacing: 0.9 },
  menuNav: { flexDirection: 'row', gap: 7, marginTop: 11 },
  menuNavButton: { flex: 1, height: 70, borderRadius: 11, backgroundColor: '#0c2a21', borderWidth: 1, borderTopColor: '#52705f', borderBottomWidth: 4, borderBottomColor: '#06150f', alignItems: 'flex-start', justifyContent: 'center', paddingHorizontal: 9, elevation: 5 },
  menuNavIcon: { color: COLORS.gold, fontSize: 16, marginBottom: 3 },
  menuNavText: { color: COLORS.cream, fontSize: 8, fontWeight: '900', letterSpacing: 0.7 },
  menuNavSub: { color: '#809789', fontSize: 6.5, marginTop: 2 },
  controlStrip: { height: 28, marginTop: 9, borderRadius: 9, backgroundColor: '#071a14', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  controlStripText: { color: '#8fa093', fontSize: 7, fontWeight: '900', letterSpacing: 0.5 },
  controlDot: { width: 3, height: 3, borderRadius: 2, backgroundColor: COLORS.gold },
  panelOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 180, backgroundColor: 'rgba(3,10,8,0.86)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  characterPanelOverlay: { justifyContent: 'flex-end', backgroundColor: 'rgba(1,7,5,0.02)', paddingHorizontal: 10, paddingBottom: 10 },
  characterStudioVignette: { ...StyleSheet.absoluteFillObject, borderWidth: 18, borderColor: 'rgba(1,9,6,0.3)', borderBottomWidth: 145, borderBottomColor: 'rgba(1,8,6,0.54)' },
  panelBack: { position: 'absolute', zIndex: 4, top: 48, left: 20, height: 40, paddingHorizontal: 12, borderRadius: 12, backgroundColor: 'rgba(5,23,17,0.9)', borderWidth: 1, borderColor: '#56705f', flexDirection: 'row', alignItems: 'center', gap: 5 },
  panelBackInline: { alignSelf: 'flex-start', height: 34, paddingRight: 10, flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 8 },
  panelBackArrow: { color: COLORS.gold, fontSize: 29, lineHeight: 30, fontWeight: '700' },
  panelBackText: { color: COLORS.cream, fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  livePreviewPill: { position: 'absolute', zIndex: 4, top: 52, right: 20, height: 32, paddingHorizontal: 10, borderRadius: 11, backgroundColor: 'rgba(5,23,17,0.88)', borderWidth: 1, borderColor: '#49715d', flexDirection: 'row', alignItems: 'center', gap: 6 },
  livePreviewDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#53e19d' },
  livePreviewText: { color: '#ccebd8', fontSize: 7, fontWeight: '900', letterSpacing: 0.7 },
  characterPreviewBadge: { position: 'absolute', zIndex: 3, top: 104, left: 20, width: 132, paddingHorizontal: 13, paddingVertical: 10, borderRadius: 11, backgroundColor: 'rgba(4,20,15,0.84)', borderWidth: 1, borderTopColor: '#efd184', borderBottomWidth: 4, borderColor: '#6a5a34', shadowColor: '#000', shadowOpacity: 0.55, shadowRadius: 12, elevation: 10 },
  characterPreviewKicker: { color: '#91aa9a', fontSize: 7, fontWeight: '900', letterSpacing: 1.5 },
  characterPreviewName: { color: COLORS.cream, fontSize: 20, fontWeight: '900', marginTop: 2 },
  characterPreviewMotion: { color: COLORS.gold, fontSize: 8, fontWeight: '900', letterSpacing: 1.2, marginTop: 2 },
  characterPreviewDivider: { height: 1, width: '100%', backgroundColor: 'rgba(245,185,66,0.38)', marginVertical: 6 },
  panelCard: { width: '100%', maxWidth: 370, borderRadius: 19, backgroundColor: '#10271f', borderWidth: 1.5, borderTopColor: '#69806e', borderBottomWidth: 6, borderBottomColor: '#06110d', padding: 24, paddingTop: 28, shadowColor: '#000', shadowOpacity: 0.7, shadowRadius: 22, elevation: 20, overflow: 'hidden' },
  characterPanelCard: { maxWidth: 430, paddingHorizontal: 10, paddingTop: 13, paddingBottom: 9, borderRadius: 16, backgroundColor: 'rgba(5,20,15,0.91)', borderTopColor: '#a48b4e', borderColor: '#725f35', borderBottomColor: '#09120e', shadowColor: '#000', shadowOpacity: 0.72, shadowRadius: 24, elevation: 22 },
  characterPanelHeader: { minHeight: 39, marginBottom: 8, paddingHorizontal: 3, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  characterPanelTitle: { fontSize: 17, marginTop: 0, marginBottom: 0 },
  characterSelectedAbility: { color: '#92a99a', fontSize: 7, fontWeight: '800', letterSpacing: 0.5, marginTop: 2 },
  panelKicker: { color: COLORS.gold, fontSize: 10, fontWeight: '900', letterSpacing: 2.4 },
  panelTitle: { color: COLORS.cream, fontSize: 24, fontWeight: '900', marginTop: 6, marginBottom: 22 },
  signatureMotionCard: { maxWidth: '52%', paddingHorizontal: 9, paddingVertical: 6, borderRadius: 18, borderWidth: 1, borderColor: '#80672f', backgroundColor: '#142a20', alignItems: 'flex-end' },
  signatureMotionKicker: { color: '#7f9a89', fontSize: 6.5, fontWeight: '900', letterSpacing: 1.4 },
  signatureMotionName: { color: COLORS.gold, fontSize: 9, fontWeight: '900', letterSpacing: 0.4, marginTop: 1 },
  skinGrid: { flexDirection: 'row', gap: 7 },
  skinChoice: { flex: 1, height: 67, borderRadius: 14, paddingHorizontal: 3, paddingVertical: 5, borderWidth: 1, borderColor: '#29473a', backgroundColor: '#0d291f', alignItems: 'center', justifyContent: 'center' },
  skinChoiceSelected: { borderColor: COLORS.gold, borderWidth: 2, backgroundColor: '#254331', transform: [{ translateY: -3 }] },
  skinSwatch: { width: 31, height: 31, borderRadius: 16, borderWidth: 1.5, borderColor: '#ead9a3', alignItems: 'center', justifyContent: 'center' },
  skinSwatchText: { color: '#fff5d4', fontSize: 12, fontWeight: '900' },
  skinCopy: { flex: 1 },
  skinTextBlock: { alignItems: 'center' },
  skinName: { color: COLORS.cream, fontSize: 6.7, fontWeight: '900', letterSpacing: 0.25, marginTop: 4 },
  skinAbility: { display: 'none' },
  skinAbilityMini: { color: '#8fa699', fontSize: 6.5, fontWeight: '700', marginTop: 3 },
  skinCheck: { position: 'absolute', top: 3, right: 5, color: COLORS.gold, fontSize: 11, fontWeight: '900' },
  abilityCard: { height: 42, marginTop: 8, paddingHorizontal: 10, borderRadius: 10, backgroundColor: '#0a1d17', borderLeftWidth: 3, borderLeftColor: COLORS.gold, flexDirection: 'row', alignItems: 'center', gap: 8 },
  abilityLabel: { color: '#819487', fontSize: 6, fontWeight: '900', letterSpacing: 0.8 },
  abilityName: { color: COLORS.gold, fontSize: 9, fontWeight: '900', maxWidth: 95 },
  abilityDescription: { flex: 1, color: '#bdc8bd', fontSize: 7 },
  panelClose: { height: 34, borderRadius: 17, backgroundColor: COLORS.gold, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  panelCloseText: { color: '#302317', fontSize: 12, fontWeight: '900', letterSpacing: 1.5 },
  challengeRow: { minHeight: 61, padding: 11, borderRadius: 12, marginBottom: 8, backgroundColor: '#0b1d17', borderWidth: 1, borderColor: '#304a3c', flexDirection: 'row', alignItems: 'center', gap: 11, opacity: 0.68 },
  challengeRowDone: { opacity: 1, borderColor: '#b9862d', backgroundColor: '#193326' },
  challengeIcon: { width: 24, color: COLORS.gold, fontSize: 20, fontWeight: '900', textAlign: 'center' },
  challengeCopy: { flex: 1 },
  challengeTitle: { color: COLORS.cream, fontSize: 12, fontWeight: '900' },
  challengeDescription: { color: '#8fa396', fontSize: 9, lineHeight: 13, marginTop: 3 },
  settingRow: { minHeight: 70, borderBottomWidth: 1, borderBottomColor: '#294538', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  settingName: { color: COLORS.cream, fontSize: 14, fontWeight: '800' },
  settingDescription: { color: '#82988a', fontSize: 10, marginTop: 4 },
  graphicsBlock: { paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#294538' },
  accessibilityRow: { flexDirection: 'row', gap: 6, paddingVertical: 11 },
  accessibilityChoice: { flex: 1, minHeight: 46, borderRadius: 9, borderWidth: 1, borderColor: '#3c5748', backgroundColor: '#0b1f18', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 },
  accessibilityChoiceOn: { borderColor: COLORS.gold, backgroundColor: '#243a25' },
  accessibilityChoiceTitle: { color: COLORS.cream, fontSize: 6.5, fontWeight: '900', letterSpacing: 0.5 },
  accessibilityChoiceState: { color: COLORS.gold, fontSize: 6, fontWeight: '800', marginTop: 3 },
  graphicsChoices: { flexDirection: 'row', gap: 7, marginTop: 11 },
  graphicsChoice: { flex: 1, height: 35, borderRadius: 9, borderWidth: 1, borderColor: '#3c5748', alignItems: 'center', justifyContent: 'center', backgroundColor: '#0c211a' },
  graphicsChoiceOn: { backgroundColor: '#b88129', borderColor: '#f2c45e' },
  graphicsChoiceText: { color: '#91a296', fontSize: 8, fontWeight: '900', letterSpacing: 0.8 },
  graphicsChoiceTextOn: { color: '#25190c' },
  toggle: { width: 47, height: 27, borderRadius: 14, backgroundColor: '#31443a', padding: 3 },
  toggleOn: { backgroundColor: '#c38d2e' },
  toggleKnob: { width: 21, height: 21, borderRadius: 11, backgroundColor: '#d5d8cd' },
  toggleKnobOn: { transform: [{ translateX: 20 }], backgroundColor: '#fff4cc' },
  gameOverCard: { width: '100%', maxWidth: 360, padding: 24, paddingTop: 30, borderRadius: 18, backgroundColor: '#10251d', borderWidth: 1.5, borderTopColor: '#667e6c', borderBottomWidth: 7, borderBottomColor: '#050e0a', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.75, shadowRadius: 25, elevation: 22, overflow: 'hidden' },
  pauseCard: { width: '100%', maxWidth: 350, padding: 25, paddingTop: 32, borderRadius: 18, backgroundColor: '#10251d', borderWidth: 1.5, borderTopColor: '#667e6c', borderBottomWidth: 7, borderBottomColor: '#050e0a', alignItems: 'center', gap: 22, shadowColor: '#000', shadowOpacity: 0.75, shadowRadius: 25, elevation: 22, overflow: 'hidden' },
  secondaryButton: { paddingHorizontal: 18, paddingVertical: 11 },
  secondaryButtonText: { color: '#b9c7b9', fontSize: 11, fontWeight: '900', letterSpacing: 1.4 },
  menuExitButton: { width: '100%', height: 48, borderRadius: 12, borderWidth: 1, borderColor: '#8d5148', backgroundColor: '#351d1b', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  menuExitIcon: { color: '#efb1a7', fontSize: 18, fontWeight: '900' },
  menuExitText: { color: '#f0c5bc', fontSize: 11, fontWeight: '900', letterSpacing: 1.4 },
  gameOverKicker: { color: COLORS.gold, fontSize: 11, fontWeight: '900', letterSpacing: 2.5 },
  gameOverTitle: { color: COLORS.cream, fontSize: 25, lineHeight: 32, fontWeight: '900', textAlign: 'center', marginTop: 8 },
  resultRow: { flexDirection: 'row', alignItems: 'center', marginVertical: 28, width: '100%', justifyContent: 'space-around' },
  resultItem: { alignItems: 'center', flex: 1 },
  resultLabel: { color: '#9ba995', fontSize: 9, fontWeight: '800', letterSpacing: 1.5 },
  resultValue: { color: COLORS.cream, fontSize: 24, fontWeight: '900', marginTop: 4 },
  resultDivider: { height: 36, width: 1, backgroundColor: '#365440' },
  runSummary: { width: '100%', marginTop: -15, marginBottom: 21, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  runSummaryText: { color: '#9eaf9f', fontSize: 7, fontWeight: '900', letterSpacing: 0.5 },
  resultRank: { color: COLORS.gold, fontSize: 8, fontWeight: '900', letterSpacing: 1.1, marginTop: -10, marginBottom: 16 },
  countdownOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 95, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(2,10,8,0.38)' },
  countdownFrameOuter: { position: 'absolute', width: 170, height: 170, borderRadius: 85, borderWidth: 2, borderColor: 'rgba(245,185,66,0.5)', transform: [{ rotate: '45deg' }], backgroundColor: 'rgba(4,18,13,0.34)' },
  countdownFrameInner: { position: 'absolute', width: 126, height: 126, borderRadius: 63, borderWidth: 1, borderColor: 'rgba(245,231,192,0.35)' },
  countdownKicker: { color: COLORS.gold, fontSize: 11, fontWeight: '900', letterSpacing: 3 },
  countdownValue: { color: COLORS.cream, fontSize: 86, lineHeight: 96, fontWeight: '900', textShadowColor: '#000', textShadowOffset: { width: 4, height: 5 }, textShadowRadius: 0 },
  countdownHint: { color: '#d4ddce', fontSize: 10, fontWeight: '700', letterSpacing: 0.5, marginTop: 8 },
  tutorialOverlay: { ...StyleSheet.absoluteFillObject, zIndex: 110, alignItems: 'center', justifyContent: 'flex-start', paddingTop: 92 },
  tutorialCard: { minWidth: 250, paddingHorizontal: 24, paddingVertical: 17, borderRadius: 14, backgroundColor: 'rgba(5,24,18,0.96)', borderWidth: 1.5, borderTopColor: '#ffe199', borderBottomWidth: 5, borderColor: COLORS.gold, alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.65, shadowRadius: 18, elevation: 14 },
  tutorialStep: { color: '#91a99a', fontSize: 7, fontWeight: '900', letterSpacing: 1.8 },
  tutorialGesture: { color: COLORS.gold, fontSize: 35, lineHeight: 42, fontWeight: '900', marginTop: 4 },
  tutorialTitle: { color: COLORS.cream, fontSize: 13, fontWeight: '900', letterSpacing: 1.1 },
  tutorialDescription: { color: '#aebeb2', fontSize: 8.5, marginTop: 5 },
  speedBar: { position: 'absolute', zIndex: 60, bottom: 12, left: '25%', right: '25%', height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden' },
  speedFill: { height: '100%', backgroundColor: COLORS.gold },
  loadingScreen: { ...StyleSheet.absoluteFillObject, zIndex: 500, backgroundColor: '#07130f', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  loadingMistTop: { position: 'absolute', top: -110, left: -80, right: -80, height: 280, borderRadius: 150, backgroundColor: '#17392e', opacity: 0.62 },
  loadingHorizon: { position: 'absolute', left: -40, right: -40, bottom: -55, height: '46%', borderTopLeftRadius: 180, borderTopRightRadius: 180, backgroundColor: '#0c241d', borderTopWidth: 2, borderTopColor: '#274c3e' },
  loadingTempleSilhouette: { position: 'absolute', bottom: '17%', width: 190, height: 120, opacity: 0.3, alignItems: 'center', justifyContent: 'flex-end' },
  loadingTempleRoof: { width: 180, height: 28, backgroundColor: '#020806', transform: [{ perspective: 160 }, { rotateX: '42deg' }], borderTopWidth: 2, borderTopColor: '#936d2e' },
  loadingTempleBody: { width: 132, height: 78, backgroundColor: '#030b08', borderLeftWidth: 9, borderRightWidth: 9, borderColor: '#17261f' },
  loadingTempleDoor: { position: 'absolute', bottom: 0, width: 34, height: 51, borderTopLeftRadius: 17, borderTopRightRadius: 17, backgroundColor: '#0f3429', borderWidth: 2, borderColor: '#9f772f' },
  loadingChapter: { color: '#c99738', fontSize: 9, fontWeight: '900', letterSpacing: 2.4, marginBottom: 24 },
  loadingEmblem: { width: 72, height: 72, borderWidth: 5, borderColor: '#dba83b', alignItems: 'center', justifyContent: 'center', marginBottom: 36, shadowColor: '#f5b942', shadowOpacity: 0.62, shadowRadius: 20 },
  loadingEmblemInner: { width: 27, height: 27, backgroundColor: '#dba83b', borderWidth: 5, borderColor: '#07130f' },
  loadingTitle: { color: COLORS.cream, fontSize: 30, fontWeight: '900', letterSpacing: 2.2, textShadowColor: '#000', textShadowOffset: { width: 2, height: 3 }, textShadowRadius: 0 },
  loadingSubtitle: { color: '#94a995', fontSize: 12, fontWeight: '700', letterSpacing: 1.1, marginTop: 10 },
  loadingTrack: { width: 190, height: 4, borderRadius: 2, backgroundColor: '#263b31', marginTop: 34, overflow: 'hidden' },
  loadingWorldRow: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 15 },
  loadingWorldOn: { color: '#f4c45d', fontSize: 8, fontWeight: '900', letterSpacing: 1.4 },
  loadingWorldText: { color: '#71877a', fontSize: 8, fontWeight: '900', letterSpacing: 1.4 },
  loadingWorldDot: { color: '#385548', fontSize: 6 },
  loadingFill: { width: '100%', height: '100%', backgroundColor: COLORS.gold, transformOrigin: 'left center' },
  loadingHint: { position: 'absolute', bottom: 46, color: '#657a6a', fontSize: 10, fontWeight: '700', letterSpacing: 1.2 },
});
