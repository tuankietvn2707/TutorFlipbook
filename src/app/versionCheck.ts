import { APP_VERSION } from '../version';

export function setupVersionCheck() {
  if (!import.meta.env.PROD) return;
  const notice = document.getElementById('release-notice');
  if (!notice) return;
  let lastCheck = 0;
  const check = async () => {
    if (document.hidden || Date.now() - lastCheck < 60000) return;
    lastCheck = Date.now();
    try {
      const response = await fetch('/version.json', {cache:'no-store'});
      if (!response.ok) return;
      const {version} = await response.json();
      if (!/^v\d+\.\d+\.\d$/.test(version)) return;
      const newer = version.localeCompare('v' + APP_VERSION, 'en', {numeric:true}) > 0;
      notice.hidden = !newer;
      notice.textContent = 'Cập nhật lên ' + version;
    } catch { /* Offline readers keep their current session. */ }
  };
  notice.onclick = () => {
    if (confirm('Tải lại thư viện để mở phiên bản mới?')) location.reload();
  };
  window.addEventListener('focus', check);
  window.setInterval(check, 300000);
  void check();
}
