import { TeachingTemplate } from './notesTypes';

export const BUILT_IN_TEMPLATES: TeachingTemplate[] = [
  {
    id: 'tpl-vocab',
    name: 'Vocabulary',
    slashCommand: '/vocab',
    icon: 'book-open',
    isBuiltIn: true,
    html: `
<div class="sn-tpl-card" data-template-id="tpl-vocab">
  <div class="sn-tpl-title" style="color: #2563EB; font-weight: 700;">VOCABULARY</div>
  <div><strong>Word:</strong> <span class="sn-field" data-field="word">...</span></div>
  <div><strong>IPA:</strong> <span class="sn-field" data-field="ipa">/ ... /</span></div>
  <div><strong>Part of speech:</strong> <span class="sn-field" data-field="pos">(n/v/adj)</span></div>
  <div><strong>Meaning:</strong> <span class="sn-field" data-field="meaning">nghĩa tiếng Việt</span></div>
  <div><strong>Example:</strong> <span class="sn-field" data-field="example">...</span></div>
  <details class="sn-optional" data-optional="true">
    <summary class="sn-optional-toggle">Synonyms &amp; Collocations</summary>
    <div><strong>Synonyms:</strong> <span class="sn-field" data-field="synonyms">...</span></div>
    <div><strong>Collocations:</strong> <span class="sn-field" data-field="collocations">...</span></div>
  </details>
</div><div><br></div>`
  },
  {
    id: 'tpl-qvocab',
    name: 'Quick Vocab',
    slashCommand: '/qvocab',
    icon: 'zap',
    isBuiltIn: true,
    html: `<div><span style="color: #2563EB; font-weight: 700;" class="sn-field" data-field="word">Word</span> <span style="color: #475569;" class="sn-field" data-field="ipa">/IPA/</span> <span style="color: #7C3AED;" class="sn-field" data-field="pos">(pos)</span> — <span class="sn-field" data-field="meaning">nghĩa tiếng Việt</span></div>`
  },
  {
    id: 'tpl-grammar',
    name: 'Grammar',
    slashCommand: '/grammar',
    icon: 'sparkles',
    isBuiltIn: true,
    html: `
<div class="sn-tpl-card" data-template-id="tpl-grammar">
  <div class="sn-tpl-title" style="color: #7C3AED; font-weight: 700;">GRAMMAR</div>
  <div><strong>Structure:</strong> <span class="sn-field" data-field="structure">S + ...</span></div>
  <div><strong>Usage:</strong> <span class="sn-field" data-field="usage">...</span></div>
  <div><strong>Example:</strong> <span class="sn-field" data-field="example">...</span></div>
  <details class="sn-optional" data-optional="true" open>
    <summary class="sn-optional-toggle">Common mistakes</summary>
    <div><span style="color: #DC2626;">✗</span> <span class="sn-field" data-field="mistakes">...</span></div>
  </details>
</div><div><br></div>`
  },
  {
    id: 'tpl-fix',
    name: 'Error Fix',
    slashCommand: '/fix',
    icon: 'check-circle-2',
    isBuiltIn: true,
    html: `
<div class="sn-tpl-card" data-template-id="tpl-fix">
  <div class="sn-tpl-title" style="color: #DC2626; font-weight: 700;">ERROR CORRECTION</div>
  <div><span style="color: #DC2626; font-weight: 700;">✗ Incorrect:</span> <span class="sn-field" data-field="incorrect">...</span></div>
  <div><span style="color: #059669; font-weight: 700;">✓ Correct:</span> <span class="sn-field" data-field="correct">...</span></div>
  <div><strong>Explanation:</strong> <span class="sn-field" data-field="explanation">...</span></div>
</div><div><br></div>`
  },
  {
    id: 'tpl-speak',
    name: 'Speaking',
    slashCommand: '/speak',
    icon: 'volume-2',
    isBuiltIn: true,
    html: `
<div class="sn-tpl-card" data-template-id="tpl-speak">
  <div class="sn-tpl-title" style="color: #0F766E; font-weight: 700;">SPEAKING FEEDBACK</div>
  <div><strong>Student's answer:</strong> <span class="sn-field" data-field="student">...</span></div>
  <div><span style="color: #059669; font-weight: 700;">Improved answer:</span> <span class="sn-field" data-field="improved">...</span></div>
  <div><strong>Vocabulary:</strong> <span class="sn-field" data-field="vocab">...</span></div>
  <div><strong>Pronunciation:</strong> <span class="sn-field" data-field="pronunciation">...</span></div>
  <div><strong>Feedback:</strong> <span class="sn-field" data-field="feedback">...</span></div>
</div><div><br></div>`
  },
  {
    id: 'tpl-hw',
    name: 'Homework',
    slashCommand: '/hw',
    icon: 'notebook-pen',
    isBuiltIn: true,
    html: `
<div class="sn-tpl-card" data-template-id="tpl-hw">
  <div class="sn-tpl-title" style="color: #EA580C; font-weight: 700;">HOMEWORK</div>
  <div class="sn-check-row"><input type="checkbox" class="sn-checkbox"> <strong>Vocabulary:</strong> <span class="sn-field" data-field="hw-vocab">...</span></div>
  <div class="sn-check-row"><input type="checkbox" class="sn-checkbox"> <strong>Grammar:</strong> <span class="sn-field" data-field="hw-grammar">...</span></div>
  <div class="sn-check-row"><input type="checkbox" class="sn-checkbox"> <strong>Listening:</strong> <span class="sn-field" data-field="hw-listening">...</span></div>
  <div class="sn-check-row"><input type="checkbox" class="sn-checkbox"> <strong>Speaking:</strong> <span class="sn-field" data-field="hw-speaking">...</span></div>
  <div class="sn-check-row"><input type="checkbox" class="sn-checkbox"> <strong>Deadline:</strong> <span class="sn-field" data-field="hw-deadline">...</span></div>
</div><div><br></div>`
  },
  {
    id: 'tpl-summary',
    name: 'Summary',
    slashCommand: '/summary',
    icon: 'file-text',
    isBuiltIn: true,
    html: `
<div class="sn-tpl-card" data-template-id="tpl-summary">
  <div class="sn-tpl-title" style="color: #172033; font-weight: 700;">LESSON SUMMARY</div>
  <div><strong>Topic:</strong> <span class="sn-field" data-field="topic">...</span></div>
  <div><strong>New vocabulary:</strong> <span class="sn-field" data-field="vocab">...</span></div>
  <div><strong>Grammar:</strong> <span class="sn-field" data-field="grammar">...</span></div>
  <div><strong>Common mistakes:</strong> <span class="sn-field" data-field="mistakes">...</span></div>
  <div><strong>Homework:</strong> <span class="sn-field" data-field="homework">...</span></div>
  <div><strong>Next lesson:</strong> <span class="sn-field" data-field="next">...</span></div>
</div><div><br></div>`
  }
];
