// OCR text → character count, whether it looks like a money amount, and a rough document type.
// The text itself is never stored. Same rule in tools/extract/extract.swift and
// ios/JevPhoto/JevPhoto/Pipeline/Extractor.swift.
//
// Latin keywords match a whole word, plus a single trailing plural S ("TICKETS", "SEATS").
// A letter on either side rejects the match, so "SEATTLE" is not SEAT, "NAVIGATE" is not GATE,
// "ADMITTED" is not ADMIT, and "TOTALLY" is not TOTAL. Chinese keywords stay substring matches;
// they have no spaces to split on. The first matching group wins.

const AMOUNT_RE = /[¥$€£￥]\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*\.\d{2}(?!\d)/;

const AMOUNT_WORDS = ['合计', '总计', '实付', '应付', 'TOTAL', 'SUBTOTAL', 'AMOUNT DUE'];
const ID_WORDS = ['身份证', '公民身份号码', 'PASSPORT', '护照', '驾驶证', 'DRIVER LICENSE', '居民身份'];
const BOARDING_WORDS = ['BOARDING', '登机牌', '登机口', 'GATE', 'SEAT', '航班', 'FLIGHT'];
const TICKET_WORDS = ['车票', '检票', '座位号', 'TICKET', 'ADMIT', '入场', '场次', '车次'];
const RECEIPT_WORDS = ['收据', '发票', '小票', 'RECEIPT', 'INVOICE', '合计', '总计', '实付', '应付', 'TOTAL', 'SUBTOTAL', '找零', 'CHANGE DUE'];

function isAsciiLetter(c) {
  return c >= 'A' && c <= 'Z';
}

// textUpper is already uppercased. word may be mixed case.
function matchesKeyword(textUpper, word) {
  const u = word.toUpperCase();
  if (![...u].some(isAsciiLetter)) return textUpper.includes(u);
  let from = 0;
  while (from < textUpper.length) {
    const i = textUpper.indexOf(u, from);
    if (i < 0) return false;
    const before = i > 0 ? textUpper[i - 1] : '';
    if (!isAsciiLetter(before)) {
      let after = i + u.length;
      // One trailing S is a plural and is not part of a longer word.
      if (textUpper[after] === 'S' && !isAsciiLetter(textUpper[after + 1] || '')) after += 1;
      if (!isAsciiLetter(textUpper[after] || '')) return true;
    }
    from = i + 1;
  }
  return false;
}

function ocrDerived(text) {
  const compact = String(text).replace(/\s+/g, '');
  const up = String(text).toUpperCase();
  const hit = (words) => words.some((w) => matchesKeyword(up, w));
  const hasAmount = AMOUNT_RE.test(text) || hit(AMOUNT_WORDS);
  let docType = 'none';
  if (hit(ID_WORDS)) docType = 'id_document';
  else if (hit(BOARDING_WORDS)) docType = 'boarding_pass';
  else if (hit(TICKET_WORDS)) docType = 'ticket';
  else if (hit(RECEIPT_WORDS)) docType = 'receipt';
  return { charCount: [...compact].length, hasAmount, docType };
}

module.exports = { ocrDerived, matchesKeyword };
