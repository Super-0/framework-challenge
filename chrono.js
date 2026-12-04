import { trips } from './chrono-data.js';

const $ = (selector) => document.querySelector(selector);
const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const query = new URLSearchParams(location.search);
const eras = ['All eras', 'Prehistoric', 'Ancient', 'Medieval', 'Early modern', 'Modern', 'Future'];
const escape = (value) => String(value).replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const partySize = (value) => /^[1-6]$/.test(value ?? '') ? Number(value) : 1;
const danger = (trip) => trip.danger ? trip.danger + '/10' : 'Unrated';
const image = (trip, lazy = false) => '<img class="trip-image" src="chrono-assets/' + trip.id +
  '.webp" alt="' + escape(trip.alt) + '"' + (lazy ? ' loading="lazy"' : '') + '>';

function startExplore() {
  const search = $('#search');
  const filters = $('#eras');
  const catalog = $('#catalog');
  const cards = catalog.querySelectorAll('[data-trip]');
  const dialog = $('#trip-dialog');
  let activeEra = eras.includes(query.get('era')) ? query.get('era') : eras[0];
  let opener = null;

  for (const name of ['where', 'when']) search.elements[name].value = query.get(name) ?? '';
  search.elements.travelers.value = partySize(query.get('travelers'));

  filters.innerHTML = eras.map((era) => '<button class="chip" type="button">' + era + '</button>').join('');
  for (const button of filters.children) {
    button.addEventListener('click', () => {
      activeEra = button.textContent;
      render(true);
    });
  }

  function render(updateUrl = false) {
    const where = search.elements.where.value.trim().toLowerCase();
    const when = search.elements.when.value.trim().toLowerCase();
    const travelers = partySize(search.elements.travelers.value);
    const matches = trips.filter((trip) =>
      (activeEra === eras[0] || trip.era === activeEra) &&
      (trip.name + ' ' + trip.place).toLowerCase().includes(where) &&
      trip.year.toLowerCase().includes(when));

    for (const button of filters.children) {
      button.setAttribute('aria-pressed', String(button.textContent === activeEra));
    }
    for (const card of cards) {
      card.parentElement.hidden = !matches.some((trip) => trip.id === card.dataset.trip);
    }
    $('#results').textContent = matches.length + (matches.length === 1 ? ' destination' : ' destinations') +
      ' · ' + travelers + (travelers === 1 ? ' traveler' : ' travelers');
    $('#empty').hidden = matches.length !== 0;

    if (updateUrl) {
      const params = new URLSearchParams();
      if (where) params.set('where', search.elements.where.value.trim());
      if (when) params.set('when', search.elements.when.value.trim());
      if (activeEra !== eras[0]) params.set('era', activeEra);
      if (travelers !== 1) params.set('travelers', travelers);
      history.replaceState(null, '', location.pathname + (params.size ? '?' + params : '') + location.hash);
    }
  }

  search.addEventListener('submit', (event) => { event.preventDefault(); render(true); });
  search.elements.travelers.addEventListener('change', () => render(true));
  $('#reset').addEventListener('click', () => {
    search.reset();
    activeEra = eras[0];
    render(true);
    search.elements.where.focus();
  });
  catalog.addEventListener('click', (event) => {
    opener = event.target.closest('[data-trip]');
    if (!opener) return;
    const selected = trips.find((trip) => trip.id === opener.dataset.trip);
    const travelers = partySize(search.elements.travelers.value);
    const params = new URLSearchParams(location.search);
    params.set('trip', selected.id);
    dialog.innerHTML = image(selected) + '<div class="p-5 sm:p-7"><p class="text-sm text-stone-600">' +
      selected.era + ' · ' + selected.year + ' · ' + selected.kind + '</p>' +
      '<h2 id="trip-title" class="mt-1">' + selected.name + '</h2>' +
      '<p class="mt-3"><strong>Danger ' + danger(selected) + '</strong> · ' + selected.risk + '</p>' +
      '<p class="my-4"><strong>' + money.format(selected.price * travelers) + '</strong> for ' +
      travelers + (travelers === 1 ? ' traveler' : ' travelers') + '</p>' +
      '<form method="dialog" class="flex flex-wrap gap-3"><a class="primary" href="checkout.html?' +
      escape(params.toString()) + '">Continue to checkout</a><button class="outlined" autofocus>Close</button></form></div>';
    opener.dataset.selected = 'true';
    dialog.showModal();
  });
  dialog.addEventListener('close', () => {
    delete opener.dataset.selected;
    opener.focus();
  });

  function showCredits() {
    if (location.hash === '#credits') $('#credits').open = true;
  }
  $('#credit-list').innerHTML = trips.map((trip) => {
    const license = trip.license === 'pd' ? 'Public domain (US)' :
      trip.license === 'nasa' ? '<a href="https://www.nasa.gov/nasa-brand-center/images-and-media/">NASA media guidelines</a>' :
      '<a href="https://creativecommons.org/licenses/' + trip.license + '/">CC ' + trip.license.replace('/', ' ').toUpperCase() + '</a>';
    return '<li><a href="' + trip.source + '">' + trip.name + '</a> · ' + trip.kind +
      ' · ' + escape(trip.author) + ' · ' + license + '</li>';
  }).join('');
  window.addEventListener('hashchange', showCredits);
  showCredits();
  render();
}

function startCustom() {
  const form = $('#custom');
  for (const name of ['destination', 'year', 'calendar', 'travelers']) {
    if (query.has(name)) form.elements[name].value = query.get(name);
  }
  form.elements.destination.addEventListener('input', (event) => event.target.setCustomValidity(''));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const values = new URLSearchParams(new FormData(form));
    const destination = values.get('destination').trim();
    if (!destination) {
      form.elements.destination.setCustomValidity('Enter a destination.');
      form.elements.destination.reportValidity();
      return;
    }
    values.set('destination', destination);
    values.set('trip', 'custom');
    location.href = 'checkout.html?' + values;
  });
}

function startCheckout() {
  const travelers = partySize(query.get('travelers'));
  const tripId = query.get('trip');
  const destination = query.get('destination')?.trim();
  const year = query.get('year') ?? '';
  const calendar = query.get('calendar');
  const custom = tripId === 'custom' && destination && destination.length <= 80 &&
    /^[1-9][0-9]{0,3}$/.test(year) && ['CE', 'BCE'].includes(calendar);
  const trip = custom ? {
    name: destination, era: 'Custom trip', year: year + ' ' + calendar, price: 900,
    risk: 'Conditions depend on your destination and arrival year.'
  } : trips.find((item) => item.id === tripId);

  if (!trip) {
    $('#checkout').innerHTML = '<p>Choose a destination to start your checkout.</p>' +
      '<a class="primary mt-4" href="index.html">Explore destinations</a>';
    return;
  }

  const back = new URLSearchParams(query);
  back.delete('trip');
  $('#checkout-back').href = (custom ? 'custom.html' : 'index.html') + '?' + back;
  if (custom) $('#checkout-back').textContent = '← Edit custom trip';

  $('#checkout').innerHTML = '<div class="grid items-start gap-7 md:grid-cols-2">' +
    '<form id="booking" class="order-2 grid gap-4 md:order-1">' +
      '<section class="summary"><h2>Booking details</h2>' +
      '<label class="mt-5 flex items-start gap-3"><input class="mt-1" type="checkbox" required>' +
      '<span>I’ve reviewed the destination’s danger rating.</span></label></section>' +
      '<button class="primary justify-self-start" type="submit">Confirm and depart</button></form>' +
    '<aside class="summary order-1 md:order-2" aria-label="Trip summary">' +
      (custom ? '' : image(trip) + '<p class="mt-2 text-xs text-stone-600">' + trip.kind + '</p>') +
      '<h2 class="mt-3">' + escape(trip.name) + '</h2><p class="text-stone-600">' + trip.era + ' · ' + trip.year + '</p>' +
      '<p class="my-4"><strong>Danger ' + danger(trip) + '</strong><br>' + trip.risk + '</p>' +
      '<dl class="grid gap-3 border-t border-stone-200 pt-4">' +
      '<div class="flex justify-between gap-2"><dt>' + money.format(trip.price) + ' × ' + travelers +
      (travelers === 1 ? ' traveler' : ' travelers') + '</dt><dd>' + money.format(trip.price * travelers) + '</dd></div>' +
      '<div class="flex justify-between border-t border-stone-200 pt-3 font-bold"><dt>' +
      (custom ? 'Estimated total' : 'Total') + '</dt><dd>' + money.format(trip.price * travelers) +
      '</dd></div></dl></aside></div>';

  const portal = $('#portal');
  const close = $('#portal-close');
  let timers = [];
  let arrived = false;
  const status = $('#portal-status');

  $('#booking').addEventListener('submit', (event) => {
    event.preventDefault();
    arrived = false;
    portal.dataset.phase = 'travel';
    close.textContent = 'Cancel departure';
    portal.showModal();
    status.textContent = 'Opening a route to ' + trip.name + '…';
    timers = [
      setTimeout(() => { status.textContent = 'Traveling to ' + trip.year + '…'; }, 1100),
      setTimeout(() => {
        arrived = true;
        portal.dataset.phase = 'arrival';
        status.textContent = 'You’ve arrived in ' + trip.name + ' · ' + trip.year + '.';
        close.textContent = 'Back to explore';
      }, 3100)
    ];
  });
  close.addEventListener('click', () => portal.close());
  portal.addEventListener('close', () => {
    timers.forEach(clearTimeout);
    if (arrived) location.href = 'index.html';
  });
}

({ explore: startExplore, custom: startCustom, checkout: startCheckout })[document.body.dataset.page]();
