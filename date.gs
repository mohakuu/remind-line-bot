const DATE_FORMAT = 'YYYY/MM/DD';

/** 日付を YYYY/MM/DD 形式の文字列にする */
function formatDate_(date) {
  return Moment.moment(date).format(DATE_FORMAT);
}

/** 今日の日付（YYYY/MM/DD） */
function today_() {
  return formatDate_(new Date());
}

/** YYYY/MM/DD 形式の日付が今日より前なら true */
function isExpired_(dateText) {
  return dateText < today_();
}

/** 年・月・日から日付を作る。存在しない日付なら null */
function toDate_(year, month, day) {
  const m = Moment.moment([Number(year), Number(month) - 1, Number(day)]);
  return m.isValid() ? m : null;
}

/** 年・月からその月の末日を作る。存在しない月なら null */
function toEndOfMonth_(year, month) {
  const m = toDate_(year, month, 1);
  return m ? m.endOf('month') : null;
}

// 上から順に試し、最初に正しい日付として読めたものを採用する
const DATE_PATTERNS_ = [
  { regex: /(\d{4})\/(\d{1,2})\/(\d{1,2})/, toDate: (m) => toDate_(m[1], m[2], m[3]) },        // YYYY/MM/DD
  { regex: /(\d{2})\/(\d{1,2})\/(\d{1,2})/, toDate: (m) => toDate_('20' + m[1], m[2], m[3]) }, // YY/MM/DD
  { regex: /(\d{4})\/(\d{1,2})/, toDate: (m) => toEndOfMonth_(m[1], m[2]) },                    // YYYY/MM（月末）
  { regex: /(\d{2})\/(\d{1,2})/, toDate: (m) => toEndOfMonth_('20' + m[1], m[2]) },             // YY/MM（月末）
];

/**
 * テキストから賞味期限を取り出す
 * @return {string|false} YYYY/MM/DD 形式の日付。読み取れなければ false
 */
function parseExpirationDate(text) {
  if (!text) {
    return false;
  }
  for (const pattern of DATE_PATTERNS_) {
    const match = text.match(pattern.regex);
    const date = match && pattern.toDate(match);
    if (date) {
      return date.format(DATE_FORMAT);
    }
  }
  return false;
}
