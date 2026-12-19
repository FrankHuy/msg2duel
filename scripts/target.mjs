import {execFileSync} from "node:child_process";
import {readFile,writeFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";

// Wrangler stores login details outside the repository. Only the selected database
// ID is added to the ignored deployment config, never a token or a user password.
const config=JSON.parse(await readFile("wrangler.jsonc","utf8"));
const binding=config.d1_databases.find(item=>item.binding==="DB");
const cli=fileURLToPath(new URL("../node_modules/wrangler/bin/wrangler.js",import.meta.url));
const result=execFileSync(process.execPath,[cli,"d1","list","--json"],{
  env:{...process.env,WRANGLER_HIDE_BANNER:"true"},encoding:"utf8",stdio:["ignore","pipe","inherit"]
});
const dbs=JSON.parse(result).filter(db=>db.name===binding.database_name);
if(dbs.length!==1 || !dbs[0].uuid) throw Error("找不到唯一的 D1 数据库 "+binding.database_name+"，请确认当前账号和数据库名。");
binding.database_id=dbs[0].uuid;
await writeFile("wrangler.local.json",JSON.stringify(config,null,2)+"\n","utf8");
console.log("Cloudflare D1 binding configured for",binding.database_name);
