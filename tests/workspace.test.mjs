import test from 'node:test';
import assert from 'node:assert/strict';
import { isUpgrade, nextVersion } from '../scripts/version.mjs';
import { auth, user } from './session.mjs';
const {changeProgress, historyForReader, resumeBook, searchKey}=await import('../src/services/readingHistory.ts');
const {starterBooks}=await import('../src/components/library/starterLessons.ts');
const {completeBook}=await import('../src/services/bookIntegrity.ts');
const {renderBookCardHtml}=await import('../src/components/library/bookCardTemplate.ts');

test('TutorFlow release numbering and commit filtering',()=>{
  assert.equal(nextVersion('1.2.0'),'1.2.1');
  assert.equal(nextVersion('1.2.9'),'1.3.0');
  assert.equal(nextVersion('1.39.9'),'1.40.0');
  assert.equal(isUpgrade(['tests/example.mjs','docs/README.md','src/version.ts']),false);
  assert.equal(isUpgrade(['src/App.tsx','src/styles/base.css']),true);
  assert.equal(isUpgrade(['public/icon.svg']),true);
});

test('Resume, favorite and bookmarks are account scoped and independent',()=>{
  const store = new Map();
  globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
  const id=starterBooks[1].id;
  changeProgress(id,{page:4,time:10});
  changeProgress(id,{favorite:true,marks:[2,4]});
  assert.equal(resumeBook(starterBooks).id,id);
  assert.deepEqual(historyForReader()[id],{page:4,time:10,favorite:true,marks:[2,4]});
  auth.currentUser=null;
  try { assert.equal(historyForReader()[id],undefined); } finally {auth.currentUser=user;}
});
test('Built-in lessons are complete, distinct and safe to display',()=>{
  assert.equal(new Set(starterBooks.map(b=>b.id)).size,4);
  for(const book of starterBooks){
    assert.ok(book.isSample && completeBook(book));
    assert.equal(new Set(book.pages).size,6);
    assert.ok(!renderBookCardHtml(book).includes('data-action="delete"'));
  }
  assert.ok(!renderBookCardHtml({...starterBooks[0],title:'<img src=x>'}).includes('<img src=x>'));
});
test('Vietnamese library search supports accents and combined diacritics',()=>{
  assert.equal(searchKey('   LUYỆN ĐỌC '),'luyen doc');
  assert.equal(searchKey('gIáo trình'),'giao trinh');
});

test('Concurrent reader initialization and notes opening create just one session',async()=>{
  const {getOrCreateActiveSession,listSessionsForBook}=await import('../src/services/lessons/lessonDbService.ts');
  const sessions=await Promise.all([1,2,3].map(()=>getOrCreateActiveSession('parallel')));
  assert.equal(new Set(sessions.map(s=>s.id)).size,1);
  assert.equal((await listSessionsForBook('parallel')).length,1);
});

test('Audio timestamps identify the intended recording even with duplicate filenames',async()=>{
  const {mock}=await import('node:test');
  const {appState}=await import('../src/state/appState.ts');
  const audio={currentTime:0};
  let playing=false;
  mock.module('../src/components/mediaDock/mediaDockController.ts',{namedExports:{
    ensureAudioElement:()=>audio,resetAbLoopUI:()=>{},loadTrack:track=>appState.set('currentAudioTrack',track)
  }});
  mock.module('../src/components/mediaDock/mediaDockTransport.ts',{namedExports:{playLoadedTrack:()=>{playing=true;}}});
  const {handleAudioTimestampClick}=await import('../src/components/smartNotes/smartNotesAudioTs.ts');
  appState.set('currentBook',{audioTracks:[{name:'Lesson 1',id:'track-1'},{name:'Lesson 1',id:'track-2'}]});
  const target={closest:()=>({textContent:'[Lesson 1 – 01:30]',dataset:{field:'ts-track-2-90'}})};
  assert.equal(handleAudioTimestampClick(target),true);
  assert.equal(appState.get('currentAudioTrack').id,'track-2');
  assert.equal(playing,true);
  assert.equal(audio.currentTime,90);
});
