document.addEventListener('DOMContentLoaded', async () => {
  const ribbonList = document.getElementById('wifiOfferRibbons');
  const status = document.getElementById('wifiOffersStatus');
  const confirmDialog = document.getElementById('wifiOfferConfirmDialog');
  const confirmMessage = document.getElementById('wifiOfferConfirmMessage');
  let selectedCheckoutUrl = '';
  const icons = ['⚡', '🔥', '🔥', '⚡', '🔥', '🔥', '👉'];

  document.getElementById('wifiOfferConfirmClose').addEventListener('click', () => confirmDialog.close());
  document.getElementById('wifiOfferConfirmNo').addEventListener('click', () => confirmDialog.close());
  confirmDialog.addEventListener('click', event => {
    if (event.target === confirmDialog) confirmDialog.close();
  });
  document.getElementById('wifiOfferConfirmYes').addEventListener('click', () => {
    if (selectedCheckoutUrl) window.location.assign(selectedCheckoutUrl);
  });

  try {
    const response = await fetch('/wifi-offers.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('WiFi packages could not be loaded.');
    const offers = await response.json();
    const ribbons = offers.map((offer, index) => {
      const ribbon = document.createElement('a');
      const checkoutUrl = new URL('wifi-account.html', window.location.href);
      checkoutUrl.searchParams.set('offer', offer.id);
      ribbon.className = 'wifi-offer-ribbon';
      ribbon.classList.add(`wifi-offer-ribbon--${offer.id}`);
      ribbon.href = checkoutUrl.href;
      ribbon.setAttribute('aria-label', `${offer.name}, ${offer.duration}, KSh ${offer.price}. Select package.`);
      ribbon.addEventListener('click', event => {
        event.preventDefault();
        selectedCheckoutUrl = checkoutUrl.href;
        confirmMessage.textContent = `Do you wish to purchase ${icons[index % icons.length]} ${offer.name.toUpperCase()} @${offer.price}/- ${icons[index % icons.length]}?`;
        confirmDialog.showModal();
        document.getElementById('wifiOfferConfirmYes').focus();
      });

      const icon = document.createElement('span');
      icon.className = 'wifi-offer-ribbon-icon';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = icons[index % icons.length];

      const details = document.createElement('span');
      details.className = 'wifi-offer-ribbon-details';

      const name = document.createElement('span');
      name.className = 'wifi-offer-ribbon-name';
      name.textContent = offer.name;

      const duration = document.createElement('span');
      duration.className = 'wifi-offer-ribbon-duration';
      duration.textContent = `Unlimited access · ${offer.duration}`;

      const price = document.createElement('strong');
      price.className = 'wifi-offer-ribbon-price';
      price.textContent = `KSh ${offer.price}/-`;

      details.append(name, duration);
      ribbon.append(icon, details, price);
      return ribbon;
    });
    ribbonList.replaceChildren(...ribbons);
  } catch (error) {
    console.error('Could not load RynCorp WiFi packages:', error);
    status.textContent = 'Packages are temporarily unavailable. Please reload this page or contact RynCorp.';
    status.dataset.state = 'error';
  }
});
