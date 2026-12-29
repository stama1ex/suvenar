/** Готовит текст к поиску: без регистра и диакритики, чтобы «stefan» находил «Ștefan». */
export function searchText(value) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replaceAll('ı', 'i');
}
