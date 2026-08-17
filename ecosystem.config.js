/**
 * PM2 process definition.
 *
 *   pm2 start ecosystem.config.js && pm2 save
 *
 * Points straight at Next's binary rather than `npm start`: npm would sit in the middle as
 * a parent process, so PM2 restarts would leave the real server orphaned on the port.
 *
 * Uploads are written into public/images/products/ at runtime, so this must stay a single
 * instance on a persistent filesystem — do not switch to cluster mode without moving
 * uploads to object storage first.
 */
const path = require('path');

module.exports = {
  apps: [
    {
      name: 'aura',
      script: path.join(__dirname, 'node_modules', 'next', 'dist', 'bin', 'next'),
      // -H 0.0.0.0 binds every interface, not just loopback, so phones and other machines
      // on the same network can reach it. See the LAN testing note in the README.
      args: 'start -H 0.0.0.0 -p 3100',
      cwd: __dirname,
      interpreter: 'node',
      exec_mode: 'fork',
      instances: 1,
      autorestart: true,
      watch: false,
      max_restarts: 10,
      min_uptime: '20s',
      // A restart loop should stop rather than spin: 4s, then give up after max_restarts.
      restart_delay: 4000,
      max_memory_restart: '600M',
      env: {
        NODE_ENV: 'production',
        PORT: '3100',
      },
      out_file: path.join(__dirname, 'logs', 'aura-out.log'),
      error_file: path.join(__dirname, 'logs', 'aura-error.log'),
      merge_logs: true,
      time: true,
    },
  ],
};
