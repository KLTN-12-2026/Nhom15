require('dotenv').config();
const connectDB = require('./config/db');
const app = require('./app');
const PORT = process.env.PORT || 5000;

async function startServer() {
  await connectDB();
  const stopReminders = require('./services/operations').start();
  const server = app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));
  server.on('close', stopReminders);
  return server;
}
if (require.main === module) {
  startServer().catch(error => {
    console.error('Không thể khởi động máy chủ:', error.name);
    process.exitCode = 1;
  });
}
module.exports = { app, startServer };
