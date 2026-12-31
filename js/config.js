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

// Где офис на карте: широта и долгота. Сам адрес на трёх языках лежит в переводах, Site.contacts.office.
export const OFFICE = [46.18418, 28.76791];

// Проект Supabase, куда уходят заявки. Ключ только публичный (sb_publishable_… или anon).
export const SUPABASE_URL = 'https://ahlikikyygzyzymvxogr.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_rOHh6jtqosPOvbgOBe_isA_TL1YCscJ';

// Запасной вид без AR и без 3D включается этими флагами.
export const AR_ENABLED = true;
export const MODELS_ENABLED = true;

export const LANGUAGES = {
  ro: 'Română',
  ru: 'Русский',
  en: 'English',
};

// Разделы каталога. key — название раздела в переводах, picture — фото для меню,
// example — сувенир в шапке каталога, который можно осмотреть в 3D.
export const SECTIONS = [
  {
    type: 'magnets',
    key: 'magnet',
    cover: 'img/magnets/magnet.webp',
    rowPicture: 'img/magnets/mill.webp', // на полосе «Что мы делаем»: M01 с обложки лежит рядом на сцене
    picture: 'img/examples/m01-front.webp',
    example: { picture: 'img/examples/m01-front.webp', model: 'models/m01.glb' },
  },
  {
    type: 'plates',
    key: 'plate',
    cover: 'img/plates/plate.webp',
    picture: 'img/plates/plate.webp',
    example: { picture: 'img/examples/plate.webp', model: 'models/plate.glb', scale: 1.35 },
  },
  {
    type: 'cards',
    key: 'card',
    cover: 'img/postcards/postcard.webp',
    picture: 'img/postcards/postcard.webp',
    example: {
      picture: 'img/examples/card.webp', model: 'models/card.glb', scale: 1, from: [-1.42, 2.7, 3.9], tilt: [0.08, 0.47], portraitFit: 4.7, light: 0.7,
    },
  },
  {
    type: 'keychains',
    key: 'keychain',
    cover: 'img/keychains/keychain.webp',
    picture: 'img/keychains/keychain.webp',
    example: { picture: 'img/examples/keychain.webp', model: 'models/keychain.glb', scale: 1, from: [-1.6, 0.5, 4.6], portraitFit: 2.8 },
  },
  {
    type: 'statues',
    key: 'statue',
    cover: 'img/statues/statue.webp',
    picture: 'img/statues/statue.webp',
    example: { picture: 'img/examples/statue.webp', model: 'models/statue.glb', scale: 1, from: [-1.95, 1.1, 4.4], portraitFit: 2.8, still: true },
  },
];

export const catalogLink = (type) => `catalog.html?type=${type}`;

// Ссылки шапки и меню. page совпадает с data-page у <body>.
export const NAVIGATION = [
  { page: 'services', href: 'services.html', key: 'Header.services' },
  { page: 'where-to-buy', href: 'where-to-buy.html', key: 'Header.where_to_buy' },
  { page: 'about', href: 'about.html', key: 'Site.nav.about' },
  { page: 'partnership', href: 'partnership.html', key: 'Header.partners' },
  { page: 'contacts', href: 'contacts.html', key: 'Header.contacts' },
];
