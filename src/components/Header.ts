import { renderBrandLogoSvg } from '../utils/logo';

export function renderHeaderHtml(): string {
  return `<header class="tf-header">
    <button id="header-mobile-brand-btn" class="md:hidden" aria-label="Về thư viện">${renderBrandLogoSvg(34)}</button>
    <div class="tf-search">
      <i data-lucide="search"></i>
      <input type="text" id="header-search-input" autocomplete="off" placeholder="Tìm sách, giáo trình…" aria-label="Tìm kiếm trong thư viện">
      <kbd>⌘ K</kbd>
      <button id="btn-clear-search" class="hidden" title="Xóa tìm kiếm"><i data-lucide="x"></i></button>
    </div>
    <button hidden id="release-notice"></button>
    <button type="button" id="btn-header-install-pwa" hidden>Cài ứng dụng</button>
    <button id="tf-theme" title="Đổi giao diện sáng hoặc tối"><i data-lucide="moon"></i><i data-lucide="sun-medium"></i></button>
    <button id="btn-header-gdrive-sync" title="Tài khoản và đồng bộ">
      <i data-lucide="cloud"></i><span id="header-cloud-btn-label">Đồng bộ</span>
      <span id="header-cloud-dot" class="size-2 rounded-full bg-slate-300"></span>
    </button>
    <button id="btn-header-add-book" class="tf-primary" title="Thêm sách PDF">
      <i data-lucide="plus"></i><span>Thêm sách</span>
    </button>
  </header>`;
}

export function updateHeaderStats(count: number): void {
  const badge = document.getElementById('sidebar-book-count');
  if (badge) {
    badge.innerText = `${count}`;
  }
}

export function setupHeaderListeners(callbacks: {
  onSearch: (q: string) => void;
  onOpenUpload: () => void;
  onShowLibrary?: () => void;
  onOpenDriveModal?: () => void;
  onOpenPwaModal?: () => void;
  onOpenDrive?: () => void;
}): void {
  const searchInput = document.getElementById('header-search-input') as HTMLInputElement;
  const clearBtn = document.getElementById('btn-clear-search');

  searchInput?.addEventListener('input', (e: any) => {
    const val = e.target.value || '';
    clearBtn?.classList.toggle('hidden', !val.trim());
    callbacks.onSearch(val);
  });

  clearBtn?.addEventListener('click', () => {
    if (!searchInput) return;
    searchInput.value = '';
    clearBtn.classList.add('hidden');
    callbacks.onSearch('');
    searchInput.focus();
  });

  document.getElementById('header-mobile-brand-btn')?.addEventListener('click', () => {
    callbacks.onShowLibrary?.();
  });

  document.getElementById('btn-header-add-book')?.addEventListener('click', callbacks.onOpenUpload);

  const driveHandler = callbacks.onOpenDriveModal || callbacks.onOpenDrive;
  if (driveHandler) {
    document.getElementById('btn-header-gdrive-sync')?.addEventListener('click', driveHandler);
  }

  if (callbacks.onOpenPwaModal) {
    document.getElementById('btn-header-install-pwa')?.addEventListener('click', callbacks.onOpenPwaModal);
  }
}
