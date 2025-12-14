let isPredicting = false;

module.exports = {
  get: () => isPredicting,
  set: (val) => { isPredicting = val; }
};
