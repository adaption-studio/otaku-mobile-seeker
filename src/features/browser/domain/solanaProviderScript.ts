/**
 * Solana Provider Script injected into WebView pages.
 *
 * Security & Architecture:
 * 1. Anti-Clickjacking: refuses injection inside iframes (`window !== window.top`).
 * 2. Standard Solana Provider: `connect`, `disconnect`, `signTransaction`,
 *    `signAllTransactions`, `signAndSendTransaction`, `signMessage`.
 * 3. Secure RPC Bridge: bridges requests through `window.ReactNativeWebView.postMessage`.
 * 4. Wallet-standard result shaping: native responses are Base58 strings; this
 *    script converts signatures/keys back into `Uint8Array` / `PublicKey` objects
 *    and re-attaches signatures to the caller's transaction objects.
 */

export const SOLANA_PROVIDER_SCRIPT = `
(function() {
  if (window !== window.top) {
    return;
  }

  if (window.solana && window.solana.isOtaku) {
    return;
  }

  var pendingRequests = {};
  var requestIdCounter = 0;
  var eventListeners = {
    connect: [],
    disconnect: [],
    accountChanged: []
  };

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

  // Minimal wallet-standard PublicKey shim (dApps call toBase58/toString/equals).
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

  function serializeTransaction(transaction) {
    if (!transaction) {
      return null;
    }
    if (typeof transaction.serialize === 'function') {
      return toBase64(new Uint8Array(transaction.serialize()));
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

    signTransaction: function(transaction) {
      return send('signTransaction', { transaction: serializeTransaction(transaction) }, { transaction: transaction });
    },

    signAllTransactions: function(transactions) {
      return send(
        'signAllTransactions',
        { transactions: (transactions || []).map(serializeTransaction) },
        { transactions: transactions }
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
      var messageString = typeof message === 'string' ? message : Array.from(new Uint8Array(message));
      return send('signMessage', { message: messageString, display: display || 'utf8' });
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
        var publicKey = toPublicKey(result.publicKey);
        provider.isConnected = true;
        provider.publicKey = publicKey;
        emitEvent('connect', publicKey);
        req.resolve({ publicKey: publicKey });
        return;
      }

      if (response.method === 'disconnect') {
        provider.isConnected = false;
        provider.publicKey = null;
        emitEvent('disconnect');
        req.resolve(result);
        return;
      }

      if (response.method === 'signMessage' && result) {
        req.resolve({ signature: fromBase58(result.signature), publicKey: provider.publicKey });
        return;
      }

      if (response.method === 'signTransaction' && req.transaction && typeof req.transaction.addSignature === 'function') {
        req.transaction.addSignature(provider.publicKey, fromBase58(result));
        req.resolve(req.transaction);
        return;
      }

      if (response.method === 'signAllTransactions' && Array.isArray(req.transactions) && Array.isArray(result)) {
        req.transactions.forEach(function(tx, i) {
          if (tx && typeof tx.addSignature === 'function') {
            tx.addSignature(provider.publicKey, fromBase58(result[i]));
          }
        });
        req.resolve(req.transactions);
        return;
      }

      if (response.method === 'signAndSendTransaction') {
        req.resolve({ signature: fromBase58(result) });
        return;
      }

      req.resolve(result);
    } catch (err) {
      req.reject(err);
    }
  };

  window.solana = provider;
  if (!window.phantom) {
    window.phantom = { solana: provider };
  }

  window.dispatchEvent(new Event('solana#initialized'));
})();
true;
`;
