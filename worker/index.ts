import {GET, POST} from "./rooms";

export default {
  async fetch(request:Request, env:{DB:D1Database}): Promise<Response> {
    const url = new URL(request.url);
    if(url.pathname !== "/api/rooms") return new Response("Not found",{status:404});
    if(request.method==="GET") return GET(request,env.DB);
    if(request.method==="POST") return POST(request,env.DB);
    return new Response("Method not allowed",{status:405,headers:{Allow:"GET, POST"}});
  }
};
