// Synthetic fixtures shared by the node:test files. Not imported by the app.

export const deferred = () => {
  let resolve;
  let reject;
  const promise = new Promise((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });

  return { promise, resolve, reject };
};

// Lets every queued promise callback run.
export const settle = () => new Promise((resolve) => setImmediate(resolve));

export const makePreset = (change = {}) => ({
  id: "preset-1",
  name: "Work",
  profile: "quiet",
  lighting: [],
  batteryLimiter: null,
  bootSound: null,
  backlightTimeout: null,
  fanMode: null,
  fanManual: null,
  fanCurve: null,
  zones: [],
  keyboardEffect: null,
  lcdOverride: null,
  usbCharging: null,
  ...change,
});
