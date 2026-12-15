const LINE_REPLY_URL = 'https://api.line.me/v2/bot/message/reply';
const LINE_PUSH_URL = 'https://api.line.me/v2/bot/message/push';
const LINE_CONTENT_URL = 'https://api.line.me/v2/bot/message/';
const DRIVE_ORIGINAL_BASE = 'https://drive.google.com/uc?export=view&id=';
const DRIVE_PREVIEW_BASE = 'https://drive.google.com/thumbnail?sz=w240-h240&id=';

const HOW_TO_USE_TEXTS = [
  '登録したい商品の賞味期限の画像を送信することで画像から賞味期限を読み取ってくれます。その後食品名を送ると登録が完了します',
  '登録された食品の賞味期限が切れる３日前、前日、当日に「あと〇日で(商品名)の賞味期限が切れます」というメッセージが送られてきます',
  '登録されている情報を確認したい場合は「リスト」と送ると今まで登録した食品の一覧を表示します。「確認」と送信することで画像を確認できます。',
  'また、食品を消費し登録されている情報から削除したい場合は「削除」と送信すること食品リストから削除できます',
];

// ---- 共通 ----

function lineHeaders_() {
  return {
    'Content-Type': 'application/json; charset=UTF-8',
    'Authorization': 'Bearer ' + getConfig_('LINE_CHANNEL_ACCESS_TOKEN'),
  };
}

function postToLine_(url, body) {
  return UrlFetchApp.fetch(url, {
    method: 'post',
    headers: lineHeaders_(),
    payload: JSON.stringify(body),
  });
}

/** リプライトークンで返信する（messages は 1 件でも配列でもよい） */
function reply(token, messages) {
  return postToLine_(LINE_REPLY_URL, { replyToken: token, messages: [].concat(messages) });
}

/** ユーザーにプッシュ送信する（messages は 1 件でも配列でもよい） */
function push(userId, messages) {
  return postToLine_(LINE_PUSH_URL, { to: userId, messages: [].concat(messages) });
}

// ---- メッセージの組み立て ----

function textMessage_(text, quickReplyActions) {
  const message = { type: 'text', text: text };
  if (quickReplyActions) {
    message.quickReply = {
      items: quickReplyActions.map((action) => ({ type: 'action', action: action })),
    };
  }
  return message;
}

function imageMessage_(imageId) {
  return {
    type: 'image',
    originalContentUrl: DRIVE_ORIGINAL_BASE + imageId,
    previewImageUrl: DRIVE_PREVIEW_BASE + imageId,
  };
}

function messageAction_(text) {
  return { type: 'message', label: text, text: text };
}

const CAMERA_ACTIONS_ = [
  { type: 'camera', label: 'Camera' },
  { type: 'cameraRoll', label: 'Camera roll' },
];

const YES_NO_CANCEL_ACTIONS_ = [
  messageAction_('はい'),
  messageAction_('いいえ'),
  messageAction_('キャンセル'),
];

// ---- 送信 ----

function replyText(token, text) {
  return reply(token, textMessage_(text));
}

/** カメラ / カメラロールのクイックリプライ付きで返信 */
function replyWithCamera(token, text) {
  return reply(token, textMessage_(text, CAMERA_ACTIONS_));
}

/** はい / いいえ / キャンセル のクイックリプライ付きで返信 */
function replyWithYesNo(token, text) {
  return reply(token, textMessage_(text, YES_NO_CANCEL_ACTIONS_));
}

/** 日付選択ボタン付きで返信 */
function replyWithDatePicker(token, text) {
  return reply(token, {
    type: 'template',
    altText: 'this is a buttons template',
    template: {
      type: 'buttons',
      title: '賞味期限の日付',
      text: text,
      actions: [{
        type: 'datetimepicker',
        label: 'ここを押して日付を選択',
        mode: 'date',
        data: 'action=datetemp&selectId=1',
      }],
    },
  });
}

function replyHowToUse(token) {
  return reply(token, HOW_TO_USE_TEXTS.map((text) => textMessage_(text)));
}

function pushText(userId, text) {
  return push(userId, textMessage_(text));
}

/** テキストと Google ドライブの画像をプッシュ送信 */
function pushTextAndImage(userId, text, imageId) {
  return push(userId, [textMessage_(text), imageMessage_(imageId)]);
}

/** ユーザーが送ったメッセージ（画像など）の中身を取得 */
function fetchLineContent(messageId) {
  return UrlFetchApp.fetch(LINE_CONTENT_URL + messageId + '/content/', {
    method: 'get',
    headers: lineHeaders_(),
  });
}
