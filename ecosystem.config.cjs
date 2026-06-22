module.exports = {
  apps: [
    {
      name: "global-harm-observatory",
      script: "server.js",
      instances: 1,
      autorestart: true,
      max_memory_restart: "300M",
      env: {
        NODE_ENV: "production",
        HOST: "0.0.0.0",
        PORT: 4173
      }
    }
  ]
};
