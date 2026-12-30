'use strict';

// listhen imports node-forge when it loads but only calls it for `nuxt dev --https`, which this project does not
// use. The stub keeps the import working and fails with a clear message if that ever changes.
module.exports = new Proxy(
  {},
  {
    get(_target, property) {
      if (typeof property === 'symbol' || property === '__esModule' || property === 'then') return undefined;
      throw new Error(
        `node-forge is replaced by tools/stubs/node-forge (tried to read "${property}"). ` +
          'To use the HTTPS dev server, remove the listhen>node-forge override from pnpm-workspace.yaml.',
      );
    },
  },
);
