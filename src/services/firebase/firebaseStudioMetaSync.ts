import { collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore';
import { assertLibrarySession } from '../librarySession';
import { LessonSession, StudentProfile } from '../lessons/lessonTypes';
import { saveLessonSession } from '../lessons/lessonDbService';
import { NotesLayoutPrefs, TeachingTemplate } from '../notes/notesTypes';
import { saveCustomTemplate, saveNotesLayoutPrefs } from '../notes/notesPrefsDb';
import { auth, db, withTimeout } from './firebaseClient';
import { getVerifiedEmailLibraryId } from './firebaseLibraryPath';
import { canonicalToDocId } from './studioChunkCodec';

export async function syncStudentToCloud(student: StudentProfile): Promise<boolean> {
  assertLibrarySession();
  const libraryId = getVerifiedEmailLibraryId();
  const uid = auth.currentUser?.uid;
  if (!libraryId || !uid) return false;
  const docId = canonicalToDocId('stu', student.id);
  const ref = doc(db, 'libraries', libraryId, 'studioStudents', docId);
  const snap = await withTimeout(getDoc(ref), 15000);
  if (snap.exists()) {
    await withTimeout(updateDoc(ref, {
      ownerId: uid,
      name: student.name.slice(0, 160),
      level: (student.level || '').slice(0, 80),
      lastModified: student.createdAt,
      updatedAt: serverTimestamp()
    }), 15000);
  } else {
    await withTimeout(setDoc(ref, {
      id: docId,
      ownerId: uid,
      ownerEmail: libraryId,
      name: student.name.slice(0, 160),
      level: (student.level || '').slice(0, 80),
      lastModified: student.createdAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }), 15000);
  }
  assertLibrarySession();
  return true;
}

export async function syncSessionToCloud(session: LessonSession): Promise<boolean> {
  assertLibrarySession();
  const libraryId = getVerifiedEmailLibraryId();
  const uid = auth.currentUser?.uid;
  if (!libraryId || !uid) return false;
  const docId = canonicalToDocId('ses', session.id);
  const ref = doc(db, 'libraries', libraryId, 'studioSessions', docId);
  const snap = await withTimeout(getDoc(ref), 15000);
  if (snap.exists()) {
    await withTimeout(updateDoc(ref, {
      ownerId: uid,
      studentId: session.studentId ?? null,
      studentName: session.studentName.slice(0, 160),
      title: session.title.slice(0, 300),
      lastPage: Math.max(1, session.lastPage || 1),
      archived: Boolean(session.archived),
      isQuickSession: Boolean(session.isQuickSession),
      lastModified: session.updatedAt,
      updatedAt: serverTimestamp()
    }), 15000);
  } else {
    await withTimeout(setDoc(ref, {
      id: docId,
      ownerId: uid,
      ownerEmail: libraryId,
      bookId: session.bookId.slice(0, 128),
      studentId: session.studentId ?? null,
      studentName: session.studentName.slice(0, 160),
      title: session.title.slice(0, 300),
      lastPage: Math.max(1, session.lastPage || 1),
      archived: Boolean(session.archived),
      isQuickSession: Boolean(session.isQuickSession),
      lastModified: session.updatedAt,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    }), 15000);
  }
  assertLibrarySession();
  return true;
}

export async function pullSessionsFromCloud(bookId: string): Promise<number> {
  assertLibrarySession();
  const libraryId = getVerifiedEmailLibraryId();
  if (!libraryId) return 0;
  const col = collection(db, 'libraries', libraryId, 'studioSessions');
  const snap = await withTimeout(
    getDocs(query(col, where('ownerEmail', '==', libraryId), where('bookId', '==', bookId))),
    20000
  );
  assertLibrarySession();
  let count = 0;
  for (const d of snap.docs) {
    const data = d.data() as any;
    await saveLessonSession({
      id: data.id,
      bookId: data.bookId,
      studentId: data.studentId ?? null,
      studentName: data.studentName || 'Quick Session',
      title: data.title || 'Buổi học',
      createdAt: data.lastModified || Date.now(),
      updatedAt: data.lastModified || Date.now(),
      lastPage: data.lastPage || 1,
      archived: Boolean(data.archived),
      isQuickSession: Boolean(data.isQuickSession)
    });
    count += 1;
  }
  return count;
}

export async function syncTemplateToCloud(tpl: TeachingTemplate): Promise<boolean> {
  assertLibrarySession();
  const libraryId = getVerifiedEmailLibraryId();
  const uid = auth.currentUser?.uid;
  if (!libraryId || !uid) return false;
  const docId = canonicalToDocId('tpl', tpl.id);
  const ref = doc(db, 'libraries', libraryId, 'studioTemplates', docId);
  const snap = await withTimeout(getDoc(ref), 15000);
  const payload = {
    ownerId: uid,
    name: tpl.name.slice(0, 160),
    slashCommand: tpl.slashCommand.slice(0, 64),
    icon: (tpl.icon || 'file-text').slice(0, 64),
    html: tpl.html.slice(0, 100000),
    lastModified: tpl.updatedAt || Date.now(),
    updatedAt: serverTimestamp()
  };
  if (snap.exists()) await withTimeout(updateDoc(ref, payload), 15000);
  else await withTimeout(setDoc(ref, { id: docId, ownerEmail: libraryId, ...payload, createdAt: serverTimestamp() }), 15000);
  return true;
}

export async function syncPrefsToCloud(prefs: NotesLayoutPrefs): Promise<boolean> {
  assertLibrarySession();
  const libraryId = getVerifiedEmailLibraryId();
  const uid = auth.currentUser?.uid;
  if (!libraryId || !uid) return false;
  const ref = doc(db, 'libraries', libraryId, 'studioPrefs', 'default');
  const snap = await withTimeout(getDoc(ref), 15000);
  const prefsJson = JSON.stringify(prefs);
  if (snap.exists()) {
    await withTimeout(updateDoc(ref, { ownerId: uid, prefsJson, lastModified: Date.now(), updatedAt: serverTimestamp() }), 15000);
  } else {
    await withTimeout(setDoc(ref, { id: 'default', ownerId: uid, ownerEmail: libraryId, prefsJson, lastModified: Date.now(), createdAt: serverTimestamp(), updatedAt: serverTimestamp() }), 15000);
  }
  return true;
}

export async function pullTemplatesAndPrefsFromCloud(): Promise<void> {
  assertLibrarySession();
  const libraryId = getVerifiedEmailLibraryId();
  if (!libraryId) return;
  const tplSnap = await withTimeout(
    getDocs(query(collection(db, 'libraries', libraryId, 'studioTemplates'), where('ownerEmail', '==', libraryId))),
    15000
  );
  for (const d of tplSnap.docs) {
    const t = d.data() as any;
    await saveCustomTemplate({ id: t.id, name: t.name, slashCommand: t.slashCommand, icon: t.icon || 'file-text', html: t.html || '' });
  }
  const prefSnap = await withTimeout(getDoc(doc(db, 'libraries', libraryId, 'studioPrefs', 'default')), 15000);
  if (prefSnap.exists()) {
    const data = prefSnap.data() as { prefsJson?: string };
    if (data.prefsJson) {
      try { await saveNotesLayoutPrefs(JSON.parse(data.prefsJson)); } catch {}
    }
  }
}
