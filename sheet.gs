const FOOD_SHEET_NAME = 'webhook';
const FOOD_LIST_SHEET_NAME = 'webhook2';
const USER_SHEET_NAME = 'wait';

/** 食品シートの列番号（1 始まり） */
const FOOD_COL = {
  USER_ID: 1,
  IMAGE_ID: 2,
  LABEL: 3,
  EXPIRATION: 4,        // 賞味期限
  ONE_DAY_BEFORE: 5,    // 前日
  THREE_DAYS_BEFORE: 6, // 3日前
  WAIT: 7,              // 返信待ち状態
};

let spreadsheet_ = null;

function getSheet_(name) {
  if (!spreadsheet_) {
    spreadsheet_ = SpreadsheetApp.openById(getConfig_('SPREADSHEET_ID'));
  }
  return spreadsheet_.getSheetByName(name);
}

function foodSheet_() {
  return getSheet_(FOOD_SHEET_NAME);
}

/** 賞味期限・前日・3日前の日付 */
function reminderDates_(expirationDate) {
  const m = Moment.moment(expirationDate, DATE_FORMAT);
  return [
    m.format(DATE_FORMAT),
    m.clone().subtract(1, 'days').format(DATE_FORMAT),
    m.clone().subtract(3, 'days').format(DATE_FORMAT),
  ];
}

// ---- 1 行単位の操作 ----

function appendFood(userId, imageId, label, expirationDate, wait) {
  foodSheet_().appendRow([userId, imageId, label].concat(reminderDates_(expirationDate), [wait]));
}

function getFood(row) {
  const values = foodSheet_().getRange(row, 1, 1, FOOD_COL.WAIT).getValues()[0];
  return {
    userId: values[FOOD_COL.USER_ID - 1],
    imageId: values[FOOD_COL.IMAGE_ID - 1],
    label: values[FOOD_COL.LABEL - 1],
    expirationDate: formatDate_(values[FOOD_COL.EXPIRATION - 1]),
  };
}

function setFoodWait(row, wait) {
  foodSheet_().getRange(row, FOOD_COL.WAIT).setValue(wait);
}

function setFoodLabel(row, label) {
  foodSheet_().getRange(row, FOOD_COL.LABEL).setValue(label);
}

function setFoodExpiration(row, expirationDate) {
  foodSheet_().getRange(row, FOOD_COL.EXPIRATION, 1, 3).setValues([reminderDates_(expirationDate)]);
}

function deleteFood(row) {
  foodSheet_().deleteRow(row);
}

// ---- 検索 ----

/**
 * 登録途中の行を探す
 * @return {{wait: number, row: number}} 見つからなければ { wait: 0, row: 0 }
 */
function findPendingFood(userId) {
  const data = foodSheet_().getDataRange().getValues();
  for (let i = 0; i < data.length; i++) {
    const wait = parseInt(data[i][FOOD_COL.WAIT - 1], 10);
    if (data[i][FOOD_COL.USER_ID - 1] === userId && wait !== WAIT.NONE) {
      return { wait: wait, row: i + 1 };
    }
  }
  return { wait: WAIT.NONE, row: 0 };
}

/** ユーザーの登録数 */
function countFoods(userId) {
  return foodSheet_().getDataRange().getValues()
    .filter((r) => r[FOOD_COL.USER_ID - 1] === userId).length;
}

/** ユーザーの num 番目（1 始まり）の行番号。なければ 0 */
function findFoodRowByNumber_(userId, num) {
  const data = foodSheet_().getDataRange().getValues();
  let count = 0;
  for (let i = 0; i < data.length; i++) {
    if (data[i][FOOD_COL.USER_ID - 1] === userId && ++count === num) {
      return i + 1;
    }
  }
  return 0;
}

function deleteFoodByNumber(userId, num) {
  const row = findFoodRowByNumber_(userId, num);
  if (row) {
    deleteFood(row);
  }
}

function getFoodImageIdByNumber(userId, num) {
  const row = findFoodRowByNumber_(userId, num);
  return row ? getFood(row).imageId : undefined;
}

/** 一覧表示用のテキスト（「番号：食品名：賞味期限」を改行区切り） */
function listFoods(userId) {
  return getSheet_(FOOD_LIST_SHEET_NAME).getDataRange().getValues()
    .filter((r) => r[FOOD_COL.USER_ID - 1] === userId)
    .map((r, i) => (i + 1) + '：' + r[FOOD_COL.LABEL - 1] + '：' + formatDate_(r[FOOD_COL.EXPIRATION - 1]) + '\n')
    .join('');
}

/**
 * 今日リマインドが必要なセルを探す
 * @return {{row: number, col: number}[]} col は FOOD_COL.EXPIRATION / ONE_DAY_BEFORE / THREE_DAYS_BEFORE
 */
function findRemindTargets(dateText) {
  const data = foodSheet_().getDataRange().getValues();
  const targets = [];
  [FOOD_COL.EXPIRATION, FOOD_COL.ONE_DAY_BEFORE, FOOD_COL.THREE_DAYS_BEFORE].forEach((col) => {
    data.forEach((r, i) => {
      const value = r[col - 1];
      if (value instanceof Date && formatDate_(value) === dateText) {
        targets.push({ row: i + 1, col: col });
      }
    });
  });
  return targets;
}
