// ユーザーごとの返信待ち状態（wait シート: A列 = ユーザーID, B列 = 返信待ち状態）

function userSheet_() {
  return getSheet_(USER_SHEET_NAME);
}

/**
 * ユーザーの返信待ち状態を取得する。未登録のユーザーは追加する
 * @return {{wait: number, row: number}}
 */
function getUserWait(userId) {
  const sheet = userSheet_();
  const data = sheet.getDataRange().getValues();
  for (let i = 0; i < data.length; i++) {
    if (data[i][0] === userId) {
      return { wait: Number(data[i][1]) || WAIT.NONE, row: i + 1 };
    }
  }
  sheet.appendRow([userId, WAIT.NONE]);
  return { wait: WAIT.NONE, row: sheet.getLastRow() };
}

function setUserWait(row, wait) {
  userSheet_().getRange(row, 2).setValue(wait);
}
