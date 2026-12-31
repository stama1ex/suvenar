// На чём открыт сайт. Это нужно только камере: у каждого телефона свои причины молчать.
const agent = navigator.userAgent;

export const isAndroid = /Android/.test(agent);

/** Страницу открыло приложение (сканер QR, мессенджер), а не браузер. Там камера работает не всегда. */
export const isInsideApp = /iPhone|iPad/.test(agent) ? !agent.includes('Safari/') : agent.includes('; wv)');
