// Форма заявки. Одна и та же на страницах «Мой список» и «Партнёрство».
import { CONTACTS } from '../config.js';
import { h, icon, outerLink } from '../lib/dom.js';
import { doneTick } from '../lib/haptics.js';
import { lang, t } from '../lib/i18n.js';
import { requestLetter, sendRequest } from './send.js';

const MIN_TIME = 3000; // человек не заполнит форму быстрее, а программа для спама — да

// Те же правила стоят в базе данных, см. docs/supabase.sql.
const RULES = {
  name: ({ value }) => value.trim().length >= 2,
  phone: ({ value }) => /^[0-9+() -]{6,30}$/.test(value.trim()),
  email: ({ value }) => !value.trim() || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.trim()),
  consent: ({ checked }) => checked,
};

/** kind: 'order' или 'partner'. getItems отдаёт список сувениров, onSent вызывается после ответа базы. */
export function prepareForm(form, { kind, getItems = () => [], onSent }) {
  const openedAt = Date.now();
  const button = form.querySelector('[type="submit"]');
  const status = form.querySelector('.form__status');

  for (const name of Object.keys(RULES)) {
    const field = form.elements[name];
    field.addEventListener('blur', () => field.value && check(field));
    field.addEventListener('input', () => field.ariaInvalid === 'true' && check(field));
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    status.replaceChildren();
    const wrong = Object.keys(RULES).map((name) => form.elements[name]).filter((field) => !check(field));
    if (wrong.length) {
      wrong[0].focus();
      return;
    }
    if (Date.now() - openedAt < MIN_TIME) {
      status.textContent = t('Site.form.too_fast');
      return;
    }
    const request = readForm(form, kind, getItems());
    button.disabled = true;
    button.textContent = t('Site.form.sending');
    try {
      if (form.elements.website.value) throw new Error('Заполнено поле-ловушка');
      await sendRequest(request);
      onSent();
    } catch (error) {
      console.warn('Заявка не отправлена:', error);
      status.replaceChildren(...otherWays(request));
    } finally {
      button.disabled = false;
      button.textContent = t('Partnership.submit_button');
    }
  });
}

/** Проверяет поле и показывает ошибку под ним. */
function check(field) {
  const valid = RULES[field.name](field);
  field.ariaInvalid = String(!valid);
  document.getElementById(`${field.name}-error`).textContent = valid ? '' : t(`Site.form.error_${field.name}`);
  return valid;
}

function readForm({ elements }, kind, items) {
  const text = (name) => elements[name].value.trim();
  return {
    kind,
    name: text('name'),
    phone: text('phone'),
    email: text('email') || null,
    address: text('address') || null,
    message: text('message') || null,
    items,
    lang,
  };
}

/** Отправить не вышло: данные остаются в форме, а человек видит, как связаться иначе. */
function otherWays(request) {
  const letter = requestLetter(request, t(`Site.form.subject_${request.kind}`));
  return [
    h('p', {}, t('Site.form.failed')),
    h('ul', { class: 'form__ways' },
      h('li', {}, h('a', { href: letter }, icon('mail'), t('Site.form.letter'))),
      h('li', {}, h('a', { href: CONTACTS.phoneLink }, icon('phone'), CONTACTS.phone)),
      h('li', {}, outerLink(CONTACTS.telegram, {}, icon('telegram'), 'Telegram'))),
  ];
}

/** Страница после удачной отправки. */
export function showSent(main, text) {
  const title = h('h1', { class: 'headline page-title', tabindex: '-1', dataset: { fit: 'word' } }, t('Partnership.success_title'));
  main.replaceChildren(h('div', { class: 'cover' },
    h('div', { class: 'backdrop', 'aria-hidden': 'true' }),
    h('div', { class: 'container page-head' },
      h('div', { class: 'page-head__copy' },
        title,
        h('p', { class: 'page-text' }, text),
        h('div', { class: 'button-row' },
          h('a', { class: 'button', href: 'index.html' }, t('Partnership.back_to_home')),
          h('a', { class: 'button button--ghost', href: 'catalog.html' }, t('Site.lost_catalog')))))));
  scrollTo({ top: 0, behavior: 'instant' });
  title.focus();
  doneTick();
}
