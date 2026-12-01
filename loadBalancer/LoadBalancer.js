import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import httpProxy from 'http-proxy';
import http from 'http';
import https from 'https';
import dotenv from 'dotenv';

dotenv.config();

import ServerHealthManager from './ServerHealthManager.js';
import LoadBalancerQueue from './LoadBalancerQueue.js';
import { getClientIp, getClientOrigins } from './utils/clientInfo.js';
const GAME_PATH = /^\/(start-chess|start-minigame|games\/)/;
const isSameOrigin = (req) => {
  try {
    return !!req.headers.origin && new URL(req.headers.origin).host === (req.get('x-forwarded-host') || req.get('host'));
  } catch { return false; }
};
const skipCorsForGames = (mw) => (req, res, next) => (GAME_PATH.test(req.path) || isSameOrigin(req) ? next() : mw(req, res, next));

export { getClientOrigins };

class LoadBalancer {
  constructor(servers, options = {}) {
    const {
      healthCheckCooldownMs = 30000,
      healthCheckIntervalMs = 10000 * 10,
      maxRetries = 3,
      maxConcurrent = 200,
      port = 8080,
      rateLimitWindowMs =  15 * 60 * 1000,
      rateLimitMaxRequests = parseInt(process.env.RATE_LIMIT_MAX, 10) || 300
    } = options;

    this.healthManager = new ServerHealthManager(
      servers,
      healthCheckCooldownMs
    );

    const httpAgent = new http.Agent({
      keepAlive: true,
      maxSockets: 256,        
      maxFreeSockets: 64,        
      timeout: 65000,         
      keepAliveMsecs: 5000,   
    });
    const httpsAgent = new https.Agent({
      keepAlive: true,
      maxSockets: 256,        
      maxFreeSockets: 64,     
      timeout: 65000,         
      keepAliveMsecs: 5000,   
    });

    this.proxies = new Map();
    for (const server of servers) {
      const isHttps = server.startsWith('https://');
      const agent = isHttps ? httpsAgent : httpAgent;
      
      const proxy = httpProxy.createProxyServer({
        target: server,
        changeOrigin: true,
        ws: true,
        xfwd: true,
        proxyTimeout: 15000, 
        timeout: 15000,
        agent,
      });

      proxy.on('error', (err, _req, res) => {
        console.error(
          `[${new Date().toISOString()}] [LB] Proxy error (${server}):`,
          err.message
        );
        this.healthManager.markUnhealthy(server);

        if (!res || typeof res.status !== 'function') {
          if (res && !res.headersSent && typeof res.writeHead === 'function') {
            res.writeHead(502);
            res.end('Bad gateway');
          } else if (res && res.destroy) {
            res.destroy();
          }
        }
      });

      proxy.on('proxyRes', (proxyRes, req) => {
        // console.log(
        //   `[${new Date().toISOString()}] [LB] ${req.method} ${req.url} -> ${server} (${proxyRes.statusCode})`
        // );
        this.healthManager.markHealthy(server);
      });

      this.proxies.set(server, proxy);
    }

    this.queue = new LoadBalancerQueue(
      this.healthManager,
      this.proxies,
      maxRetries,
      20000,
      maxConcurrent
    );

    this.port = port;
    this.healthCheckIntervalMs = healthCheckIntervalMs;
    this.rateLimitWindowMs = rateLimitWindowMs;
    this.rateLimitMaxRequests = rateLimitMaxRequests;

    this.server = null;
    this.app = express();
    this.app.set('trust proxy', 1);

    const allowedOrigins = new Set(getClientOrigins());
    this.app.use(
      skipCorsForGames(cors({
        origin: (origin, callback) => {
          if (!origin || allowedOrigins.has(origin)) return callback(null, true);
          return callback(new Error('Not allowed by CORS'));
        },
        methods: 'GET,POST,PUT,DELETE,PATCH,OPTIONS',
        allowedHeaders: 'Content-Type,Authorization',
        maxAge: 86400,
        credentials: true
      }))
    );

    this.setupRequestLogger();
    this.setupRateLimiter();
    this.setupRoutes();
  }

  setupRequestLogger() {
    // Request logging is intentionally disabled on the hot path. Use the
    // structured logs in the backend services when debugging requests.
  }

  setupRateLimiter() {
    const limiter = rateLimit({
      windowMs: this.rateLimitWindowMs,
      max: this.rateLimitMaxRequests,
      keyGenerator: (req) => this.getClientIp(req),
      standardHeaders: true,
      legacyHeaders: false
    });

    this.app.use(limiter);
  }

  setupRoutes() {
    this.app.get('/health', (req, res) => {
      res.status(200).json({
        loadBalancer: 'healthy',
        backendServers: this.healthManager.getStatus(),
        activeRequests: this.queue.getActiveCount(),
        queueLength: this.queue.getQueueLength()
      });
    });

    this.app.use(async (req, res) => {
      const clientIp = this.stampClientIp(req);
      const isSocketIO = req.path.startsWith('/socket.io');

      if (isSocketIO) {
        const target = this.getStickyServer(clientIp);
        if (!target) {
          return res.status(502).json({ error: 'No healthy backend servers available' });
        }
        const proxy = this.proxies.get(target);
        return proxy.web(req, res, {}, (err) => {
          console.error(
            `[${new Date().toISOString()}] [LB] Socket.IO proxy error (${target}):`,
            err.message
          );
          this.healthManager.markUnhealthy(target);
          if (!res.headersSent) {
            res.status(502).json({ error: 'Backend unavailable' });
          } else if (res.destroy) {
            res.destroy();
          }
        });
      }

      this.queue.enqueue(req, res);
    });
  }

  getClientIp(req) {
    return getClientIp(req);
  }

  stampClientIp(req) {
    const clientIp = this.getClientIp(req);

    delete req.headers['cf-connecting-ip'];
    delete req.headers['true-client-ip'];
    delete req.headers['x-forwarded-for'];
    delete req.headers['x-client-ip'];
    delete req.headers['x-lb-secret'];

    req.headers['x-client-ip'] = clientIp;
    if (process.env.LB_SECRET) req.headers['x-lb-secret'] = process.env.LB_SECRET;
    return clientIp;
  }

  
  
  
  
  
  
  getStickyServer(clientIp) {
    const healthy = [...this.healthManager.servers].filter(
      (s) => this.healthManager.serverStatus.get(s)?.healthy !== false
    );

    if (healthy.length === 0) return null;

    let hash = 0;
    for (let i = 0; i < clientIp.length; i++) {
      hash = (hash * 31 + clientIp.charCodeAt(i)) >>> 0;
    }
    return healthy[hash % healthy.length];
  }

  startHealthChecks() {
    setInterval(async () => {
      for (const server of this.healthManager.servers) {
        const status = this.healthManager.serverStatus.get(server);

        if (!status.healthy) {
          await this.healthManager.checkServerHealth(server);

          if (this.healthManager.serverStatus.get(server).healthy) {
          //  console.log(
          //    `[${new Date().toISOString()}] Server restored: ${server}`
          //  );
            this.queue.process();
          }
        }
      }
    }, this.healthCheckIntervalMs);
  }

  start() {
    this.startHealthChecks();

    this.server = this.app.listen(this.port, () => {
      console.log(
        `[${new Date().toISOString()}] Load Balancer listening on ${this.port}`
      );
    });

    this.server.on('connection', (socket) => {
      socket.setNoDelay(true); // Disable Nagle's algorithm for lower latency
    });

    this.server.on('upgrade', (req, socket, head) => {
      const clientIp = this.stampClientIp(req);
      const target = this.getStickyServer(clientIp);

      if (!target) {
        socket.destroy();
        return;
      }

      const proxy = this.proxies.get(target);

      console.log(
        `[${new Date().toISOString()}] [LB] WS Upgrade -> ${target} (${req.url}) [client: ${clientIp}]`
      );

      proxy.ws(req, socket, head);
    });
  }
}

export default LoadBalancer;