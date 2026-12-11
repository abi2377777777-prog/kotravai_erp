const http = require('http');
const env = require('./config/env');
const { connectDB } = require('./config/db');
const { createApp } = require('./app');
const { initSocket } = require('./sockets/socketService');
const UserAccount = require('./models/UserAccount');
const Customer = require('./models/Customer');

async function ensureSuperAdmin() {
  const existing = await UserAccount.findOne({ role: 'super_admin' });
  if (!existing) {
    const passwordHash = await UserAccount.hashPassword(env.superAdmin.password);
    await UserAccount.create({
      role: 'super_admin',
      clusterId: null,
      unitName: env.superAdmin.name,
      unitNameTa: 'கொற்றவை முதன்மை நிர்வாகி',
      email: env.superAdmin.email.toLowerCase(),
      passwordHash,
      preferredLanguage: 'en',
    });
  }
}

/**
 * Non-destructively migrates any legacy Customer accounts that still hold
 * customerCode so email-based login works seamlessly without duplicate-null errors.
 */
async function migrateLegacyCustomers() {
  try {
    await Customer.collection.dropIndex('customerCode_1');
  } catch {
    // Ignore when index does not exist
  }
  await Customer.updateMany({ customerCode: { $exists: true } }, { $unset: { customerCode: '' } });
}

async function startServer() {
  await connectDB();
  await ensureSuperAdmin();
  await migrateLegacyCustomers();

  const app = createApp();
  const server = http.createServer(app);
  initSocket(server);

  server.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`Kottravai ERP server listening on port ${env.port} (${env.nodeEnv})`);
  });

  return server;
}

if (require.main === module) {
  startServer().catch((err) => {
    // eslint-disable-next-line no-console
    console.error('Failed to start Kottravai ERP server:', err);
    process.exit(1);
  });
}

module.exports = { startServer, ensureSuperAdmin, migrateLegacyCustomers };
