import dotenv from "dotenv";
dotenv.config();

export const serverslist = (process.env.SERVERLIST || 'http://localhost:3001')
  .split(',')
  .map((server) => server.trim().replace(/\/+$/, ''))
  .filter(Boolean);
