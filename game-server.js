const zmq = require('zeromq/v5-compat');
const responder = zmq.socket('rep');

const PORT = process.env.PORT || 5555;

function randInt(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a; }
function pickMid(l, h) { return Math.floor((l + h) / 2); }

function parseRange(rangeStr) {
  const m = /^(-?\d+)\s*-\s*(-?\d+)$/.exec(rangeStr);
  if (!m) throw new Error(`Некорректный формат диапазона: "${rangeStr}"`);
  let low = Number(m[1]), high = Number(m[2]);
  if (low > high) [low, high] = [high, low];
  return { low, high };
}

let inGame = false;
let low = null, high = null, last = null;

responder.on('message', (data) => {
  const text = data.toString();
  console.log('[CLIENT]', text);

  let msg;
  try { msg = JSON.parse(text); }
  catch { return responder.send(JSON.stringify({ error: 'Некорректный JSON' })); }

  if (typeof msg.range === 'string') {
    try {
      const r = parseRange(msg.range);
      low = r.low; high = r.high;
      last = randInt(low, high);
      inGame = true;
      const ans = { answer: last };
      console.log('[SERVER→CLIENT]', JSON.stringify(ans));
      return responder.send(JSON.stringify(ans));
    } catch (e) {
      return responder.send(JSON.stringify({ error: e.message }));
    }
  }

  if (typeof msg.hint === 'string') {
    if (!inGame) {
      return responder.send(JSON.stringify({ error: 'Игра не инициализирована. Пришлите range.' }));
    }
    if (msg.hint === 'more') low = last + 1;
    else if (msg.hint === 'less') high = last - 1;
    else return responder.send(JSON.stringify({ error: `Неизвестный hint: ${msg.hint}` }));

    if (low > high) {
      inGame = false;
      return responder.send(JSON.stringify({ error: 'Подсказки привели к пустому диапазону. Игра прервана.' }));
    }

    last = pickMid(low, high);
    const ans = { answer: last };
    console.log('[SERVER→CLIENT]', JSON.stringify(ans));
    return responder.send(JSON.stringify(ans));
  }

  responder.send(JSON.stringify({ error: 'Ожидались поля range или hint' }));
});

responder.bind(`tcp://127.0.0.1:${PORT}`, (err) => {
  if (err) throw err;
  console.log(`Готов к игре... (tcp://127.0.0.1:${PORT})`);
});
