import { setLocale } from '@design-system/utils/i18n';
import { localeForPath } from '~/utils/rendering-locale';

export default defineNuxtPlugin(() => {
  const router = useRouter();
  setLocale(localeForPath(router.currentRoute.value.path));
  router.beforeEach((to) => {
    setLocale(localeForPath(to.path));
  });
});
