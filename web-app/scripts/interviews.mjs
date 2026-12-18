import {readdir, readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

import {candidates} from '../frontend/logs.js';
export {candidates};

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [, ,dir,since=''] = process.argv;
  if (!dir) throw Error('請指定逐字稿資料夾，可另加起始日期 YYYY-MM-DD');
  const files = (await readdir(dir)).filter(f=>/^\d{4}-\d{2}-\d{2}_\d{6}\.txt$/i.test(f) && f>=since).sort();
  const seen = new Set();
  let total = 0;
  console.log('私人候選清單，可能含姓名或誤聽，請逐題確認並匿名改寫。');
  for (const file of files) {
    const {segments,rows} = candidates(await readFile(join(dir,file),'utf8'),seen);
    total += segments;
    console.log(`\n${file}  ${rows.length} 候選 / ${segments} 片段`);
    for (const row of rows) console.log(`[${row.time}] ${row.question}`);
  }
  console.log(`${files.length} 份逐字稿，${total} 片段，${seen.size} 道候選`);
}
