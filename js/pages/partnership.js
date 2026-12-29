import { ready } from '../app.js';
import { fitHeadlines } from '../lib/headline.js';
import { t } from '../lib/i18n.js';
import { prepareForm, showSent } from '../request/form.js';

await ready;

prepareForm(document.querySelector('.form'), {
  kind: 'partner',
  onSent() {
    const main = document.querySelector('main');
    showSent(main, t('Partnership.success_message'));
    fitHeadlines(main);
  },
});
