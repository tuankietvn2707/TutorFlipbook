import {
  archiveLessonSession, createLessonSession, duplicateLessonSession,
  saveLessonSession, saveStudent
} from '../../services/lessons/lessonDbService';
import { copyPublicSessionNotes } from '../../services/notes/notesQueryService';
import { showToast } from '../../utils/toast';
import { flushSmartNotesSave, getActiveBookId, loadActiveScopedNote } from './smartNotesPersistence';
import { smartNotesState } from './smartNotesState';
import { clearStudentViewStage, refreshSessionsDropdown, syncStudentViewPage } from './smartNotesTabsController';

export function setupSessionCrudListeners(): void {
  document.getElementById('sn-session-select')?.addEventListener('change', async (e) => {
    const ok = await flushSmartNotesSave();
    if (!ok) {
      (e.target as HTMLSelectElement).value = smartNotesState.activeSession?.id || '';
      showToast('Chưa chuyển buổi học. Hãy thử lưu lại ghi chú.');
      return;
    }
    clearStudentViewStage();
    const id = (e.target as HTMLSelectElement).value;
    const found = smartNotesState.sessions.find(s => s.id === id);
    if (found) {
      smartNotesState.activeSession = found;
      await loadActiveScopedNote();
      syncStudentViewPage();
    }
  });

  document.getElementById('sn-btn-new-session')?.addEventListener('click', () => {
    document.getElementById('sn-session-modal')?.classList.remove('hidden');
  });
  document.getElementById('sn-ses-modal-close')?.addEventListener('click', () => {
    document.getElementById('sn-session-modal')?.classList.add('hidden');
  });

  const createAndActivate = async (quick: boolean) => {
    if (!await flushSmartNotesSave()) return;
    clearStudentViewStage();
    const bookId = getActiveBookId();
    const stuInput = document.getElementById('sn-ses-student-input') as HTMLInputElement;
    const titleInput = document.getElementById('sn-ses-title-input') as HTMLInputElement;
    const stuName = quick ? 'Quick Session' : (stuInput?.value.trim() || 'Quick Session');
    let stuId: string | null = null;
    if (!quick && stuName !== 'Quick Session') {
      const existing = smartNotesState.students.find(s => s.name.toLowerCase() === stuName.toLowerCase());
      const stu = existing || (await saveStudent(stuName));
      stuId = stu.id;
      if (!existing) {
        void import('../../services/firebase/firebaseStudioMetaSync').then(({ syncStudentToCloud }) =>
          syncStudentToCloud(stu).catch(() => {})
        );
      }
    }
    const created = await createLessonSession({
      bookId,
      studentId: stuId,
      studentName: stuName,
      title: quick ? undefined : titleInput?.value.trim(),
      isQuickSession: quick
    });
    void import('../../services/firebase/firebaseStudioMetaSync').then(({ syncSessionToCloud }) =>
      syncSessionToCloud(created).catch(() => {})
    );
    smartNotesState.activeSession = created;
    if (stuInput) stuInput.value = '';
    if (titleInput) titleInput.value = '';
    document.getElementById('sn-session-modal')?.classList.add('hidden');
    await refreshSessionsDropdown(bookId);
    await loadActiveScopedNote();
    syncStudentViewPage();
    showToast(`✓ Đã tạo buổi học: ${created.studentName} • ${created.title}`);
  };

  document.getElementById('sn-ses-create-btn')?.addEventListener('click', () => void createAndActivate(false));
  document.getElementById('sn-ses-create-quick')?.addEventListener('click', () => void createAndActivate(true));

  document.getElementById('sn-ses-rename')?.addEventListener('click', async () => {
    const cur = smartNotesState.activeSession;
    if (!cur) return;
    const next = window.prompt('Nhập tên buổi học mới:', cur.title);
    if (!next?.trim()) return;
    smartNotesState.activeSession = await saveLessonSession({ ...cur, title: next.trim() });
    await refreshSessionsDropdown(cur.bookId);
  });

  document.getElementById('sn-ses-duplicate')?.addEventListener('click', async () => {
    const cur = smartNotesState.activeSession;
    if (!cur) return;
    if (!await flushSmartNotesSave()) return;
    const copy = await duplicateLessonSession(cur);
    const copiedCount = await copyPublicSessionNotes(cur.bookId, cur.id, copy.id);
    smartNotesState.activeSession = copy;
    await refreshSessionsDropdown(cur.bookId);
    await loadActiveScopedNote();
    showToast(`✓ Đã nhân bản buổi học (${copiedCount} ghi chú công khai; ghi chú riêng không sao chép)`);
  });

  document.getElementById('sn-ses-archive')?.addEventListener('click', async () => {
    const cur = smartNotesState.activeSession;
    if (!cur) return;
    if (!await flushSmartNotesSave()) return;
    await archiveLessonSession(cur, true);
    smartNotesState.activeSession = null;
    clearStudentViewStage();
    await refreshSessionsDropdown(cur.bookId);
    await loadActiveScopedNote();
    showToast('✓ Đã lưu trữ buổi học');
  });
}
