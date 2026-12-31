import type { Book } from '../../types';
import { escapeHtml } from '../../services/notes/notesSanitizer';

const lessons = [
  ['Everyday English','A1','textbook','#195b54','#9bd9b6','#ffd687','Morning routines',
    'What time do you wake up?', 'wake up • have breakfast • leave home','I wake up at seven.','She wakes up at seven.',
    'I ____ breakfast at home. (have / has)','My brother ____ at six. (wake / wakes)','have  •  wakes','Describe your morning in three sentences.'],
  ['Travel Stories','A2','textbook','#245886','#a3d9ef','#fcbd65','A weekend away',
    'Where did you go last weekend?', 'trip • ticket • return • station','I went to the beach by train.','It took two hours to get there.',
    'We ____ to Hanoi in May. (go / went)','I ____ a ticket yesterday. (buy / bought)','went  •  bought','Tell a partner about a short trip.'],
  ['Grammar Lab','B1','exercise','#84442e','#ffc9a1','#f27447','Talking about experiences',
    'Have you ever climbed a mountain?', 'ever • never • already • yet','I have visited Japan twice.','I visited Tokyo in April.',
    'I ____ it last night. (saw / have seen)','She has ____ arrived. (just / yet)','saw  •  just','Ask three questions using “Have you ever…?”'],
  ['Speaking Club','B2','reference','#50467b','#c9c4f7','#ffd78c','Sharing a point of view',
    'Should cities have more green spaces?', 'in my view • however • as a result','I agree to some extent.','That depends on the cost.',
    'Give one reason to support the idea.','Now give a counterargument.','Cleaner air  •  higher maintenance costs','Present both sides in a one-minute talk.']
];

function artwork(index:number) {
  return [
    '<path d="M0 420Q150 280 380 460T740 330V910H0" fill="#488e78"/><path d="M0 335Q90 360 375 505L710 375V910H0"/><path d="M178 720Q518 590 380 550T397 495Q278 515 389 567T18 720" fill="#ffe5ad"/><path d="M475 480v-88h105v88" fill="ivory"/><path d="M446 394l80-85 84 85" fill="#de7052"/><path d="M519 480v-60h20v60"/>',
    '<path d="M0 360Q130 400 269 356T700 349V930H0" fill="#459ac1"/><path d="M0 470Q150 390 363 475T700 455V940H0"/><path d="M183 407h266l-41 52H211z" fill="#ec7853"/><path fill="#fffbe8" d="M305 390V135L176 390zm18-10V203l106 177z"/><path d="M47 529h235m-47 55h250" stroke="#78c4d6" stroke-width="8"/>',
    '<path d="M0 635V298h188v145h185v-83h230v290"/><path d="M140 525V215a111 111 0 01222 0v310" fill="#fff1cb"/><path d="M210 525V260a77 77 0 01154 0v265"/><path d="M279 610V505h68v-65h68v-65h68v-65h68v-65h70v365" fill="#e56d46"/><circle cx="409" cy="366" r="45" fill="#ffedb9"/>',
    '<path d="M0 355Q167 246 370 420T690 426V930H0" fill="#9589cf"/><path d="M0 454Q214 606 660 325V930H0"/><path d="M115 206h223q28 0 28 28v91q0 24-28 24H217l-55 50v-50h-47q-25 0-25-24v-91q0-28 25-28" fill="#fff7dc"/><path d="M336 319h144q27 0 27 27v74q0 25-27 25h-17v36l-51-36h-76q-23 0-23-25v-74q0-27 23-27" fill="#ed845d"/><circle cx="160" cy="277" r="13"/><circle cx="224" cy="277" r="13"/><circle cx="288" cy="277" r="13"/>'
  ][index];
}

function image(content:string) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="848" font-family="Arial,sans-serif">${content}</svg>`
  );
}

export const starterBooks: Book[] = lessons.map(([title,level,category,ink,sky,sun,unit,ask,vocab,a,b,q1,q2,key,task],i) => {
  const cover = image(`<rect width="600" height="848" fill="${sky}"/>
    <circle cx="449" cy="162" r="99" fill="${sun}"/><g fill="${ink}">${artwork(i)}</g>
    <rect y="600" width="600" height="248" fill="${ink}"/>
    <text x="46" y="84" font-weight="700" font-size="36" fill="${ink}">${level}</text>
    <text x="44" y="700" font-weight="700" font-size="54" fill="white">${title}</text>
    <text x="46" y="767" fill="white" font-size="27">${unit}</text>`);
  const pages = [cover, ...[
    ['Warm up', ask, 'Key words', vocab],
    ['Language focus',a,b,'Read both examples aloud.'],
    ['Practice',q1,q2,'Explain your answers.'],
    ['Check your work',key,'Try again with your own examples.'],
    ['Over to you',task,'What did you learn today?']
  ].map(([heading,...lines],n) => image(`<rect width="600" height="848" fill="#fffdf6"/>
    <path fill="${sky}" d="M0 0h600v120H0z"/><g fill="${ink}">
    <text x="36" y="73" font-size="24">${title}    /    ${level}</text>
    <text x="36" y="219" font-size="43" font-weight="bold">${heading}</text>
    ${lines.map((s,j)=>`<text x="36" y="${307+j*131}" font-size="24" ${s.length>40?'textLength="524" lengthAdjust="spacingAndGlyphs"':''}>${escapeHtml(s)}</text>
    <path stroke="${sky}" stroke-width="2" d="M36 ${351+j*131}h528"/>`).join('')}
    <text x="36" y="803" font-size="20">TutorFlipbook    /    ${n+2}</text></g>`))];
  return {id:'tf-lesson-v1-'+i,title,category,color:ink,pages,totalPages:pages.length,
    createdAt:'2026-01-01',isSample:true,fullContent:true,coverImage:cover};
});
