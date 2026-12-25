import {Aedes} from 'aedes';import {WebSocketServer,createWebSocketStream} from 'ws';import http from 'http';
for(const port of [9201,9202]){const a=await Aedes.createBroker();const s=http.createServer();new WebSocketServer({server:s}).on('connection',(w,r)=>a.handle(createWebSocketStream(w),r));s.listen(port,'127.0.0.1');}
console.log('up');
