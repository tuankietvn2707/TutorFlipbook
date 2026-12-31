import { assertLibrarySession } from '../librarySession';
import { initNotesDB, STORE_NOTES } from './notesDbService';
import { isPrivateNoteRecord, SmartNoteRecord } from './notesTypes';
import { ExtractedVocabItem, NoteVisibility } from '../lessons/lessonTypes';

export function makeSessionNoteId(params: {
  bookId: string;
  sessionId: string;
  visibility: NoteVisibility;
  scope: 'lesson' | 'page';
  pageNumber?: number;
}): string {
  const { bookId, sessionId, visibility, scope, pageNumber } = params;
  const vis = visibility === 'private' ? 'private' : 'teaching';
  if (scope === 'page' && pageNumber) {
    return `${bookId}::${sessionId}::${vis}::page::${pageNumber}`;
  }
  return `${bookId}::${sessionId}::${vis}::lesson`;
}

export async function listNotesForBook(bookId: string): Promise<SmartNoteRecord[]> {
  const db = await initNotesDB();
  const rows = await new Promise<SmartNoteRecord[]>((resolve, reject) => {
    const idx = db.transaction(STORE_NOTES, 'readonly').objectStore(STORE_NOTES).index('bookId');
    const req = idx.getAll(bookId);
    req.onsuccess = () => resolve((req.result as SmartNoteRecord[]) || []);
    req.onerror = () => reject(req.error);
  });
  assertLibrarySession();
  return rows.filter(r => !r.deletedAt).sort((a, b) => b.updatedAt - a.updatedAt);
}

export function extractVocabFromNotes(notes: SmartNoteRecord[]): ExtractedVocabItem[] {
  const items: ExtractedVocabItem[] = [];
  const seen = new Set<string>();

  for (const note of notes) {
    if (isPrivateNoteRecord(note)) continue;
    const lines = (note.plainText || '').split('\n').map(l => l.trim()).filter(Boolean);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      // Pattern 1: Quick Vocab "achieve /əˈtʃiːv/ (v) — đạt được"
      const quickMatch = line.match(/^([A-Za-z][A-Za-z\s'-]{0,40})\s+(\/[^/]+\/)\s*(?:\([^)]+\))?\s*[—–-]\s*(.+)$/);
      if (quickMatch) {
        const word = quickMatch[1].trim();
        const key = word.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          items.push({
            word,
            ipa: quickMatch[2].trim(),
            meaning: quickMatch[3].trim(),
            sourceNoteId: note.id,
            pageNumber: note.pageNumber
          });
        }
        continue;
      }

      // Pattern 2: Structured Vocabulary card ("Word: ..." followed by "IPA:" and "Meaning:")
      const wordMatch = line.match(/^Word:\s*(.+)$/i);
      if (wordMatch && wordMatch[1].trim() !== '...') {
        const word = wordMatch[1].trim();
        const ipaLine = lines.slice(i + 1, i + 4).find(l => /^IPA:/i.test(l)) || '';
        const meanLine = lines.slice(i + 1, i + 6).find(l => /^Meaning:/i.test(l)) || '';
        const ipa = ipaLine.replace(/^IPA:\s*/i, '').trim();
        const meaning = meanLine.replace(/^Meaning:\s*/i, '').trim();
        const key = word.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          items.push({
            word,
            ipa: ipa === '/ ... /' ? '' : ipa,
            meaning: meaning === 'nghĩa tiếng Việt' ? '' : meaning,
            sourceNoteId: note.id,
            pageNumber: note.pageNumber
          });
        }
      }
    }
  }

  return items;
}

/**
 * Copies ONLY public Teaching Notes from sourceSession into targetSession.
 * Private Notes are NEVER automatically copied to prevent accidental disclosure.
 */
export async function copyPublicSessionNotes(
  bookId: string,
  sourceSessionId: string,
  targetSessionId: string
): Promise<number> {
  const { saveSmartNote } = await import('./notesDbService');
  const all = await listNotesForBook(bookId);
  const srcToken = `::${sourceSessionId}::teaching::`;
  const publicNotes = all.filter(n => n.id.includes(srcToken));
  for (const note of publicNotes) {
    const nextId = makeSessionNoteId({
      bookId,
      sessionId: targetSessionId,
      visibility: 'teaching',
      scope: note.scope,
      pageNumber: note.pageNumber
    });
    await saveSmartNote({
      id: nextId,
      bookId,
      scope: note.scope,
      pageNumber: note.pageNumber,
      html: note.html
    });
  }
  return publicNotes.length;
}
