import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const curriculum=JSON.parse(await readFile(new URL('../frontend/curriculum.json',import.meta.url),'utf8'));
const ids=new Set();
for(const lesson of curriculum.lessons){
  assert(!ids.has(lesson.id),`Duplicate: ${lesson.id}`);ids.add(lesson.id);
  assert(['en','ja'].includes(lesson.language));
  for(const key of ['goal','scene','question','simple','sample','chinese','transfer','feedback'])assert(lesson[key]?.trim(),`${lesson.id}: ${key}`);
  assert(lesson.choices[lesson.correct]);assert.equal(lesson.choices.length,3);assert(lesson.followups.length>=3);assert(lesson.vocab.length>=2);
  assert(lesson.grammar.rule && lesson.grammar.example && lesson.culture.insight && lesson.culture.action);
}
assert.equal(curriculum.lessons.filter(l=>l.language==='en' && l.series!=='mock').length,89);
const mocks=curriculum.lessons.filter(l=>l.series==='mock');
assert(mocks.length>=14);
for(const lesson of mocks) {
  assert.equal(lesson.language,'en');
  assert.equal(new Set(lesson.choices).size,3);
  assert.equal(new Set(lesson.followups).size,lesson.followups.length);
  assert(/\?|walk me through/i.test(lesson.scene));
}
assert.equal(new Set(mocks.map(l=>l.scene)).size,mocks.length);
assert.equal(curriculum.lessons.filter(l=>l.language==='ja').length,89);
console.log(`Curriculum checked: ${ids.size} complete, unique scenarios.`);
