// Latin OCR keywords must not fire inside ordinary words.
//   node --test tools/extract/ocr.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const { ocrDerived } = require('./ocr');

test('a boarding pass, a ticket, a receipt, and an ID still classify', () => {
  const pass = ocrDerived('BOARDING PASS\nFLIGHT UA100\nGATE A12\nSEAT 14C');
  assert.equal(pass.docType, 'boarding_pass');
  assert.equal(ocrDerived('登机牌 登机口 B12').docType, 'boarding_pass');
  assert.equal(ocrDerived('SEAT14C').docType, 'boarding_pass');

  assert.equal(ocrDerived('EVENT TICKET\nADMIT ONE').docType, 'ticket');
  assert.equal(ocrDerived('TICKETS').docType, 'ticket');
  assert.equal(ocrDerived('车票 检票口').docType, 'ticket');

  const receipt = ocrDerived('INVOICE\nSUBTOTAL 4.00\nTOTAL $12.50');
  assert.equal(receipt.docType, 'receipt');
  assert.equal(receipt.hasAmount, true);
  assert.equal(ocrDerived('发票\n合计 ￥20').docType, 'receipt');

  assert.equal(ocrDerived('PASSPORT\n公民身份号码').docType, 'id_document');
  assert.equal(ocrDerived('DRIVER LICENSE').docType, 'id_document');
});

test('a keyword inside a longer word is not a document', () => {
  for (const text of ['NAVIGATE home', 'DELEGATE the task', 'AGGREGATE score', 'SEATTLE skyline', 'ADMITTED yesterday', 'TOTALLY fine', 'please take a SEATING chart']) {
    const got = ocrDerived(text);
    assert.equal(got.docType, 'none', text);
    assert.equal(got.hasAmount, false, text);
  }
  // The real word later in the same line still counts.
  assert.equal(ocrDerived('NAVIGATE to GATE 3').docType, 'boarding_pass');
  // Letters smashed onto the keyword are not a whole word. A spaced gate number is.
  assert.equal(ocrDerived('GATEA12').docType, 'none');
  assert.equal(ocrDerived('GATE A12').docType, 'boarding_pass');
});

test('the first document group wins, and a currency amount is separate', () => {
  assert.equal(ocrDerived('PASSPORT TICKET TOTAL $40').docType, 'id_document');
  assert.equal(ocrDerived('PASSPORT TICKET TOTAL $40').hasAmount, true);
  assert.equal(ocrDerived('BOARDING PASS TICKET').docType, 'boarding_pass');
  assert.equal(ocrDerived('TICKET TOTAL $5').docType, 'ticket');
  assert.equal(ocrDerived('12.50').hasAmount, true);
  assert.equal(ocrDerived('12.50').docType, 'none');
  assert.equal(ocrDerived('about 100 people').hasAmount, false);
});

test('character count drops whitespace and keeps the letters', () => {
  assert.deepEqual(ocrDerived(''), { charCount: 0, hasAmount: false, docType: 'none' });
  assert.equal(ocrDerived('a  b\nc').charCount, 3);
  assert.equal(ocrDerived('你好 世界').charCount, 4);
});
