import { CONTACTS, SUPABASE_KEY, SUPABASE_URL } from '../config.js';

/** Добавляет строку в таблицу requests. Ключ публичный: он умеет только добавлять, прочитать заявки нельзя. */
export async function sendRequest(request) {
  if (!SUPABASE_URL || !SUPABASE_KEY) throw new Error('Supabase не настроен');
  const response = await fetch(`${SUPABASE_URL}/rest/v1/requests`, {
    method: 'POST',
    headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Supabase ${response.status}`);
}

/** Та же заявка готовым письмом: запасной путь, если отправка не удалась. */
export function requestLetter({ name, phone, email, address, message, items }, subject) {
  const lines = [name, phone, email, address, message, ...items.map(({ number, qty }) => `${number} × ${qty}`)];
  const body = lines.filter(Boolean).join('\n');
  return `${CONTACTS.emailLink}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
