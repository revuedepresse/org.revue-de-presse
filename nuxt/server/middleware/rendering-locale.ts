import { defineEventHandler } from 'h3';
import { enterLocale } from '@design-system/utils/i18n';
import { localeForPath } from '../../utils/rendering-locale';
import { decodePath, requestPathFor } from '../utils/request-target';

export default defineEventHandler((event) => {
  enterLocale(localeForPath(decodePath(requestPathFor(event))));
});
