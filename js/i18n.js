// 画面の言葉（日本語・英語・韓国語）。最初は端末の言語に合わせ、ヘルプの一番下で選ぶとそれを覚える
'use strict';
const I18N = (() => {
  const KEY = 'hippo-and-sumo-lang';
  const WORDS = {
    ja: {
      name: 'カバと初場所', start: 'スタート', help: 'ヘルプ', menu: 'メニュー', menuKey: 'M:メニュー', harite: 'ハリテ',
      close: 'とじる', resume: 'つづける', retry: 'ステージリトライ', soundOn: 'サウンド：オン', soundOff: 'サウンド：オフ', toTitle: 'タイトルにもどる',
      apps: 'アプリ一覧に移動します。\nこのゲームを離れますがよろしいですか？',
      goalT: 'ゴール', goal: 'カバとお相撲さんの二人を、矢印の方向へ出すとクリア。',
      keysT: 'キー', keys: '↑↓←→：いどう　Z：こうたい　X：ハリテ\nR：リトライ　U：Undo　M：メニュー',
      flickT: 'フリックで移動', flick: '上下左右にフリックすると、キャラが動きます。1回目でその方向を向き、もう向いていれば1マス進みます。\nフリックしたまま指を離さないと、0.5秒後から進み続けます。離すと止まります。',
      tapT: 'キャラをタップ', tap: '動かすキャラを切り替えます。',
      mapT: 'マップ', map: 'クリアしたステージの上下左右が遊べるようになります。右上ほど難しくなります。',
      hippoT: 'カバ', hippo: '水の中を泳いで、箱を押します。箱の向こうに箱があるときや、お相撲さんが乗っているときは押せません。',
      sumoT: 'お相撲さん', sumo: '地面と箱の上を歩きます。箱のほうを向いて「ハリテ」を押すと、箱を壊せます。',
      undo: 'メニューの「Undo」で、ひとつ前に戻せます。何回でも戻せて、歩数も戻ります。一度えらぶと、そのステージのあいだ右下にUndoボタンが出ます。',
      offNote: '・下のオフラインモードスイッチをオンにすると電波の届かない場所でも遊べます',
      offline: 'オフラインモード：', offBusy: '準備しています…', offOn: '電波がなくても遊べます。', offFail: '準備できませんでした。電波のある所で、もう一度オンにしてください。', offNo: 'このページでは使えません。',
      hud: ['↑↓←→:いどう', 'Z:こうたい', 'X:ハリテ', 'R:リトライ', 'U:Undo'],
      clear: 'クリア！', cleared: 'クリア', tapMap: 'タップでマップへ', keyMap: 'X:マップへ',
      back: '◀ タイトル', steps: 'テスウ', stage: 'ステージ', level: 'むずかしさ', best: 'ベスト', yet: 'まだクリアしていません', locked: 'となりをクリアするとあそべます', go: 'はじめる',
      noGL: 'このブラウザでは WebGL2 が使えないため、遊べません。'
    },
    en: {
      name: 'Hippo and Sumo', start: 'Start', help: 'Help', menu: 'Menu', menuKey: 'M:Menu', harite: 'Slap',
      close: 'Close', resume: 'Continue', retry: 'Retry stage', soundOn: 'Sound: On', soundOff: 'Sound: Off', toTitle: 'Back to title',
      apps: 'This will take you to the app list.\nDo you want to leave this game?',
      goalT: 'Goal', goal: 'Get both the hippo and the sumo wrestler out in the direction of the arrows.',
      keysT: 'Keys', keys: '↑↓←→: Move　Z: Switch　X: Slap\nR: Retry　U: Undo　M: Menu',
      flickT: 'Flick to move', flick: 'Flick up, down, left or right to move. The first flick turns the character that way. If already facing that way, the character moves one square.\nKeep your finger down after a flick, and after 0.5 seconds the character keeps moving until you let go.',
      tapT: 'Tap a character', tap: 'Switches to that character.',
      mapT: 'Map', map: 'Clearing a stage opens the stages above, below, left and right of it. Stages get harder toward the top right.',
      hippoT: 'Hippo', hippo: 'Swims in the water and pushes crates. It cannot push a crate that has another crate behind it, or one the sumo wrestler is standing on.',
      sumoT: 'Sumo wrestler', sumo: 'Walks on the ground and on crates. Face a crate and press Slap to break it.',
      undo: 'Choose Undo in the menu to go back one move. You can undo as many times as you like, and the step count goes back too. After you choose it once, an Undo button stays at the bottom right for that stage.',
      offNote: '・Turn on the Offline mode switch below to play even where there is no signal.',
      offline: 'Offline mode:', offBusy: 'Getting ready…', offOn: 'Ready to play without a signal.', offFail: 'Could not get ready. Turn it on again where you have a signal.', offNo: 'Not available on this page.',
      hud: ['↑↓←→:Go', 'Z:Switch', 'X:Slap', 'R:Retry', 'U:Undo'],
      clear: 'CLEAR!', cleared: 'Clear', tapMap: 'Tap for map', keyMap: 'X:Map',
      back: '◀ Title', steps: 'Steps', stage: 'Stage', level: 'Level', best: 'Best', yet: 'Not cleared yet', locked: 'Clear a stage next to it', go: 'Start',
      noGL: 'This browser does not support WebGL2, so the game cannot run.'
    },
    ko: {
      name: '하마와 스모', start: '시작', help: '도움말', menu: '메뉴', menuKey: 'M:메뉴', harite: '밀치기',
      close: '닫기', resume: '계속하기', retry: '스테이지 다시 하기', soundOn: '사운드: 켜짐', soundOff: '사운드: 꺼짐', toTitle: '타이틀로 돌아가기',
      apps: '앱 목록으로 이동합니다.\n이 게임에서 나가시겠습니까?',
      goalT: '목표', goal: '하마와 스모 선수를 둘 다 화살표 방향으로 내보내면 클리어입니다.',
      keysT: '키', keys: '↑↓←→: 이동　Z: 교대　X: 밀치기\nR: 다시 하기　U: Undo　M: 메뉴',
      flickT: '플릭으로 이동', flick: '상하좌우로 플릭하면 캐릭터가 움직입니다. 먼저 그 방향을 보고, 이미 보고 있으면 한 칸 나아갑니다.\n플릭한 뒤 손가락을 떼지 않으면 0.5초 뒤부터 계속 나아갑니다. 손가락을 떼면 멈춥니다.',
      tapT: '캐릭터를 탭', tap: '움직일 캐릭터를 바꿉니다.',
      mapT: '지도', map: '클리어한 스테이지의 상하좌우가 열립니다. 오른쪽 위로 갈수록 어려워집니다.',
      hippoT: '하마', hippo: '물속을 헤엄치며 상자를 밉니다. 상자 뒤에 다른 상자가 있거나 스모 선수가 타고 있으면 밀 수 없습니다.',
      sumoT: '스모 선수', sumo: '땅과 상자 위를 걷습니다. 상자를 보고 "밀치기"를 누르면 상자를 부술 수 있습니다.',
      undo: '메뉴의 "Undo"로 한 수 되돌릴 수 있습니다. 몇 번이든 되돌릴 수 있고, 걸음 수도 함께 돌아갑니다. 한 번 고르면 그 스테이지 동안 오른쪽 아래에 Undo 버튼이 나옵니다.',
      offNote: '・아래의 오프라인 모드 스위치를 켜면 전파가 닿지 않는 곳에서도 플레이할 수 있습니다',
      offline: '오프라인 모드:', offBusy: '준비하고 있습니다…', offOn: '전파가 없어도 플레이할 수 있습니다.', offFail: '준비하지 못했습니다. 전파가 닿는 곳에서 다시 켜 주세요.', offNo: '이 페이지에서는 사용할 수 없습니다.',
      hud: ['↑↓←→:이동', 'Z:교대', 'X:밀치기', 'R:다시 하기', 'U:Undo'],
      clear: '클리어!', cleared: '클리어', tapMap: '탭하면 지도로', keyMap: 'X:지도로',
      back: '◀ 타이틀', steps: '걸음 수', stage: '스테이지', level: '난이도', best: '최고', yet: '아직 클리어하지 않았어요', locked: '옆을 클리어하면 열려요', go: '시작하기',
      noGL: '이 브라우저는 WebGL2를 지원하지 않아 게임을 할 수 없습니다.'
    }
  };
  // 日本語と韓国語のほかは、英語にする
  const device = () => { const l = String((navigator.languages && navigator.languages[0]) || navigator.language || '').toLowerCase(); return /^ja\b/.test(l) ? 'ja' : /^ko\b/.test(l) ? 'ko' : 'en'; };
  let lang = '';
  try { lang = localStorage.getItem(KEY) || ''; } catch (e) { /* 保存なし */ }
  if (!Object.keys(WORDS).includes(lang)) lang = device();
  const t = k => WORDS[lang][k];
  // data-i のある要素の文字を入れ替える
  function apply() {
    document.documentElement.lang = lang; document.title = t('name');
    for (const el of document.querySelectorAll('[data-i]')) el.textContent = t(el.dataset.i);
    for (const el of document.querySelectorAll('[data-lang]')) el.setAttribute('aria-pressed', el.dataset.lang === lang);
  }
  function set(l) { if (!Object.keys(WORDS).includes(l)) return; lang = l; try { localStorage.setItem(KEY, l); } catch (e) { /* 保存なし */ } apply(); }
  return { t, set, apply, get lang() { return lang; } };
})();
