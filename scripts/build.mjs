import {build} from "esbuild";
import {readFile, writeFile, cp, mkdir, readdir, unlink} from "node:fs/promises";
import path from "node:path";
import {fileURLToPath} from "node:url";

const project = fileURLToPath(new URL("../", import.meta.url));
process.chdir(project);
const folder = "dist/assets";
await mkdir(folder,{recursive:true});
for(const file of await readdir(folder)) {
  if(/^main-[a-zA-Z0-9]+\.(css|js)$/.test(file)) await unlink(path.join(folder,file));
}
await cp("public","dist",{recursive:true});
const result=await build({
  entryPoints:["app/main.tsx"],bundle:true,minify:true,metafile:true,format:"esm",
  platform:"browser",target:["es2020","safari15"],outdir:folder,entryNames:"[name]-[hash]",
  plugins:[{name:"public-files",setup(ctx){
    ctx.onResolve({filter:/^\//},arg=>arg.kind==="url-token"?{path:arg.path,external:true}:undefined);
  }}],jsx:"automatic",define:{"process.env.NODE_ENV":'"production"'},legalComments:"inline"
});
const files=Object.keys(result.metafile.outputs);
const asset=(extension)=>{
  const file=files.find(f=>f.endsWith(extension));
  if(!file) throw Error("Missing "+extension);
  return "/"+path.basename(folder)+"/"+path.basename(file);
};
const template=await readFile("app/index.html","utf8");
await writeFile("dist/index.html",template.replace("__SCRIPT__",asset(".js")).replace("__STYLE__",asset(".css")),"utf8");
console.log("Built client assets",files);
