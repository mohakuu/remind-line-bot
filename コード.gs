// 賞味期限が読み取れなかったときに仮で入れる日付（後で日付入力により上書きされる）
const PLACEHOLDER_DATE = '1900/01/04';

const CANCEL_GUIDE = '\n「キャンセル」と入力すると登録を中断します';
const MSG = {
  SEND_IMAGE: '賞味期限が見えるように画像を送信してください',
  EXPIRED: '賞味期限が過ぎています',
  PRESS_YES_NO: '「はい」か「いいえ」を入力して下さい' + CANCEL_GUIDE,
  INPUT_DATE: '正しい日付を入力して下さい' + CANCEL_GUIDE,
  INPUT_LABEL: '登録する食品名の名前を入力して下さい' + CANCEL_GUIDE,
  INPUT_DELETE_NUMBER: '何番を削除するか入力して下さい\n「キャンセル」と入力すると削除を中断します',
  INPUT_VIEW_NUMBER: '何番を確認するか入力して下さい\n「キャンセル」と入力すると確認を中断します',
};

const REMIND_TEXTS = {};
REMIND_TEXTS[FOOD_COL.EXPIRATION] = (label) => '今日で「' + label + '」の賞味期限が切れます';
REMIND_TEXTS[FOOD_COL.ONE_DAY_BEFORE] = (label) => '明日で「' + label + '」の賞味期限が切れます';
REMIND_TEXTS[FOOD_COL.THREE_DAYS_BEFORE] = (label) => 'あと三日で「' + label + '」の賞味期限が切れます';

// =====================================================================
// Webhook
// =====================================================================

function doPost(e) {
  const event = JSON.parse(e.postData.contents).events[0];
  if (!event || (event.type !== 'postback' && !event.message)) {
    return; // 検証リクエストや友だち追加などは無視
  }

  const pending = findPendingFood(event.source.userId);
  const user = getUserWait(event.source.userId);
  const ctx = {
    userId: event.source.userId,
    replyToken: event.replyToken,
    foodWait: pending.wait, // 登録途中の食品の返信待ち状態
    foodRow: pending.row,   // 登録途中の食品の行（なければ 0）
    userWait: user.wait,    // ユーザーの返信待ち状態
    userRow: user.row,
  };

  if (event.type === 'postback') {
    return handleText_(ctx, postbackDateToText_(event.postback));
  }
  switch (event.message.type) {
    case 'text':
      return handleText_(ctx, normalizeText_(event.message.text));
    case 'image':
      return handleImage_(ctx, event.message.id);
    default:
      return handleOther_(ctx);
  }
}

/** 登録途中の食品とユーザーの両方の返信待ち状態を更新する */
function setRegistrationWait_(ctx, wait) {
  setUserWait(ctx.userRow, wait);
  setFoodWait(ctx.foodRow, wait);
}

// =====================================================================
// テキスト
// =====================================================================

function handleText_(ctx, message) {
  if (message === 'キャンセル') {
    return handleCancel_(ctx);
  }
  switch (ctx.foodWait) {
    case WAIT.CONFIRM_DATE: return handleConfirmDate_(ctx, message);
    case WAIT.INPUT_DATE: return handleInputDate_(ctx, message);
    case WAIT.INPUT_LABEL: return handleInputLabel_(ctx, message);
    case WAIT.CONFIRM_ALL: return handleConfirmAll_(ctx, message);
  }
  switch (ctx.userWait) {
    case WAIT.DELETE: return handleDeleteNumber_(ctx, message);
    case WAIT.VIEW: return handleViewNumber_(ctx, message);
  }
  return handleCommand_(ctx, message);
}

function handleCancel_(ctx) {
  let text;
  if (ctx.userWait === WAIT.DELETE) {
    text = '削除をキャンセルしました';
  } else if (ctx.userWait === WAIT.VIEW) {
    text = '確認をキャンセルしました';
  } else {
    text = '登録をキャンセルしました';
    if (ctx.foodRow) {
      deleteFood(ctx.foodRow);
    }
  }
  setUserWait(ctx.userRow, WAIT.NONE);
  return replyText(ctx.replyToken, text);
}

/** 読み取った日付の確認（はい / いいえ） */
function handleConfirmDate_(ctx, message) {
  if (message === 'はい') {
    setRegistrationWait_(ctx, WAIT.INPUT_LABEL);
    return replyText(ctx.replyToken, '次に登録する食品名を入力して下さい');
  }
  if (message === 'いいえ') {
    setRegistrationWait_(ctx, WAIT.INPUT_DATE);
    return replyWithDatePicker(ctx.replyToken, '新しく日付を入力して下さい');
  }
  return replyWithYesNo(ctx.replyToken, '「はい」か「いいえ」を押して下さい' + CANCEL_GUIDE);
}

/** 日付の入力 */
function handleInputDate_(ctx, message) {
  const expirationDate = parseExpirationDate(message);
  if (!expirationDate) {
    return replyWithDatePicker(ctx.replyToken, '入力に誤りがあります\n正しい日付を入力して下さい' + CANCEL_GUIDE);
  }
  if (isExpired_(expirationDate)) {
    setUserWait(ctx.userRow, WAIT.NONE);
    deleteFood(ctx.foodRow);
    return replyText(ctx.replyToken, MSG.EXPIRED);
  }
  setFoodExpiration(ctx.foodRow, expirationDate);
  setRegistrationWait_(ctx, WAIT.CONFIRM_DATE);
  return replyWithYesNo(ctx.replyToken, '賞味期限は' + expirationDate + 'でよろしいでしょうか');
}

/** 食品名の入力 */
function handleInputLabel_(ctx, label) {
  const food = getFood(ctx.foodRow);
  setFoodLabel(ctx.foodRow, label);
  setRegistrationWait_(ctx, WAIT.CONFIRM_ALL);
  return replyWithYesNo(ctx.replyToken, '食品名:「' + label + '」\n賞味期限:' + food.expirationDate + '\n登録しますか？');
}

/** 登録内容の最終確認（はい / いいえ） */
function handleConfirmAll_(ctx, message) {
  if (message === 'はい') {
    const food = getFood(ctx.foodRow);
    setRegistrationWait_(ctx, WAIT.NONE);
    return replyText(ctx.replyToken, '食品名:「' + food.label + '」\n賞味期限:' + food.expirationDate + '\n登録しました');
  }
  if (message === 'いいえ') {
    setRegistrationWait_(ctx, WAIT.INPUT_LABEL);
    return replyText(ctx.replyToken, '登録する食品名を入力して下さい');
  }
  return replyText(ctx.replyToken, MSG.PRESS_YES_NO);
}

/** 削除する番号の入力 */
function handleDeleteNumber_(ctx, message) {
  const num = parseItemNumber_(message);
  const count = countFoods(ctx.userId);
  if (!num) {
    return replyText(ctx.replyToken, '削除したい番号を入力して下さい\n「キャンセル」と入力すると削除を中断します');
  }
  if (num > count) {
    return replyText(ctx.replyToken, '現在食品は' + count + '個しか登録されていません。\n削除したい番号を入力して下さい\n「キャンセル」と入力すると削除を中断します');
  }
  deleteFoodByNumber(ctx.userId, num);
  setUserWait(ctx.userRow, WAIT.NONE);
  return replyText(ctx.replyToken, num + '番を削除しました');
}

/** 確認する番号の入力 */
function handleViewNumber_(ctx, message) {
  const num = parseItemNumber_(message);
  const count = countFoods(ctx.userId);
  if (!num) {
    return replyText(ctx.replyToken, '確認したい番号を入力して下さい\n「キャンセル」と入力すると確認を中断します');
  }
  if (num > count) {
    return replyText(ctx.replyToken, '現在食品は' + count + '個しか登録されていません。\n確認したい番号を入力して下さい\n「キャンセル」と入力すると確認を中断します');
  }
  setUserWait(ctx.userRow, WAIT.NONE);
  return pushTextAndImage(ctx.userId, num + '番を表示します', getFoodImageIdByNumber(ctx.userId, num));
}

/** 待ち状態でないときのコマンド */
function handleCommand_(ctx, message) {
  switch (message) {
    case '使い方':
      return replyHowToUse(ctx.replyToken);
    case '登録':
      return replyWithCamera(ctx.replyToken, MSG.SEND_IMAGE);
    case 'リスト':
      return replyText(ctx.replyToken, listFoods(ctx.userId) + '以上です');
    case '削除':
      setUserWait(ctx.userRow, WAIT.DELETE);
      return replyText(ctx.replyToken, listFoods(ctx.userId) + '何番を削除しますか？');
    case '確認':
      setUserWait(ctx.userRow, WAIT.VIEW);
      return replyText(ctx.replyToken, listFoods(ctx.userId) + '何番を確認しますか？');
  }
  const show = message.match(/([0-9])を表示/);
  if (show) {
    const num = Number(show[1]);
    return pushTextAndImage(ctx.userId, num + 'を表示します', getFoodImageIdByNumber(ctx.userId, num));
  }
  return replyWithCamera(ctx.replyToken, MSG.SEND_IMAGE);
}

// =====================================================================
// 画像・その他
// =====================================================================

/** 登録途中のときに入力を促す。登録途中でなければ null */
function replyPendingPrompt_(ctx) {
  switch (ctx.foodWait) {
    case WAIT.CONFIRM_DATE:
    case WAIT.CONFIRM_ALL:
      return replyWithYesNo(ctx.replyToken, MSG.PRESS_YES_NO);
    case WAIT.INPUT_DATE:
      return replyText(ctx.replyToken, MSG.INPUT_DATE);
    case WAIT.INPUT_LABEL:
      return replyText(ctx.replyToken, MSG.INPUT_LABEL);
  }
  return null;
}

/** 画像：賞味期限を読み取って登録を始める */
function handleImage_(ctx, messageId) {
  const prompt = replyPendingPrompt_(ctx);
  if (prompt) {
    return prompt;
  }

  pushText(ctx.userId, '画像を読み取り中です。');
  const image = fetchLineContent(messageId);
  const imageId = saveImageToDrive_(image);
  const [label, text] = vision(image); // Cloud Vision API で画像からラベルとテキストを取得
  const expirationDate = parseExpirationDate(text);

  if (!expirationDate) {
    setUserWait(ctx.userRow, WAIT.INPUT_DATE);
    appendFood(ctx.userId, imageId, label, PLACEHOLDER_DATE, WAIT.INPUT_DATE);
    return replyWithDatePicker(ctx.replyToken, '賞味期限が読み取れませんでした\n日付を入力して下さい');
  }
  if (isExpired_(expirationDate)) {
    return replyText(ctx.replyToken, MSG.EXPIRED);
  }
  setUserWait(ctx.userRow, WAIT.CONFIRM_DATE);
  appendFood(ctx.userId, imageId, label, expirationDate, WAIT.CONFIRM_DATE);
  return replyWithYesNo(ctx.replyToken, '賞味期限は' + expirationDate + 'でよろしいでしょうか' + CANCEL_GUIDE);
}

/** スタンプなど、テキスト・画像以外 */
function handleOther_(ctx) {
  const prompt = replyPendingPrompt_(ctx);
  if (prompt) {
    return prompt;
  }
  switch (ctx.userWait) {
    case WAIT.DELETE: return replyText(ctx.replyToken, MSG.INPUT_DELETE_NUMBER);
    case WAIT.VIEW: return replyText(ctx.replyToken, MSG.INPUT_VIEW_NUMBER);
  }
  return replyWithCamera(ctx.replyToken, MSG.SEND_IMAGE);
}

// =====================================================================
// リマインド（時間主導型トリガーで毎日実行）
// =====================================================================

function remind() {
  const targets = findRemindTargets(today_());
  const expiredRows = [];
  targets.forEach((target) => {
    const food = getFood(target.row);
    pushTextAndImage(food.userId, REMIND_TEXTS[target.col](food.label), food.imageId);
    if (target.col === FOOD_COL.EXPIRATION) {
      expiredRows.push(target.row);
    }
    Utilities.sleep(1000);
  });
  // 行番号がずれないよう、下の行から削除する
  expiredRows.sort((a, b) => b - a).forEach(deleteFood);
}

// =====================================================================
// ユーティリティ
// =====================================================================

/** 画像を Google ドライブに保存し、ファイル ID を返す（リンクを知っている全員が閲覧可） */
function saveImageToDrive_(image) {
  const blob = image.getBlob().setName('product.jpg');
  const file = DriveApp.getFolderById(getConfig_('DRIVE_FOLDER_ID')).createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getId();
}

/** 改行・空白を取り除き、全角数字を半角にする */
function normalizeText_(text) {
  return text
    .replace(/\s+/g, '')
    .replace(/[０-９]/g, (s) => String.fromCharCode(s.charCodeAt(0) - 0xFEE0));
}

/** 日付選択のポストバック（YYYY-MM-DD）を YYYY/MM/DD にする */
function postbackDateToText_(postback) {
  const date = postback.params && postback.params.date;
  return date ? date.replace(/-/g, '/') : '';
}

/** 文字列中の数字を番号として読む。なければ 0 */
function parseItemNumber_(message) {
  const digits = message.replace(/[^0-9]/g, '');
  return digits ? parseInt(digits, 10) : 0;
}
