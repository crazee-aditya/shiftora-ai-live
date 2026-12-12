// Send only site routes and bounded event labels. Never include form contents or raw URLs.
export function observeTraffic() {
  if (navigator.doNotTrack === '1' || Reflect.get(navigator, 'globalPrivacyControl')) return;
  const params = new URLSearchParams(location.search);
  const referrer = document.referrer ? new URL(document.referrer).hostname : '';
  const source = (params.get('utm_source') || referrer).toLowerCase();
  const channels = ['linkedin', 'whatsapp', 'email', 'google', 'bing', 'chatgpt', 'instagram'];
  let channel = channels.find(name => source.includes(name)) || (source ? 'referral' : 'direct');
  let campaign = params.get('utm_campaign') || '';
  let visitor = '';
  try {
    if (referrer === location.hostname && !params.has('utm_source')) {
      channel = sessionStorage.getItem('entrySource') || 'internal';
      campaign ||= sessionStorage.getItem('entryCampaign') || '';
    }
    sessionStorage.setItem('entrySource', channel);
    sessionStorage.setItem('entryCampaign', /^[a-z0-9_-]{1,40}$/i.test(campaign) ? campaign : '');
    if (localStorage.getItem('measureVisits') === 'yes') {
      visitor = localStorage.getItem('visitId') || crypto.randomUUID();
      localStorage.setItem('visitId', visitor);
    }
  } catch { /* Storage is optional. */ }
  const send = (event: string, value = 0) => {
    if (visitor) {
      try { if (localStorage.getItem('measureVisits') !== 'yes') visitor = ''; }
      catch { visitor = ''; }
    }
    const body = JSON.stringify({event, value, channel, visitor,
      page: location.pathname.replace(/\/$/, '') || '/',
      campaign: /^[a-z0-9_-]{1,40}$/i.test(campaign) ? campaign : ''});
    navigator.sendBeacon?.('/events', body);
  };
  send('view');
  const navigation = performance.getEntriesByType('navigation')[0];
  if (navigation) send('response_ms', Math.round((navigation as PerformanceNavigationTiming).responseStart));
  let depth = 0;
  let start = document.hidden ? 0 : performance.now();
  const flush = () => {
    if (!start) return;
    send('active_seconds', Math.floor((performance.now() - start) / 1000));
    start = 0;
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
    else start = performance.now();
  });
  window.addEventListener('pagehide', flush);
  window.addEventListener('scroll', () => {
    const reached = Math.min(4, Math.floor(4 * (window.scrollY + innerHeight + 1) / document.documentElement.scrollHeight));
    while (depth < reached) send('depth_' + (++depth * 25));
  }, {passive: true});
  document.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest('a');
    if (link?.hostname === 'cal.com') send('book_click');
    if (link?.protocol === 'mailto:') send('email_click');
    const button = event.target.closest('.work-card button');
    if (button?.getAttribute('aria-expanded') === 'false') {
      send('case_open', Number(button.getAttribute('aria-controls')?.split('-').pop()) + 1);
    }
  }, true);
}
