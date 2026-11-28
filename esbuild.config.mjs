import esbuild from 'esbuild';
const production = process.argv.includes('production');
const options = {entryPoints:['main.ts'], bundle:true, external:['obsidian'], format:'cjs', platform:'browser', target:'es2020', outfile:'main.js', sourcemap:production?false:'inline', minify:production, logLevel:'info'};
if (production) await esbuild.build(options); else {const ctx = await esbuild.context(options); await ctx.watch();}
