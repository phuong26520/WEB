'use strict';
module.exports={
 apps:[{
  name:'henkeo',
  cwd:__dirname,
  script:'./server.js',
  instances:1,
  exec_mode:'fork',
  autorestart:true,
  restart_delay:3000,
  min_uptime:'10s',
  max_restarts:10,
  watch:false,
  time:true,
  env:{NODE_ENV:'production'}
 }]
};
