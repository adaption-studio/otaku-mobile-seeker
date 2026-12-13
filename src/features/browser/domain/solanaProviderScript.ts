/**
 * Solana Provider & Official Wallet Standard (`@wallet-standard/base`) Script
 * injected into WebView pages before content loads.
 *
 * Security & Architecture:
 * 1. Anti-Clickjacking: refuses injection inside iframes (`window !== window.top`).
 * 2. Official Wallet Standard Registration (`wallet-standard:register-wallet` +
 *    `wallet-standard:app-ready`) exposing `standard:connect`, `standard:disconnect`,
 *    `standard:events`, `solana:signIn` (SIWS), `solana:signMessage`,
 *    `solana:signTransaction`, and `solana:signAndSendTransaction`.
 * 3. Legacy `window.solana` compatibility (`connect`, `disconnect`, `signIn`,
 *    `signTransaction`, `signAllTransactions`, `signAndSendTransaction`, `signMessage`).
 * 4. Secure RPC Bridge: all requests pass through `window.ReactNativeWebView.postMessage`
 *    where the native host enforces origin provenance from `event.nativeEvent.url`.
 */

export const SOLANA_PROVIDER_SCRIPT = `
(function() {
  if (window !== window.top) {
    return;
  }

  if (window.solana && window.solana.isOtaku) {
    return;
  }

  var OTAKU_ICON_DATA_URI =
    'data:image/svg+xml;base64,' +
    btoa(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">' +
        '<rect width="64" height="64" rx="16" fill="#FF383C"/>' +
        '<circle cx="32" cy="32" r="14" stroke="#FFFFFF" stroke-width="6"/>' +
      '</svg>'
    );

  var SUPPORTED_CHAINS = ['solana:mainnet', 'solana:devnet', 'solana:testnet'];
  var SUPPORTED_FEATURES = [
    'standard:connect',
    'standard:disconnect',
    'standard:events',
    'solana:signIn',
    'solana:signMessage',
    'solana:signTransaction',
    'solana:signAndSendTransaction'
  ];

  var pendingRequests = {};
  var requestIdCounter = 0;
  var eventListeners = {
    connect: [],
    disconnect: [],
    accountChanged: []
  };
  var standardChangeListeners = [];
  var activeStandardAccount = null;

  var BASE58_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

  function fromBase58(str) {
    if (!str) {
      return new Uint8Array(0);
    }
    var bytes = [0];
    for (var i = 0; i < str.length; i++) {
      var value = BASE58_ALPHABET.indexOf(str[i]);
      if (value === -1) {
        throw new Error('Invalid base58 string');
      }
      var carry = value;
      for (var j = 0; j < bytes.length; j++) {
        carry += bytes[j] * 58;
        bytes[j] = carry & 0xff;
        carry >>= 8;
      }
      while (carry > 0) {
        bytes.push(carry & 0xff);
        carry >>= 8;
      }
    }
    for (var k = 0; k < str.length && str[k] === '1'; k++) {
      bytes.push(0);
    }
    return new Uint8Array(bytes.reverse());
  }

  function toBase64(bytes) {
    var binary = '';
    for (var i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  function fromBase64(b64) {
    if (!b64) {
      return new Uint8Array(0);
    }
    var bin = atob(b64);
    var out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }

  function extractFirstSignatureFromWireTx(wireBytes) {
    if (!wireBytes || wireBytes.length < 65) {
      return new Uint8Array(64);
    }
    var offset = 0;
    var sigCount = 0;
    var shift = 0;
    while (offset < wireBytes.length) {
      var byte = wireBytes[offset++];
      sigCount |= (byte & 0x7f) << shift;
      if ((byte & 0x80) === 0) break;
      shift += 7;
    }
    if (sigCount < 1 || offset + 64 > wireBytes.length) {
      return new Uint8Array(64);
    }
    return wireBytes.slice(offset, offset + 64);
  }

  function toPublicKey(base58) {
    return {
      toBase58: function() { return base58; },
      toString: function() { return base58; },
      toBytes: function() { return fromBase58(base58); },
      toBuffer: function() { return fromBase58(base58); },
      equals: function(other) {
        var value = other && other.toBase58 ? other.toBase58() : other;
        return value === base58;
      }
    };
  }

  function makeStandardAccount(addressBase58) {
    return Object.freeze({
      address: addressBase58,
      publicKey: fromBase58(addressBase58),
      chains: SUPPORTED_CHAINS,
      features: SUPPORTED_FEATURES
    });
  }

  function emitStandardChange(props) {
    for (var i = 0; i < standardChangeListeners.length; i++) {
      try {
        standardChangeListeners[i](props);
      } catch (err) {
        console.error('[OtakuStandardWallet] Change listener error:', err);
      }
    }
  }

  function setConnectedAccount(addressBase58) {
    var pubKey = toPublicKey(addressBase58);
    provider.isConnected = true;
    provider.publicKey = pubKey;
    activeStandardAccount = makeStandardAccount(addressBase58);
    emitEvent('connect', pubKey);
    emitStandardChange({ accounts: [activeStandardAccount] });
    return { pubKey: pubKey, standardAccount: activeStandardAccount };
  }

  function serializeTransaction(transaction) {
    if (!transaction) {
      return null;
    }
    if (typeof transaction.serialize === 'function') {
      return toBase64(new Uint8Array(transaction.serialize({ requireAllSignatures: false, verifySignatures: false })));
    }
    if (transaction instanceof Uint8Array) {
      return toBase64(transaction);
    }
    if (Array.isArray(transaction)) {
      return toBase64(new Uint8Array(transaction));
    }
    return transaction;
  }

  function emitEvent(event, data) {
    var listeners = eventListeners[event] || [];
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i](data);
      } catch (err) {
        console.error('[OtakuProvider] Event listener error:', err);
      }
    }
  }

  function send(method, params, extra) {
    return new Promise(function(resolve, reject) {
      var id = ++requestIdCounter;
      pendingRequests[id] = Object.assign({ resolve: resolve, reject: reject }, extra || {});
      window.ReactNativeWebView.postMessage(JSON.stringify({
        type: 'SOLANA_RPC_REQUEST',
        id: id,
        method: method,
        params: params
      }));
    });
  }

  var provider = {
    isPhantom: true,
    isOtaku: true,
    isConnected: false,
    publicKey: null,

    connect: function(options) {
      return send('connect', options || {});
    },

    disconnect: function() {
      return send('disconnect', {});
    },

    signIn: function(input) {
      return send('signIn', { signInInput: input || {} });
    },

    signTransaction: function(transaction) {
      return send(
        'signTransaction',
        { transaction: serializeTransaction(transaction) },
        { transaction: transaction, rawMode: false }
      );
    },

    signAllTransactions: function(transactions) {
      return send(
        'signAllTransactions',
        { transactions: (transactions || []).map(serializeTransaction) },
        { transactions: transactions, rawMode: false }
      );
    },

    signAndSendTransaction: function(transaction, options) {
      return send(
        'signAndSendTransaction',
        { transaction: serializeTransaction(transaction), options: options },
        { transaction: transaction }
      );
    },

    signMessage: function(message, display) {
      var messagePayload = typeof message === 'string' ? message : Array.from(new Uint8Array(message));
      return send('signMessage', { message: messagePayload, display: display || 'utf8' });
    },

    request: function(args) {
      if (!args || !args.method) {
        return Promise.reject(new Error('Invalid RPC request arguments'));
      }
      if (typeof provider[args.method] === 'function') {
        return provider[args.method](args.params);
      }
      return Promise.reject(new Error('Method ' + args.method + ' is not supported'));
    },

    on: function(event, listener) {
      if (eventListeners[event]) {
        eventListeners[event].push(listener);
      }
    },

    off: function(event, listener) {
      if (eventListeners[event]) {
        eventListeners[event] = eventListeners[event].filter(function(l) { return l !== listener; });
      }
    },

    addListener: function(event, listener) {
      return this.on(event, listener);
    },

    removeListener: function(event, listener) {
      return this.off(event, listener);
    }
  };

  window.__otakuRpcResponse = function(response) {
    if (!response || !response.id) return;
    var req = pendingRequests[response.id];
    if (!req) return;
    delete pendingRequests[response.id];

    if (response.error) {
      req.reject(new Error(response.error.message || 'Solana request rejected'));
      return;
    }

    var result = response.result;

    try {
      if (response.method === 'connect' && result && result.publicKey) {
        var connected = setConnectedAccount(result.publicKey);
        req.resolve({ publicKey: connected.pubKey, accounts: [connected.standardAccount] });
        return;
      }

      if (response.method === 'disconnect') {
        provider.isConnected = false;
        provider.publicKey = null;
        activeStandardAccount = null;
        emitEvent('disconnect');
        emitStandardChange({ accounts: [] });
        req.resolve(result);
        return;
      }

      if (response.method === 'signIn' && result && result.account) {
        var signedIn = setConnectedAccount(result.account.address);
        var siwsOutput = {
          account: signedIn.standardAccount,
          signedMessage: fromBase64(result.signedMessageBase64),
          signature: fromBase58(result.signatureBase58),
          signatureType: 'ed25519'
        };
        req.resolve(siwsOutput);
        return;
      }

      if (response.method === 'signMessage' && result) {
        var sigBytes = fromBase58(result.signature);
        req.resolve({
          signature: sigBytes,
          signedMessage: req.originalMessageBytes || sigBytes,
          publicKey: provider.publicKey
        });
        return;
      }

      if (response.method === 'signTransaction' && result) {
        var signedB64 = typeof result === 'string' ? result : result.signedTransactionBase64;
        var sigBase58 = typeof result === 'object' && result.signature ? result.signature : null;
        var signedWireBytes = fromBase64(signedB64);

        if (req.rawMode) {
          req.resolve({ signedTransaction: signedWireBytes });
          return;
        }

        if (req.transaction && typeof req.transaction.addSignature === 'function') {
          var txSig = sigBase58 ? fromBase58(sigBase58) : extractFirstSignatureFromWireTx(signedWireBytes);
          req.transaction.addSignature(provider.publicKey, txSig);
          req.resolve(req.transaction);
          return;
        }

        req.resolve(signedWireBytes);
        return;
      }

      if (response.method === 'signAllTransactions' && Array.isArray(result)) {
        var wireList = result.map(fromBase64);

        if (req.rawMode) {
          req.resolve(wireList.map(function(bytes) { return { signedTransaction: bytes }; }));
          return;
        }

        if (Array.isArray(req.transactions)) {
          req.transactions.forEach(function(tx, i) {
            if (tx && typeof tx.addSignature === 'function' && wireList[i]) {
              tx.addSignature(provider.publicKey, extractFirstSignatureFromWireTx(wireList[i]));
            }
          });
          req.resolve(req.transactions);
          return;
        }

        req.resolve(wireList);
        return;
      }

      if (response.method === 'signAndSendTransaction') {
        var sentSigBase58 = typeof result === 'string' ? result : result.signature;
        req.resolve({
          signature: req.rawMode ? fromBase58(sentSigBase58) : sentSigBase58,
          publicKey: provider.publicKey
        });
        return;
      }

      req.resolve(result);
    } catch (err) {
      req.reject(err);
    }
  };

  // Official Wallet Standard Object (@wallet-standard/base + @solana/wallet-standard-features)
  var standardWallet = Object.freeze({
    version: '1.0.0',
    name: 'Otaku',
    icon: OTAKU_ICON_DATA_URI,
    chains: SUPPORTED_CHAINS,
    get accounts() {
      return activeStandardAccount ? [activeStandardAccount] : [];
    },
    features: Object.freeze({
      'standard:connect': {
        version: '1.0.0',
        connect: function(input) {
          return send('connect', { onlyIfTrusted: Boolean(input && input.silent) }).then(function(res) {
            return { accounts: res.accounts || (activeStandardAccount ? [activeStandardAccount] : []) };
          });
        }
      },
      'standard:disconnect': {
        version: '1.0.0',
        disconnect: function() {
          return provider.disconnect().then(function() {});
        }
      },
      'standard:events': {
        version: '1.0.0',
        on: function(event, listener) {
          if (event === 'change' && typeof listener === 'function') {
            standardChangeListeners.push(listener);
            return function() {
              standardChangeListeners = standardChangeListeners.filter(function(l) { return l !== listener; });
            };
          }
          return function() {};
        }
      },
      'solana:signIn': {
        version: '1.0.0',
        signIn: function() {
          var inputs = Array.prototype.slice.call(arguments);
          if (inputs.length === 0) {
            inputs = [{}];
          }
          return Promise.all(
            inputs.map(function(inp) {
              return provider.signIn(inp);
            })
          );
        }
      },
      'solana:signMessage': {
        version: '1.1.0',
        signMessage: function() {
          var inputs = Array.prototype.slice.call(arguments);
          return Promise.all(
            inputs.map(function(inp) {
              var msgBytes = inp && inp.message ? new Uint8Array(inp.message) : new Uint8Array(0);
              return send(
                'signMessage',
                { message: Array.from(msgBytes), display: 'utf8' },
                { originalMessageBytes: msgBytes }
              ).then(function(res) {
                return {
                  signedMessage: msgBytes,
                  signature: res.signature,
                  signatureType: 'ed25519'
                };
              });
            })
          );
        }
      },
      'solana:signTransaction': {
        version: '1.0.0',
        supportedTransactionVersions: ['legacy', 0],
        signTransaction: function() {
          var inputs = Array.prototype.slice.call(arguments);
          if (inputs.length === 1) {
            return send(
              'signTransaction',
              { transaction: serializeTransaction(inputs[0].transaction) },
              { rawMode: true }
            ).then(function(res) {
              return [res];
            });
          }
          return send(
            'signAllTransactions',
            { transactions: inputs.map(function(inp) { return serializeTransaction(inp.transaction); }) },
            { rawMode: true }
          );
        }
      },
      'solana:signAndSendTransaction': {
        version: '1.0.0',
        supportedTransactionVersions: ['legacy', 0],
        signAndSendTransaction: function() {
          var inputs = Array.prototype.slice.call(arguments);
          return Promise.all(
            inputs.map(function(inp) {
              return send(
                'signAndSendTransaction',
                { transaction: serializeTransaction(inp.transaction), options: inp.options },
                { rawMode: true }
              ).then(function(res) {
                return { signature: res.signature };
              });
            })
          );
        }
      }
    })
  });

  function registerStandardWallet() {
    var callback = function(api) {
      if (api && typeof api.register === 'function') {
        api.register(standardWallet);
      }
    };
    try {
      var regEvent = new CustomEvent('wallet-standard:register-wallet', {
        bubbles: false,
        cancelable: false,
        composed: false,
        detail: callback
      });
      window.dispatchEvent(regEvent);
    } catch (err) {
      console.error('[OtakuStandardWallet] register-wallet dispatch failed:', err);
    }
    try {
      window.addEventListener('wallet-standard:app-ready', function(event) {
        if (event && event.detail) {
          callback(event.detail);
        }
      });
    } catch (err) {
      console.error('[OtakuStandardWallet] app-ready listener failed:', err);
    }
  }

  window.solana = provider;
  if (!window.phantom) {
    window.phantom = { solana: provider };
  }

  registerStandardWallet();
  window.dispatchEvent(new Event('solana#initialized'));
})();
true;
`;
