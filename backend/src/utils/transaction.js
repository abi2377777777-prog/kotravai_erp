const mongoose = require('mongoose');

/**
 * Runs an async callback inside a single ACID MongoDB transaction session.
 * When running against a local standalone mongod in development (not a replica set),
 * falls back to executing without a transaction session so local demos still work.
 */
async function runInTransaction(workFn) {
  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      result = await workFn(session);
    });
    return result;
  } catch (err) {
    const isStandaloneError =
      err?.code === 20 ||
      /replica set|Transaction numbers are only allowed/i.test(err?.message || '');
    if (isStandaloneError) {
      return workFn(null);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

module.exports = { runInTransaction };
