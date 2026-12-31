import 'fake-indexeddb/auto';
import { mock } from 'node:test';
import { initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

// Isolated project and a hard-coded loopback endpoint. Never import production config.
export const user = {uid: 'alice', email: 'alice@example.test', emailVerified: true};
export const auth = {currentUser: user};
export const db = getFirestore(initializeApp({projectId: 'demo-tutorflipbook'}));
connectFirestoreEmulator(db, '127.0.0.1', 18080, {
  mockUserToken: {sub: user.uid, email: user.email, email_verified: true}
});
mock.module('../src/services/firebase/firebaseClient.ts', {
  namedExports: {auth, db, withTimeout: p => p, googleProvider: null}
});

globalThis.window = globalThis;
globalThis.document = {getElementById: () => null};
const { bindLibrarySession } = await import('../src/services/librarySession.ts');
bindLibrarySession();

export function sample(id = 'book1') {
  return {id, title: 'QA', category: 'exercise', color: 'emerald', createdAt: '2026-01-01',
    totalPages: 6, pages: ['one','two','three','four','five','six'], fullContent: true,
    coverImage: 'small', lastModified: 10,
    audioTracks: [{id: 'first', name: 'one.mp3', url: 'data:audio/mpeg;base64,AAAA'}]};
}
