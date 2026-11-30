document.addEventListener('DOMContentLoaded', () => {
  const addDeviceButton = document.getElementById('wifiAddDeviceButton');
  const deviceStatus = document.getElementById('wifiDeviceStatus');
  if (addDeviceButton && deviceStatus) {
    addDeviceButton.addEventListener('click', () => {
      deviceStatus.hidden = false;
      deviceStatus.textContent = 'Device registration will be available when account device management is connected.';
    });
  }

  const rewardsStatus = document.getElementById('wifiRewardsStatus');
  const watchAdButton = document.getElementById('wifiWatchAdButton');
  const triviaButton = document.getElementById('wifiPlayTriviaButton');
  if (rewardsStatus && watchAdButton) {
    watchAdButton.addEventListener('click', () => {
      rewardsStatus.textContent = 'Your Ryncorp WiFi video ad will appear here once it has been uploaded.';
    });
  }
  if (rewardsStatus && triviaButton) {
    triviaButton.addEventListener('click', () => {
      rewardsStatus.textContent = 'WiFi trivia is not available yet. Check back when rewards are enabled.';
    });
  }
});
