/**
 * Solana Provider Script injected into WebView pages.
 *
 * Security & Architecture (based on Project patterns):
 * 1. Anti-Clickjacking: Checks `window !== window.top` to refuse injection inside iframes.
 * 2. Standard Solana Provider: Implements Solana Wallet Standard / Phantom API
 *    (`connect`, `disconnect`, `signTransaction`, `signAllTransactions`, `signMessage`).
 * 3. Secure RPC Bridge: Bridges requests through `window.ReactNativeWebView.postMessage`.
 */

export const SOLANA_PROVIDER_SCRIPT = `
(function() {
  // Anti-iframe clickjacking defense ( Project standard)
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

  var provider = {
    isPhantom: true,
    isOtaku: true,
    isConnected: false,
    publicKey: null,

    connect: function(options) {
      return new Promise(function(resolve, reject) {
        var id = ++requestIdCounter;
        pendingRequests[id] = { resolve: resolve, reject: reject };
        
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'SOLANA_RPC_REQUEST',
          id: id,
          method: 'connect',
          params: options || {}
        }));
      });
    },

    disconnect: function() {
      return new Promise(function(resolve, reject) {
        var id = ++requestIdCounter;
        pendingRequests[id] = { resolve: resolve, reject: reject };
        
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'SOLANA_RPC_REQUEST',
          id: id,
          method: 'disconnect',
          params: {}
        }));
      });
    },

    signTransaction: function(transaction) {
      return new Promise(function(resolve, reject) {
        var id = ++requestIdCounter;
        pendingRequests[id] = { resolve: resolve, reject: reject };
        
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'SOLANA_RPC_REQUEST',
          id: id,
          method: 'signTransaction',
          params: { transaction: transaction }
        }));
      });
    },

    signAllTransactions: function(transactions) {
      return new Promise(function(resolve, reject) {
        var id = ++requestIdCounter;
        pendingRequests[id] = { resolve: resolve, reject: reject };
        
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'SOLANA_RPC_REQUEST',
          id: id,
          method: 'signAllTransactions',
          params: { transactions: transactions }
        }));
      });
    },

    signAndSendTransaction: function(transaction, options) {
      return new Promise(function(resolve, reject) {
        var id = ++requestIdCounter;
        pendingRequests[id] = { resolve: resolve, reject: reject };
        
        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'SOLANA_RPC_REQUEST',
          id: id,
          method: 'signAndSendTransaction',
          params: { transaction: transaction, options: options }
        }));
      });
    },

    signMessage: function(message, display) {
      return new Promise(function(resolve, reject) {
        var id = ++requestIdCounter;
        pendingRequests[id] = { resolve: resolve, reject: reject };
        
        var messageString = typeof message === 'string' 
          ? message 
          : Array.from(new Uint8Array(message));

        window.ReactNativeWebView.postMessage(JSON.stringify({
          type: 'SOLANA_RPC_REQUEST',
          id: id,
          method: 'signMessage',
          params: { message: messageString, display: display || 'utf8' }
        }));
      });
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

  // Global response handler invoked by React Native WebView
  window.__otakuRpcResponse = function(response) {
    if (!response || !response.id) return;
    var req = pendingRequests[response.id];
    if (!req) return;
    delete pendingRequests[response.id];

    if (response.error) {
      req.reject(new Error(response.error.message || 'Solana request rejected'));
    } else {
      if (response.method === 'connect' && response.result) {
        provider.isConnected = true;
        provider.publicKey = response.result.publicKey;
        emitEvent('connect', provider.publicKey);
      } else if (response.method === 'disconnect') {
        provider.isConnected = false;
        provider.publicKey = null;
        emitEvent('disconnect');
      }
      req.resolve(response.result);
    }
  };

  window.solana = provider;
  if (!window.phantom) {
    window.phantom = { solana: provider };
  }

  // Dispatch standard solana#initialized event
  window.dispatchEvent(new Event('solana#initialized'));
})();
true;
`;
