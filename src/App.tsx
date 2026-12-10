import { AppProviders } from '@/components/providers/AppProviders';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { DashboardOverview } from '@/components/dashboard/DashboardOverview';
import { ObsStreamOverlay } from '@/components/livestream/ObsStreamOverlay';
import { CookieConsentBanner } from '@/components/ui/CookieConsentBanner';
import type { NavRoute } from '@/types/trading';

const DIRECT_PATH_ROUTE_MAP: Record<string, NavRoute> = {
  '/livestream/schedule': 'livestream-schedule',
  '/subscription': 'subscription',
  '/pricing': 'pricing',
  '/affiliate': 'affiliate',
  '/courses': 'courses',
  '/merch': 'merch',
  '/indicators': 'indicators',
  '/docs': 'docs',
  '/app/docs': 'docs',
  '/billing': 'billing',
  '/checkout': 'checkout',
};

export default function App() {
  const pathname =
    typeof window !== 'undefined' ? window.location.pathname : '/';

  const isObsOverlay =
    pathname === '/livestream/overlay' ||
    pathname === '/livestream/overlay/' ||
    (typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('obs') === '1');

  if (isObsOverlay) {
    return (
      <AppProviders>
        <ObsStreamOverlay />
      </AppProviders>
    );
  }

  const normalized =
    pathname.length > 1 && pathname.endsWith('/')
      ? pathname.slice(0, -1)
      : pathname;
  const routeOverride = DIRECT_PATH_ROUTE_MAP[normalized];

  return (
    <AppProviders>
      <DashboardLayout routeOverride={routeOverride}>
        <DashboardOverview routeOverride={routeOverride} />
      </DashboardLayout>
      <CookieConsentBanner />
    </AppProviders>
  );
}
