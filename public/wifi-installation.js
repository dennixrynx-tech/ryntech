document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('wifiInstallationForm');
  const locationButton = document.getElementById('wifiInstallLocationButton');
  const coordinatesInput = document.getElementById('wifiInstallCoordinates');
  const locationStatus = document.getElementById('wifiInstallLocationStatus');
  const status = document.getElementById('wifiInstallationStatus');
  const whatsappLink = document.getElementById('wifiInstallationWhatsapp');

  locationButton.addEventListener('click', () => {
    if (!navigator.geolocation) {
      locationStatus.textContent = 'Location is unavailable in this browser. Please contact RynCorp for help.';
      locationStatus.dataset.state = 'error';
      return;
    }

    locationButton.disabled = true;
    locationStatus.textContent = 'Getting your current location...';
    delete locationStatus.dataset.state;
    navigator.geolocation.getCurrentPosition(position => {
      const latitude = position.coords.latitude.toFixed(6);
      const longitude = position.coords.longitude.toFixed(6);
      coordinatesInput.value = `${latitude}, ${longitude}`;
      locationStatus.textContent = `Location captured: ${latitude}, ${longitude}`;
      locationStatus.dataset.state = 'success';
      locationButton.disabled = false;
    }, error => {
      console.error('Could not get the WiFi installation location:', error);
      locationStatus.textContent = 'Could not get your location. Allow location access and try again.';
      locationStatus.dataset.state = 'error';
      locationButton.disabled = false;
    }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!coordinatesInput.value) {
      locationStatus.textContent = 'Please add your current location before submitting.';
      locationStatus.dataset.state = 'error';
      locationButton.focus();
      return;
    }

    const formData = new FormData(form);
    const mapsLink = `https://maps.google.com/?q=${encodeURIComponent(coordinatesInput.value)}`;
    const message = [
      'Hello RynCorp, I would like to request WiFi installation.',
      `Name: ${formData.get('name')}`,
      `Phone number: ${formData.get('phone')}`,
      `Number of rooms: ${formData.get('rooms')}`,
      `Building name: ${formData.get('building') || 'Not provided'}`,
      'Landlord or caretaker approval: Yes',
      `Location: ${mapsLink}`
    ].join('\n');
    const whatsappUrl = `https://wa.me/254715990127?text=${encodeURIComponent(message)}`;
    whatsappLink.href = whatsappUrl;
    whatsappLink.hidden = false;
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    status.textContent = 'Your request is ready in WhatsApp. Send it there to complete your request; if it did not open, use the link below.';
    status.dataset.state = 'success';
  });
});
