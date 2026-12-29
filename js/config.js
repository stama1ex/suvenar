// Настройки сайта. Всё, что может поменяться, собрано здесь.

export const CONTACTS = {
  phone: '+373 680 33 007',
  phoneLink: 'tel:+37368033007',
  email: 'info@suvenar.com',
  emailLink: 'mailto:info@suvenar.com',
  telegram: 'https://t.me/Starion_digital',
  instagram: 'https://www.instagram.com/starion_digital',
  youtube: 'https://www.youtube.com/@suvenar_com',
};

// Адрес офиса: { text: 'str. …, Chișinău', at: [широта, долгота] }. Пока его нет, показываем страну.
export const ADDRESS = null;

// Проект Supabase, куда уходят заявки. Ключ только публичный (sb_publishable_… или anon).
export const SUPABASE_URL = '';
export const SUPABASE_KEY = '';

// Запасной вид без AR и без 3D включается этими флагами.
export const AR_ENABLED = true;
export const MODELS_ENABLED = true;

export const LANGUAGES = {
  ro: 'Română',
  ru: 'Русский',
  en: 'English',
  de: 'Deutsch',
  tr: 'Türkçe',
};

// Разделы каталога. key — название раздела в переводах, picture — фото для меню,
// example — сувенир в шапке каталога, который можно осмотреть в 3D.
export const SECTIONS = [
  {
    type: 'magnets',
    key: 'magnet',
    cover: 'img/magnets/magnet.webp',
    picture: 'img/examples/m01-front.webp',
    example: { picture: 'img/examples/magnet.webp', model: 'models/m01.glb' },
  },
  {
    type: 'plates',
    key: 'plate',
    cover: 'img/plates/plate.webp',
    picture: 'img/plates/plate.webp',
    example: { picture: 'img/examples/plate.webp', model: 'models/plate.glb' },
  },
  { type: 'cards', key: 'card', cover: 'img/postcards/postcard.webp', picture: 'img/postcards/postcard.webp' },
  { type: 'keychains', key: 'keychain', cover: 'img/keychains/keychain.webp', picture: 'img/keychains/keychain.webp' },
  { type: 'statues', key: 'statue', cover: 'img/statues/statue.webp', picture: 'img/statues/statue.webp' },
];

export const catalogLink = (type) => `catalog.html?type=${type}`;

// Ссылки шапки и меню. page совпадает с data-page у <body>.
export const NAVIGATION = [
  { page: 'where-to-buy', href: 'where-to-buy.html', key: 'Header.where_to_buy' },
  { page: 'about', href: 'about.html', key: 'Site.nav.about' },
  { page: 'partnership', href: 'partnership.html', key: 'Header.partners' },
  { page: 'contacts', href: 'contacts.html', key: 'Header.contacts' },
];
