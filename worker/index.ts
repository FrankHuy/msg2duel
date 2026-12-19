import {GET, POST} from "./rooms";

export default {
  async fetch(request:Request, env:{DB:D1Database, ASSETS:Fetcher}): Promise<Response> {
    const url = new URL(request.url);
    // Keep the app on HTTPS when a player types the bare domain. Leave local
    // development and other hosts alone, and preserve the path and query.
    if (url.protocol === "http:" && url.hostname === "msg2.hym.cc.cd") {
      url.protocol = "https:";
      return Response.redirect(url.toString(), 308);
    }
    if (url.pathname === "/" || url.pathname === "/index.html") {
      return env.ASSETS.fetch(request);
    }
    if(url.pathname !== "/api/rooms") return new Response("Not found",{status:404});
    if(request.method==="GET") return GET(request,env.DB);
    if(request.method==="POST") return POST(request,env.DB);
    return new Response("Method not allowed",{status:405,headers:{Allow:"GET, POST"}});
  }
};
