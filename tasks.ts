export type TaskCounts = Map<string,{open:number; done:number}>;
/** Only inspect Markdown task lines, never persist their text. Ignore fenced code. */
export function snapshotTasks(text:string):TaskCounts {
  const out:TaskCounts=new Map(); let fence:{char:string;length:number}|null=null;
  const lines=text.split(/\r?\n/); let start=0;
  if(lines[0]?.replace(/^\uFEFF/,'').trim()==='---'){const end=lines.findIndex((l,i)=>i>0&&/^(---|\.\.\.)$/.test(l.trim()));if(end>0)start=end+1;}
  for(const line of lines.slice(start)) {
    const stripped=line.replace(/^\s*(?:>\s*)+/, '');
    const f=stripped.match(/^\s*(`{3,}|~{3,})(.*)$/);
    if(f) { if(!fence) fence={char:f[1][0],length:f[1].length}; else if(f[1][0]===fence.char && f[1].length>=fence.length && !f[2].trim()) fence=null; continue; }
    if(fence) continue;
    const m=stripped.match(/^\s*(?:[-+*]|\d+[.)])\s+\[([ xX])\](?:\s+(.*)|\s*)$/);
    if(!m) continue;
    const key=(m[2]??'').trim().replace(/\s+/g,' '); const c=out.get(key)??{open:0,done:0};
    if(m[1]===' ') c.open++; else c.done++; out.set(key,c);
  } return out;
}
export function completedTasks(before:TaskCounts, after:TaskCounts):number {
  let n=0; for(const [key,b] of before) {const a=after.get(key); if(a) n+=Math.max(0,Math.min(b.open-a.open,a.done-b.done));} return n;
}
