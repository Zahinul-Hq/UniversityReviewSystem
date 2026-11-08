import { createApp } from "./app.js";
import { config } from "./config.js";

process.loadEnvFile("./.env");

const app = createApp();
const PORT = config.api.port;

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});
