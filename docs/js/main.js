/**
 * main.js - エントリーポイント
 * アプリケーションの初期化と各モジュールの統合
 */

import { getAppState } from './state.js';
import { Relative, RelativeNames, Note, formatRelativeName } from './constants.js';
import { getAudio, centToFrequency, getTimbrePresets, setTimbre, getCurrentTimbre } from './audio.js';
import { NotesContainer } from './note.js';
import {
  DAILY_ROUNDS, DAILY_GOAL, SITE_URL,
  localDateKey, dailyNumber, seededRandom, roundHeadline, gradeCents, rankForAverage, average,
  buildShareText, recordAnswer, currentStreak, todayCount, loadProgress, saveProgress
} from './progress.js';
import { shareText, copyText, drawResultImage, shareImage, burstConfetti } from './share.js';

// グローバルな状態インスタンス
const appState = getAppState();

// グローバルな Audio インスタンス
const audio = getAudio();

// 音符コンテナ
let notesContainer = null;

// スタート済みかどうか
let hasStarted = false;

// 'daily' | 'practice'
let mode = 'daily';
// 練習モードの連続正解数
let combo = 0;
// 進捗（localStorage）
let progress = loadProgress();
// 今日の日付と Daily Challenge
const todayKey = localDateKey();
const daily = { dateKey: todayKey, number: dailyNumber(todayKey), rounds: [] };

/**
 * DOM が読み込まれたら初期化
 */
document.addEventListener('DOMContentLoaded', () => {
  console.log('Relative Pitch Adjuster - Web Version');
  console.log('Phase 1: 基盤構築完了');
  console.log('Phase 2: 音声機能実装完了');
  console.log('Phase 3: UIコンポーネント実装完了');
  
  initializeApp();
});

/**
 * アプリケーションの初期化
 */
async function initializeApp() {
  // 音符コンテナの初期化
  const notesEl = document.getElementById('notes-container');
  if (notesEl) {
    notesContainer = new NotesContainer(notesEl);
  }

  // Daily Challenge / 進捗の初期化
  setupDailyAndProgress();

  // UI イベントの設定
  setupEventListeners();
  
  // 状態変更の購読
  appState.subscribe(handleStateChange);
  
  // 初期表示の更新
  updateUI();

  // How to Play の多言語対応
  setupHowToPlay();

  setupTimbreSelector();

  // Audio インジケーター更新ループ
  startAudioIndicatorLoop();
  
  // デバッグ情報の出力
  logDebugInfo();

  // 画面表示時に Audio 初期化を試行（失敗しても Start で再試行）
  audio.initialize().catch((err) => {
    console.error('Failed to initialize audio on load:', err);
  });

  console.log('Audio initialization requested on load');
}

/**
 * 最初の問題を開始
 */
async function startFirstQuestion() {
  // Audio が初期化されていなければ初期化を試みる（Start での再試行が優先）
  if (!audio.isInitialized) {
    audio.initialize().catch((err) => {
      console.error('Failed to initialize audio:', err);
    });
  }

  await goToNextQuestion({ forceNew: true });
}

/**
 * 次の問題へ。Daily ではラウンドごとに日付で固定した乱数を使う
 * @param {{forceNew?: boolean}} options
 */
async function goToNextQuestion({ forceNew = false } = {}) {
  hideResultBanner();
  if (mode === 'daily') {
    appState.setRandom(seededRandom(`${daily.dateKey}#${daily.rounds.length}`));
    forceNew = true;
  } else {
    appState.setRandom(null);
  }

  // 次の問題へ（animateCallback付き）
  await appState.goToNext(async (targetIndices) => {
    if (notesContainer) {
      await notesContainer.animateWheels(targetIndices);
    }
  }, { forceNew });

  // 問題の更新
  if (notesContainer) {
    notesContainer.updateQuestion();
  }
  updateRoundDots();
}

/**
 * イベントリスナーの設定
 */
function setupEventListeners() {
  // Start ボタン
  const btnStart = document.getElementById('btn-start');
  if (btnStart) {
    addFastTap(btnStart, handleStartClick);
  }

  // Hide Cent ボタン
  const btnHideCent = document.getElementById('btn-hide-cent');
  if (btnHideCent) {
    addFastTap(btnHideCent, () => {
      if (!hasStarted || !appState.didAnswer) return;
      appState.toggleShowCentsInAnswer();
    });
  }
  
  // OK/Next ボタン
  const btnOkNext = document.getElementById('btn-ok-next');
  if (btnOkNext) {
    addFastTap(btnOkNext, handleOkNextClick);
  }
  
  // 難易度セレクタ
  const difficultySelect = document.getElementById('difficulty-select');
  if (difficultySelect) {
    difficultySelect.addEventListener('change', (e) => {
      appState.setDifficulty(parseInt(e.target.value, 10));
    });
  }

  // 最初のタップ/クリックで Audio を初期化（Start とは独立）
  document.body.addEventListener('touchstart', initAudioOnFirstInteraction, { once: true, passive: true });
  document.body.addEventListener('click', initAudioOnFirstInteraction, { once: true });
}

/**
 * モバイルのクリック遅延を回避して即時反応させる
 * @param {HTMLElement} el
 * @param {(event: Event) => void} handler
 */
function addFastTap(el, handler) {
  let skipClick = false;

  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    e.preventDefault();
    skipClick = true;
    handler(e);
    setTimeout(() => {
      skipClick = false;
    }, 400);
  }, { passive: false });

  el.addEventListener('click', (e) => {
    if (skipClick) {
      e.preventDefault();
      return;
    }
    handler(e);
  });
}

/**
 * 最初のユーザーインタラクションで Audio を初期化
 */
async function initAudioOnFirstInteraction() {
  if (!audio.isInitialized) {
    try {
      await audio.initialize();
    } catch (err) {
      console.error('Failed to initialize audio on first interaction:', err);
    }
  }
}

async function handleStartClick() {
  if (hasStarted) return;

  const btnStart = document.getElementById('btn-start');
  if (btnStart) {
    btnStart.disabled = true;
  }

  hasStarted = true;

  const overlay = document.getElementById('start-overlay');
  if (overlay) {
    overlay.classList.add('hidden');
    overlay.setAttribute('aria-hidden', 'true');
  }

  updateUI();

  audio.initialize().catch((err) => {
    console.error('Failed to initialize audio:', err);
  });

  startFirstQuestion().catch((err) => {
    console.error('Failed to start first question:', err);
  });
}

/**
 * OK/Next ボタンのクリックハンドラ
 */
async function handleOkNextClick() {
  if (!hasStarted) return;

  // Audio が初期化されていなければ初期化
  if (!audio.isInitialized) {
    await audio.initialize();
  }

  if (appState.didAnswer) {
    if (mode === 'daily' && daily.rounds.length >= DAILY_ROUNDS) {
      openResultDialog();
      return;
    }
    await goToNextQuestion();
  } else {
    // 回答を確定
    const wasFirstTry = appState.isFirstTry;
    appState.answer();
    handleAnswered(wasFirstTry);
  }
}

/**
 * 回答確定後の演出・記録
 * @param {boolean} wasFirstTry
 */
function handleAnswered(wasFirstTry) {
  const errors = [0, 1, 2].map((i) => appState.oneDifference(i));
  const headline = roundHeadline(errors);

  progress = recordAnswer(progress, todayKey, headline.avg);
  saveProgress(progress);

  if (mode === 'daily') {
    daily.rounds.push(errors);
    progress.daily = { ...progress.daily, [daily.dateKey]: { number: daily.number, rounds: daily.rounds } };
    saveProgress(progress);
    showResultBanner(headline.grade.key !== 'off', `${headline.text} · avg ${Math.round(headline.avg)}¢`, headline.grade.key === 'perfect');
    if (headline.grade.key === 'perfect') burstConfetti(0.7);
    if (daily.rounds.length >= DAILY_ROUNDS) {
      burstConfetti(1.3);
      setTimeout(openResultDialog, 900);
    }
  } else {
    const cleared = appState.isCleared;
    if (cleared && wasFirstTry) combo += 1;
    else if (!cleared) combo = 0;
    const text = cleared
      ? `${headline.text} · avg ${Math.round(headline.avg)}¢`
      : `Not yet · worst note ${Math.round(Math.max(...errors.map(Math.abs)))}¢ off`;
    showResultBanner(cleared, text, cleared && headline.grade.key === 'perfect');
    if (cleared && (headline.grade.key === 'perfect' || combo % 5 === 0)) burstConfetti(0.8);
  }

  const goalJustMet = todayCount(progress, todayKey) === DAILY_GOAL;
  if (goalJustMet) burstConfetti(1.2);
  updateProgressUI(true);
  updateRoundDots();
  updateCombo();
}

/**
 * 音声テストボタンのクリックハンドラ
 */
/**
 * 指定したセント値の音を再生
 * @param {number} cent - セント値
 */
export function playNoteByCent(cent) {
  if (!audio.isInitialized) return;
  
  const frequency = centToFrequency(cent, appState.do4Frequency);
  audio.playLong(frequency);
}

/**
 * 音を停止
 */
export function stopNote() {
  audio.stop();
}

/**
 * 状態変更時のハンドラ
 * @param {AppState} state
 */
function handleStateChange(state) {
  updateUI();
  
  // 音符コンテナも更新
  if (notesContainer) {
    notesContainer.update();
  }
}

/**
 * UI を現在の状態に合わせて更新
 */
function updateUI() {
  updateOkNextButton();
  updateHideCentButton();
  updateLastDifferences();
  updateAudioIndicator();
}

/**
 * How to Play の多言語表示を初期化
 */
function setupHowToPlay() {
  const select = document.getElementById('howto-lang');
  if (!select) return;

  const defaultLang = resolvePreferredHowToLanguage();
  select.value = defaultLang;
  renderHowToPlay(defaultLang);

  select.addEventListener('change', (e) => {
    const lang = e.target.value;
    renderHowToPlay(lang);
  });
}

/**
 * ブラウザの言語設定から表示言語を決定
 * 非対応なら英語にフォールバック
 * @returns {string}
 */
function resolvePreferredHowToLanguage() {
  const candidates = (navigator.languages && navigator.languages.length > 0)
    ? navigator.languages
    : [navigator.language || 'en'];

  for (const locale of candidates) {
    const normalized = String(locale).toLowerCase();

    if (normalized.startsWith('ja')) return 'ja';
    if (normalized.startsWith('ko')) return 'ko';
    if (normalized.startsWith('es')) return 'es';
    if (normalized.startsWith('fr')) return 'fr';
    if (normalized.startsWith('de')) return 'de';
    if (normalized.startsWith('ru')) return 'ru';

    if (normalized.startsWith('pt')) {
      if (normalized.includes('-br')) return 'pt-BR';
      continue;
    }

    if (normalized.startsWith('zh')) {
      if (normalized.includes('hant') || normalized.includes('-tw') || normalized.includes('-hk') || normalized.includes('-mo')) {
        return 'zh-Hant';
      }
      if (normalized.includes('hans') || normalized.includes('-cn') || normalized.includes('-sg')) {
        return 'zh-Hans';
      }
      return 'zh-Hans';
    }

    if (normalized.startsWith('en')) return 'en';
  }

  return 'en';
}

/**
 * How to Play を描画
 * @param {string} lang
 */
function renderHowToPlay(lang) {
  const content = document.getElementById('howto-content');
  const titleEl = document.getElementById('howto-title');
  const labelEl = document.getElementById('howto-lang-label');
  if (!content || !titleEl || !labelEl) return;

  const copy = howToPlayCopy[lang] || howToPlayCopy.en;

  titleEl.textContent = copy.title;
  labelEl.textContent = copy.langLabel;

  const listItems = copy.items.map((step) => `<li>${step}</li>`).join('');
  const movableDoParagraphs = (copy.movableDo || [])
    .map((line) => `<p>${line}</p>`)
    .join('');
  content.innerHTML = `
    <ul>${listItems}</ul>
    <div class="mt-3 space-y-2">${movableDoParagraphs}</div>
  `;
}

const howToPlayCopy = {
  en: {
    title: 'How to Play',
    langLabel: 'Language',
    items: [
      'Purpose: train your relative pitch.',
      'The reference Do is set independently of concert C and is re-chosen each question.',
      'Of the two rows of note buttons, the top row is the correct answer and the bottom row is your answer.',
      'Using the Do at the far right as the reference, match the pitch of the other three notes.'
    ],
    movableDo: [
      'This app uses movable Do.',
      'Movable Do treats Do-Re-Mi as scale degrees (roles within a key) rather than fixed pitch names.',
      'In major keys, the tonic is Do, and when the key changes, the pitch of Do shifts as well (e.g., in G major, G is Do).'
    ]
  },
  ja: {
    title: '遊び方',
    langLabel: '言語',
    items: [
      '目的：相対音感を鍛える',
      '基準のDoは、いわゆるCの音とは関係なく決まり、問題ごとに設定されます。',
      '2段ある音ボタンのうち、上の段は正解、下の段はあなたの解答です。',
      '右端のDoを基準として、他の3つの音の高さを合わせてください。'
    ],
    movableDo: [
      'このアプリでは「移動ド」を採用しています。',
      '移動ド（Movable do）は、ドレミを固定の音名ではなく“調の中での役割（階名）”として使う読み方・歌い方です。',
      '長調では主音が「ド」になり、曲の調が変われば「ド」の高さも移動します（例：ト長調ならGがド）。'
    ]
  },
  'zh-Hans': {
    title: '玩法说明',
    langLabel: '语言',
    items: [
      '目的：训练相对音感。',
      '基准 Do 的设定与固定的 C 无关，每一题都会重新设置。',
      '两排音符按钮中，上排是正确答案，下排是你的答案。',
      '以最右侧的 Do 为基准，调整其他三个音的高度。'
    ],
    movableDo: [
      '本应用采用“移动 Do”。',
      '移动 Do（Movable do）把 Do-Re-Mi 当作调内的功能（音级），而不是固定的音名。',
      '在大调中，主音是 Do；当调性变化时，Do 的实际音高也会随之移动（例如 G 大调中，G 就是 Do）。'
    ]
  },
  'zh-Hant': {
    title: '玩法說明',
    langLabel: '語言',
    items: [
      '目的：訓練相對音感。',
      '基準 Do 的設定與固定的 C 無關，每一題都會重新設定。',
      '兩排音符按鈕中，上排是正確答案，下排是你的答案。',
      '以最右側的 Do 為基準，調整其他三個音的高度。'
    ],
    movableDo: [
      '本應用採用「移動 Do」。',
      '移動 Do（Movable do）把 Do-Re-Mi 視為調內的功能（音級），而不是固定的音名。',
      '在大調中，主音是 Do；當調性改變時，Do 的實際音高也會跟著移動（例如 G 大調中，G 就是 Do）。'
    ]
  },
  ko: {
    title: '플레이 방법',
    langLabel: '언어',
    items: [
      '목적: 상대 음감을 훈련합니다.',
      '기준 Do는 고정된 C와 무관하게 정해지며, 문제마다 새로 설정됩니다.',
      '두 줄의 음표 버튼 중 위쪽은 정답, 아래쪽은 당신의 답입니다.',
      '맨 오른쪽의 Do를 기준으로 다른 세 음의 높이를 맞춰 주세요.'
    ],
    movableDo: [
      '이 앱은 “이동 도”를 사용합니다.',
      '이동 도(Movable do)는 도레미를 고정된 음이름이 아니라 조 안에서의 역할(계이름)로 읽고 부르는 방식입니다.',
      '장조에서는 주음이 도가 되며, 조가 바뀌면 도의 높이도 함께 이동합니다(예: G장조에서는 G가 도).'
    ]
  },
  es: {
    title: 'Cómo jugar',
    langLabel: 'Idioma',
    items: [
      'Objetivo: entrenar el oído relativo.',
      'El Do de referencia se define de forma independiente del C de concierto y se vuelve a elegir en cada pregunta.',
      'De las dos filas de botones de nota, la fila superior es la respuesta correcta y la inferior es tu respuesta.',
      'Usando el Do del extremo derecho como referencia, ajusta la altura de las otras tres notas.'
    ],
    movableDo: [
      'Esta app utiliza el “Do móvil”.',
      'El Do móvil (Movable do) trata Do-Re-Mi como grados (roles dentro de una tonalidad), no como nombres de notas fijos.',
      'En tonalidades mayores, la tónica es Do, y cuando cambia la tonalidad, la altura de Do también se mueve (p. ej., en Sol mayor, Sol es Do).'
    ]
  },
  'pt-BR': {
    title: 'Como jogar',
    langLabel: 'Idioma',
    items: [
      'Objetivo: treinar o ouvido relativo.',
      'O Do de referência é definido de forma independente do C de concerto e é escolhido novamente a cada questão.',
      'Das duas linhas de botões de nota, a linha de cima é a resposta correta e a de baixo é a sua resposta.',
      'Usando o Do da extrema direita como referência, ajuste a altura das outras três notas.'
    ],
    movableDo: [
      'Este app usa “Do móvel”.',
      'O Do móvel (Movable do) trata Do-Ré-Mi como graus (funções dentro de uma tonalidade), e não como nomes fixos de notas.',
      'Em tonalidades maiores, a tônica é Do; quando a tonalidade muda, a altura do Do também se move (ex.: em Sol maior, Sol é Do).'
    ]
  },
  fr: {
    title: 'Comment jouer',
    langLabel: 'Langue',
    items: [
      'Objectif : entraîner l’oreille relative.',
      'Le Do de référence est défini indépendamment du C de concert et est réattribué à chaque question.',
      'Parmi les deux rangées de boutons de notes, la rangée du haut est la bonne réponse et celle du bas est votre réponse.',
      'En prenant le Do tout à droite comme référence, ajustez la hauteur des trois autres notes.'
    ],
    movableDo: [
      'Cette appli utilise le « do mobile ».',
      'Le do mobile (Movable do) traite Do-Ré-Mi comme des degrés (rôles dans une tonalité) plutôt que comme des noms de notes fixes.',
      'En tonalité majeure, la tonique est Do, et quand la tonalité change, la hauteur de Do se déplace aussi (ex. : en Sol majeur, Sol est Do).'
    ]
  },
  de: {
    title: 'Spielanleitung',
    langLabel: 'Sprache',
    items: [
      'Ziel: relatives Gehör trainieren.',
      'Das Referenz-Do wird unabhängig vom Konzert-C festgelegt und pro Aufgabe neu gewählt.',
      'Von den zwei Reihen der Notenbuttons ist die obere Reihe die richtige Antwort und die untere deine Antwort.',
      'Nutze das Do ganz rechts als Referenz und gleiche die Höhe der anderen drei Töne an.'
    ],
    movableDo: [
      'Diese App verwendet das „bewegliche Do“.',
      'Das bewegliche Do (Movable do) behandelt Do-Re-Mi als Stufen (Funktionen innerhalb einer Tonart) statt als feste Tonhöhen.',
      'In Durtonarten ist der Grundton Do; wechselt die Tonart, verschiebt sich auch die Höhe von Do (z. B. in G-Dur ist G = Do).'
    ]
  },
  ru: {
    title: 'Как играть',
    langLabel: 'Язык',
    items: [
      'Цель: тренировать относительный слух.',
      'Опорная Do выбирается независимо от концертного C и заново задаётся для каждого задания.',
      'Из двух рядов кнопок нот верхний ряд — правильный ответ, нижний — ваш ответ.',
      'Используя Do справа как опору, выровняйте высоту остальных трёх нот.'
    ],
    movableDo: [
      'В этом приложении используется «подвижное до».',
      'Подвижное до (Movable do) рассматривает Do-Re-Mi как ступени (роли внутри тональности), а не как фиксированные названия нот.',
      'В мажоре тоника — Do, и при смене тональности высота Do тоже смещается (например, в соль мажоре Do — это G).'
    ]
  }
};

/**
 * 結果バナーを表示
 * @param {boolean} isCleared
 */
function showResultBanner(isCleared, text, isPerfect = false) {
  const banner = document.getElementById('result-banner');
  if (!banner) return;

  banner.textContent = text || (isCleared ? 'Correct!' : 'Incorrect');
  banner.classList.remove('hidden');
  // restart the pop animation
  void banner.offsetWidth;
  banner.classList.toggle('result-banner--perfect', isPerfect);
  banner.classList.toggle('result-banner--success', isCleared && !isPerfect);
  banner.classList.toggle('result-banner--failure', !isCleared);
}

/**
 * 結果バナーを非表示
 */
function hideResultBanner() {
  const banner = document.getElementById('result-banner');
  if (!banner) return;

  banner.textContent = '';
  banner.classList.add('hidden');
  banner.classList.remove('result-banner--success', 'result-banner--failure', 'result-banner--perfect');
}

/**
 * OK/Next ボタンの表示を更新
 */
function updateOkNextButton() {
  const btn = document.getElementById('btn-ok-next');
  if (!btn) return;
  
  btn.className = 'btn btn--primary';
  if (appState.didAnswer) {
    if (mode === 'daily') {
      btn.textContent = daily.rounds.length >= DAILY_ROUNDS ? 'See result 🏁' : 'Next →';
    } else if (appState.isCleared) {
      btn.textContent = 'Next →';
    } else {
      btn.textContent = 'Retry';
      btn.classList.add('btn--retry');
    }
  } else {
    btn.textContent = 'Check ✓';
  }

  btn.disabled = !hasStarted;
}

/**
 * Hide Cent ボタンの表示を更新
 */
function updateHideCentButton() {
  const btn = document.getElementById('btn-hide-cent');
  if (!btn) return;
  
  btn.textContent = appState.doShowCentInAnswer ? 'Hide Cent' : 'Show Cent';

  const shouldEnable = hasStarted && appState.didAnswer;
  btn.disabled = !shouldEnable;
  btn.className = 'btn btn--ghost';
}

/**
 * Last Differences の表示を更新
 */
function updateLastDifferences() {
  const container = document.getElementById('differences-list');
  if (!container) return;
  
  const differences = appState.lastDifferences;
  const hasData = Object.keys(differences).length > 0;
  
  if (!hasData) {
    container.innerHTML = '<p class="text-gray-500 italic">No history yet</p>';
    return;
  }
  
  // グリッド形式で表示
  let html = '<div class="differences-grid">';
  
  for (const name of RelativeNames) {
    const value = differences[name];
    if (value === undefined) continue;
    
    // 値に応じた色クラスを決定
    const numValue = parseInt(value, 10);
    let colorClass = 'text-gray-400';
    if (numValue > 0) colorClass = 'text-red-400';
    else if (numValue < 0) colorClass = 'text-blue-400';
    else colorClass = 'text-green-400';
    
    // 音符の色を取得
    const relativeIndex = RelativeNames.indexOf(name);
    const note = Note.fromRelative(relativeIndex);
    const noteColor = note.solfege.color;
    const displayName = formatRelativeName(relativeIndex);
    
    html += `
      <div class="difference-item" style="background-color: ${noteColor}22;">
        <span class="difference-item__name" style="color: ${noteColor};">${displayName}</span>
        <span class="difference-item__value ${colorClass}">${value}</span>
      </div>
    `;
  }
  
  html += '</div>';
  container.innerHTML = html;
}

/**
 * Audio インジケーター更新
 */
function updateAudioIndicator() {
  const indicator = document.getElementById('audio-indicator');
  if (!indicator) return;

  indicator.classList.remove('audio-indicator--playing');

  if (audio.isPlaying) {
    indicator.classList.add('audio-indicator--playing');
    indicator.title = 'Audio playing';
  } else {
    indicator.title = 'Audio idle';
  }
}

/**
 * Audio インジケーターの定期更新
 */
function startAudioIndicatorLoop() {
  setInterval(() => {
    updateAudioIndicator();
  }, 120);
}

/** 音色セレクターの初期化 */
function setupTimbreSelector() {
  const select = document.getElementById('timbre-select');
  const testBtn = document.getElementById('btn-test-timbre');
  
  if (!select || !testBtn) {
    console.log('Timbre selector elements not found');
    return;
  }
  
  // プリセット一覧を取得してセレクトボックスに追加
  const presets = getTimbrePresets();
  const currentKey = getCurrentTimbre();
  
  for (const [key, preset] of Object.entries(presets)) {
    const option = document.createElement('option');
    option.value = key;
    option.textContent = preset.name;
    if (key === currentKey) {
      option.selected = true;
    }
    select.appendChild(option);
  }
  
  // 音色変更イベント
  select.addEventListener('change', async (e) => {
    const key = e.target.value;
    
    // Audio が初期化されていなければ初期化
    if (!audio.isInitialized) {
      await audio.initialize();
    }
    
    // 音色を変更
    setTimbre(key, audio);
  });
  
  // テスト再生ボタン
  testBtn.addEventListener('click', async () => {
    // Audio が初期化されていなければ初期化
    if (!audio.isInitialized) {
      await audio.initialize();
    }
    
    // 現在の Do4 周波数で1.5秒間テスト再生
    const testFrequency = appState.do4Frequency; // 通常 480Hz
    audio.play(testFrequency);
    
    // 1.5秒後に停止
    setTimeout(() => {
      audio.stop();
    }, 1500);
    
    console.log(`Test sound: ${testFrequency}Hz for 1.5 seconds`);
  });
  
  console.log('Timbre selector initialized');
}

/**
 * デバッグ情報をコンソールに出力
 */
function logDebugInfo() {
  console.log('=== Debug Info ===');
  console.log('AppState initialized:', appState);
  console.log('Do4 Frequency:', appState.do4Frequency);
  console.log('Threshold:', appState.threshold);
  console.log('Difficulty:', appState.difficulty.name);
  console.log('');
  console.log('定数テスト:');
  console.log('- Relative.Do4:', Relative.Do4);
  console.log('- Note.fromRelative(Do4):', Note.fromRelative(Relative.Do4));
  console.log('- Do4 at 440Hz frequency:', Note.fromRelative(Relative.Do4).frequency(440));
  console.log('');
  console.log('Audio モジュール:');
  console.log('- Audio instance:', audio);
  console.log('- Is initialized:', audio.isInitialized);
  console.log('==================');
}

// グローバルにエクスポート（デバッグ用）
window.appState = appState;
window.audio = audio;
window.playNoteByCent = playNoteByCent;
window.stopNote = stopNote;

// ===== Daily Challenge, progress and sharing =====

function setupDailyAndProgress() {
  const saved = progress.daily?.[daily.dateKey];
  if (saved && Array.isArray(saved.rounds)) {
    daily.rounds = saved.rounds.slice(0, DAILY_ROUNDS);
  }

  const params = new URLSearchParams(location.search);
  const wantsDaily = params.has('daily');
  const dailyDone = daily.rounds.length >= DAILY_ROUNDS;
  mode = dailyDone && !wantsDaily ? 'practice' : 'daily';

  if (progress.totalCount > 0) document.body.classList.add('is-returning');

  const label = document.getElementById('daily-label');
  if (label) label.textContent = `#${daily.number}${dailyDone ? ' ✓' : ''}`;

  for (const btn of document.querySelectorAll('.segmented__btn')) {
    btn.addEventListener('click', () => switchMode(btn.dataset.mode));
  }

  bindClick('btn-share', async () => {
    const result = await shareText(buildShareText(currentResult()));
    toast(result === 'copied' ? 'Copied! Paste it in your group chat 🎶' : result === 'shared' ? 'Thanks for sharing!' : '');
  });
  bindClick('btn-copy', async () => {
    toast((await copyText(buildShareText(currentResult()))) ? 'Copied to clipboard' : 'Could not copy');
  });
  bindClick('btn-image', async () => {
    const result = currentResult();
    const outcome = await shareImage(drawResultImage(result), `relative-pitch-daily-${result.number}.png`, buildShareText(result));
    toast(outcome === 'downloaded' ? 'Image saved' : '');
  });
  bindClick('btn-practice-more', () => {
    closeResultDialog();
    switchMode('practice');
  });
  bindClick('btn-share-site', async () => {
    const text = 'Free intonation trainer for string players and singers: hear Do, tune three notes by ear, get scored in cents.';
    if (navigator.share) {
      try { await navigator.share({ title: 'Relative Pitch Adjuster', text, url: SITE_URL }); return; } catch { /* fall through */ }
    }
    if (await copyText(`${text} ${SITE_URL}`)) {
      const btn = document.getElementById('btn-share-site');
      if (btn) btn.textContent = 'Link copied ✓';
    }
  });

  const dialog = document.getElementById('result-dialog');
  if (dialog) {
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) closeResultDialog();
    });
  }

  applyModeUI();
  updateProgressUI(false);
  updateRoundDots();
  setInterval(updateCountdown, 1000);
}

function bindClick(id, handler) {
  const el = document.getElementById(id);
  if (el) el.addEventListener('click', handler);
}

async function switchMode(next) {
  if (next === mode) {
    if (mode === 'daily' && daily.rounds.length >= DAILY_ROUNDS) openResultDialog();
    return;
  }
  mode = next;
  combo = 0;
  updateCombo();
  applyModeUI();

  if (mode === 'daily' && daily.rounds.length >= DAILY_ROUNDS) {
    openResultDialog();
    return;
  }
  if (hasStarted) {
    await goToNextQuestion({ forceNew: true });
  }
  updateUI();
}

function applyModeUI() {
  for (const btn of document.querySelectorAll('.segmented__btn')) {
    const active = btn.dataset.mode === mode;
    btn.classList.toggle('is-active', active);
    btn.setAttribute('aria-selected', String(active));
  }
  const dots = document.getElementById('round-dots');
  if (dots) dots.classList.toggle('hidden', mode !== 'daily');
  const label = document.getElementById('btn-start-label');
  const sub = document.getElementById('start-sub');
  if (label && sub) {
    if (mode === 'daily') {
      label.textContent = daily.rounds.length > 0 ? `Continue Daily #${daily.number}` : `Play Daily #${daily.number}`;
      sub.textContent = `${DAILY_ROUNDS} rounds · same notes for everyone today · sound on 🔊`;
    } else {
      label.textContent = 'Start practice';
      sub.textContent = 'Endless questions at your difficulty · sound on 🔊';
    }
  }
  const diff = document.getElementById('difficulty-select');
  if (diff) diff.disabled = mode === 'daily';
  updateOkNextButton();
}

function updateRoundDots() {
  const el = document.getElementById('round-dots');
  if (!el) return;
  const dots = [];
  for (let i = 0; i < DAILY_ROUNDS; i++) {
    const round = daily.rounds[i];
    let cls = 'round-dot';
    if (round) cls += ` round-dot--${gradeCents(Math.max(...round.map(Math.abs))).key}`;
    else if (i === daily.rounds.length && hasStarted && mode === 'daily') cls += ' is-current';
    dots.push(`<span class="${cls}"></span>`);
  }
  el.innerHTML = dots.join('');
  el.setAttribute('aria-label', `Daily progress: ${daily.rounds.length} of ${DAILY_ROUNDS}`);
}

function updateCombo() {
  const el = document.getElementById('combo');
  if (!el) return;
  const show = mode === 'practice' && combo >= 2;
  el.classList.toggle('hidden', !show);
  if (show) {
    el.textContent = `🔥 ${combo} in a row`;
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
  }
}

function updateProgressUI(animate) {
  const streak = currentStreak(progress, todayKey);
  const today = todayCount(progress, todayKey);
  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };

  setText('streak-count', streak);
  setText('goal-count', Math.min(today, 99));
  setText('stat-streak', streak);
  setText('stat-total', progress.totalCount * 3);
  setText('stat-best', progress.bestAvg === null ? '–' : Math.round(progress.bestAvg));

  const pct = Math.min(100, Math.round((today / DAILY_GOAL) * 100));
  const ring = document.getElementById('goal-ring');
  if (ring) ring.setAttribute('stroke-dasharray', `${pct} 100`);
  const bar = document.getElementById('goal-bar');
  if (bar) bar.style.width = `${pct}%`;
  setText('goal-text', today >= DAILY_GOAL
    ? `Daily goal done: ${today} questions today 🎉`
    : `Daily goal: ${today} / ${DAILY_GOAL} questions today.`);

  const chip = document.getElementById('chip-streak');
  if (chip) {
    chip.classList.toggle('is-hot', streak >= 3);
    if (animate) {
      chip.classList.remove('bump');
      void chip.offsetWidth;
      chip.classList.add('bump');
    }
  }
}

function currentResult() {
  return { number: daily.number, rounds: daily.rounds, streak: currentStreak(progress, todayKey) };
}

function openResultDialog() {
  const dialog = document.getElementById('result-dialog');
  if (!dialog || daily.rounds.length === 0) return;
  const result = currentResult();
  const avg = Math.round(average(result.rounds.flat().map(Math.abs)));
  const rank = rankForAverage(avg);
  const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
  setText('result-eyebrow', `Daily #${result.number}${result.streak > 1 ? ` · 🔥 ${result.streak}-day streak` : ''}`);
  setText('result-emoji', rank.emoji);
  setText('result-title', rank.title);
  setText('result-avg', avg);
  const grid = document.getElementById('result-grid');
  if (grid) {
    grid.innerHTML = result.rounds
      .map((r) => `<div>${r.map((e) => gradeCents(e).emoji).join('')}</div>`)
      .join('');
  }
  const label = document.getElementById('daily-label');
  if (label) label.textContent = `#${daily.number} ✓`;
  toast('');
  updateCountdown();
  if (typeof dialog.showModal === 'function') {
    if (!dialog.open) dialog.showModal();
  } else {
    dialog.setAttribute('open', '');
  }
}

function closeResultDialog() {
  const dialog = document.getElementById('result-dialog');
  if (!dialog) return;
  if (typeof dialog.close === 'function') dialog.close();
  else dialog.removeAttribute('open');
}

function toast(text) {
  const el = document.getElementById('share-toast');
  if (el) el.textContent = text;
}

function updateCountdown() {
  const el = document.getElementById('next-countdown');
  if (!el) return;
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const secs = Math.max(0, Math.floor((midnight - now) / 1000));
  const hh = String(Math.floor(secs / 3600)).padStart(2, '0');
  const mm = String(Math.floor((secs % 3600) / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  el.textContent = `${hh}:${mm}:${ss}`;
}
