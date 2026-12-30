// MongoDB owns the jobs. This signal only shortens the wait for an idle
// publisher connected to the same Render process.
const waiters = new Set();
let revision = 0;

function notifyOpening() {
  revision++;
  for (const wake of waiters) wake();
}

function waitForOpening(res, observed, timeoutMs) {
  if (res.destroyed) return Promise.resolve(false);
  if (observed !== revision) return Promise.resolve(true);
  return new Promise(resolve => {
    function wake() {
      waiters.delete(wake);
      res.off("close", wake);
      clearTimeout(timer);
      resolve(!res.destroyed);
    }
    const timer = setTimeout(wake, timeoutMs);
    waiters.add(wake);
    res.once("close", wake);
  });
}

module.exports = { notifyOpening, waitForOpening, revision: () => revision };
