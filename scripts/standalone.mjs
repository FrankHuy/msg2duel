import {build} from "esbuild";
import {readFile, writeFile, mkdir} from "node:fs/promises";
import path from "node:path";

const output=path.resolve(process.argv[2] ?? "outputs/梦三国2-单机预览.html");
const onlineUrl=process.argv[3] ?? "";
if(onlineUrl && !/^https:\/\/[.a-z0-9-]+\/?$/.test(onlineUrl)) throw Error("Invalid online URL");
const {outputFiles}=await build({
  stdin:{
    contents:'import {createRoot} from "react-dom/client";import Lobby from "./app/lobby";import {localTransport} from "./scripts/offline-store";'+
      'createRoot(document.getElementById("root")).render(<Lobby connection={localTransport('+JSON.stringify(onlineUrl)+')}/>);',
    loader:"tsx",resolveDir:process.cwd()
  },
  platform:"browser",bundle:true,write:false,format:"iife",minify:true,legalComments:"inline",
  jsx:"automatic",target:["es2020","safari15"],define:{"process.env.NODE_ENV":'"production"'}
});
const js=outputFiles[0].text.replace(/<\/script/ig,"<\\/script");
let css=(await Promise.all(["base","panels","responsive","modes"].map(name=>readFile("app/"+name+".css","utf8")))).join("\n");
const assets={"favicon.svg":"image/svg+xml","mashan.woff2":"font/woff2","generals.webp":"image/webp","moonlit-fortress.webp":"image/webp"};
const data={};
for(const [name,type] of Object.entries(assets)) {
  data[name]="data:"+type+";base64,"+(await readFile("public/"+name)).toString("base64");
  css=css.replaceAll('url("/'+name+'")','url("'+data[name]+'")');
}
const license=await readFile("public/mashan-OFL.txt","utf8");
const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'+
 '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="format-detection" content="telephone=no">'+
 '<meta name="theme-color" content="#0b111a"><title>梦三国2 · 约战大厅（单机预览）</title>'+
 '<link rel="icon" href="'+data["favicon.svg"]+'"><style>'+css+'\n/* '+license+' */</style>'+
 '</head><body><div id="root"></div><noscript>请用启用了 JavaScript 的浏览器打开单机预览。</noscript><script>'+js+'</script></body></html>';
await mkdir(path.dirname(output),{recursive:true});
await writeFile(output,html,"utf8");
console.log("Standalone file built",output,Buffer.byteLength(html));
