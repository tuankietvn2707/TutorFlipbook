import { renderBrandLogoSvg } from '../utils/logo';
import { APP_VERSION } from '../version';

function link(id: string, icon: string, label: string, extra='') {
  return `<button type="button" id="${id}"><i data-lucide="${icon}"></i><span class="nav-text">${label}</span>${extra}</button>`;
}

export function renderSidebarHtml(): string {
  return `<aside id="main-sidebar" class="hidden md:flex">
    <button id="brand-logo-btn">${renderBrandLogoSvg(37)}<span>Tutor<b>Flipbook</b></span></button>
    <nav aria-label="Thư viện">
      <h3>Không gian của tôi</h3>
      ${link('nav-btn-library','library','Thư viện','<small id="sidebar-book-count">0</small>')}
      ${link('nav-btn-recent','history','Gần đây')}
      ${link('nav-btn-favorites','star','Yêu thích')}
      ${link('nav-btn-samples','graduation-cap','Bài học mẫu')}
    </nav>
    <nav aria-label="Giảng dạy">
      <h3>Giảng dạy</h3>
      ${link('nav-btn-reader','book-open','Tiếp tục đọc')}
      ${link('nav-btn-meet','monitor-play','Vào lớp')}
      ${link('nav-btn-batch-media','headphones','Quản lý audio')}
    </nav>
    <nav class="mt-auto" aria-label="Tiện ích">
      ${link('nav-btn-gdrive','cloud','Tài khoản Cloud','<span id="sidebar-cloud-dot" class="size-2 rounded-full bg-slate-300 ml-auto"></span>')}
      ${link('nav-btn-pwa','smartphone','Cài ứng dụng')}
    </nav>
    <div class="tf-signature">TutorFlipbook <span>v${APP_VERSION}</span></div>
  </aside>`;
}

export function setupSidebarListeners(callbacks: {
  onShowLibrary: () => void;
  onResumeReader: () => void;
  onOpenTeachingMeet?: () => void;
  onOpenUploadModal?: () => void;
  onOpenDriveModal: () => void;
  onOpenBatchMediaModal: () => void;
  onOpenPwaModal: () => void;
}): void {
  document.getElementById('nav-btn-library')?.addEventListener('click', callbacks.onShowLibrary);
  document.getElementById('nav-btn-reader')?.addEventListener('click', callbacks.onResumeReader);
  document.getElementById('nav-btn-meet')?.addEventListener('click', callbacks.onOpenTeachingMeet || callbacks.onResumeReader);
  document.getElementById('nav-btn-gdrive')?.addEventListener('click', callbacks.onOpenDriveModal);
  document.getElementById('nav-btn-batch-media')?.addEventListener('click', callbacks.onOpenBatchMediaModal);
  document.getElementById('nav-btn-pwa')?.addEventListener('click', callbacks.onOpenPwaModal);
  document.getElementById('brand-logo-btn')?.addEventListener('click', callbacks.onShowLibrary);
}
