import {readFile,writeFile} from 'node:fs/promises';
import {quests,interests} from './quests.mjs';
const [html,css,js,logo,accountCss,journeyCss,themeCss]=await Promise.all(['index.html','style.css','client.js','logo.svg','account.css','journey.css','theme.css'].map(path=>readFile(new URL(path,import.meta.url),'utf8')));
const artwork=await readFile(new URL('campus-dreamscape.jpg',import.meta.url));
const logoUrl=`data:image/svg+xml;base64,${Buffer.from(logo).toString('base64')}`;
const script=js.replaceAll('src="/campus-dreamscape.jpg"',`src="data:image/jpeg;base64,${artwork.toString('base64')}"`).replaceAll('src="/logo.svg"',`src="${logoUrl}"`);
const catalog=JSON.stringify({quests:quests.map(({steps,branches,...q})=>q),interests});
await writeFile(new URL('afterclass-preview.html',import.meta.url),html.replaceAll('src="/logo.svg"',`src="${logoUrl}"`).replace('href="/logo.svg"',`href="${logoUrl}"`).replace('<link rel="stylesheet" href="/style.css">',`<style>${css}</style>`).replace('<link rel="stylesheet" href="/account.css">',`<style>${accountCss}</style>`).replace('<link rel="stylesheet" href="/journey.css">',`<style>${journeyCss}</style>`).replace('<link rel="stylesheet" href="/theme.css">',`<style>${themeCss}</style>`).replace('<script src="/client.js" type="module"></script>',`<script>window.BUNK_PREVIEW_CATALOG=${catalog};</script><script type="module">${script}</script>`));
console.log('Built afterclass-preview.html');
