const { createApp } = require("./src/app");

const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";

const server = createApp();

server.listen(port, host, () => {
  console.log(`Global Harm Observatory MVP running at http://${host}:${port}`);
});

process.on("SIGINT", () => {
  server.close(() => process.exit(0));
});
