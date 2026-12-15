/**
 * 設定値
 *
 * スクリプトプロパティ（プロジェクトの設定 > スクリプト プロパティ）に以下を登録してください。
 *   LINE_CHANNEL_ACCESS_TOKEN : LINE のチャネルアクセストークン
 *   SPREADSHEET_ID            : データを保存するスプレッドシートの ID
 *   DRIVE_FOLDER_ID           : 画像を保存する Google ドライブのフォルダ ID
 */
function getConfig_(key) {
  const value = PropertiesService.getScriptProperties().getProperty(key);
  if (!value) {
    throw new Error('スクリプトプロパティ ' + key + ' が設定されていません');
  }
  return value;
}

/** 返信待ち状態 */
const WAIT = {
  NONE: 0,         // 待ちなし（登録完了）
  CONFIRM_DATE: 1, // 日付の確認待ち
  INPUT_DATE: 2,   // 日付の入力待ち
  INPUT_LABEL: 3,  // 食品名の入力待ち
  CONFIRM_ALL: 4,  // 登録内容の最終確認待ち
  DELETE: 5,       // 削除する番号の入力待ち
  VIEW: 6,         // 確認する番号の入力待ち
};
