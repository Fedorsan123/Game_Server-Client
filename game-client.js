const zmq = require('zeromq/v5-compat');
const requester = zmq.socket('req');

if (process.argv.length < 4) {
  console.error('Использование: node game-client-zmq.js <min> <max> [host] [port]');
  process.exit(1);
}

let min = Number(process.argv[2]);
let max = Number(process.argv[3]);
if (Number.isNaN(min) || Number.isNaN(max)) {
  console.error('min/max должны быть числами');
  process.exit(1);
}
if (min > max) [min, max] = [max, min];

const host = process.argv[4] || '127.0.0.1';
const port = Number(process.argv[5]) || 5555;

function randInt(a, b) { return Math.floor(Math.random() * (b - a + 1)) + a; }
const secret = randInt(min, max);

requester.on('message', (data) => {
  const text = data.toString();
  console.log('[SERVER]', text);

  let msg;
  try { msg = JSON.parse(text); }
  catch { console.error('Ответ сервера не JSON. Завершение.'); return process.exit(0); }

  if (typeof msg.answer !== 'number') {
    if (msg.error) console.error('Ошибка сервера:', msg.error);
    else console.error('Нет поля answer. Завершение.');
    return process.exit(0);
  }

  const guess = msg.answer;
  if (guess === secret) {
    console.log(`Угадано! Число = ${secret}. Игра завершена.`);
    return process.exit(0);
  }

  const out = { hint: guess < secret ? 'more' : 'less' };
  console.log('[CLIENT→SERVER]', JSON.stringify(out));
  requester.send(JSON.stringify(out));
});

requester.connect(`tcp://${host}:${port}`);
console.log(`Подключено к серверу tcp://${host}:${port}`);
console.log(`Диапазон: ${min}-${max}. Загаданное число: ${secret}`);

const first = { range: `${min}-${max}` };
console.log('[CLIENT→SERVER]', JSON.stringify(first));
requester.send(JSON.stringify(first));
