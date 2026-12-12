document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('webDevelopmentRequestForm');
  const status = document.getElementById('webDevelopmentRequestStatus');
  const whatsappLink = document.getElementById('webDevelopmentWhatsappLink');

  form.addEventListener('submit', event => {
    event.preventDefault();
    const values = new FormData(form);
    const message = [
      'Hello Ryncorp, I would like to request custom web development.',
      `Name: ${values.get('name')}`,
      `Phone number: ${values.get('phone')}`,
      `Email: ${values.get('email')}`,
      `Web services required: ${values.get('services')}`
    ].join('\n');
    const url = `https://wa.me/254715992618?text=${encodeURIComponent(message)}`;
    whatsappLink.href = url;
    whatsappLink.hidden = false;
    window.open(url, '_blank', 'noopener,noreferrer');
    status.textContent = 'Your request is ready in WhatsApp. Send the message there to complete your request.';
    status.dataset.state = 'success';
  });
});