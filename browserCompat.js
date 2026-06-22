/**
 * Privacy Shield - Browser Compatibility Wrapper
 * 
 * Unifies the 'chrome' (Chromium/Edge) and 'browser' (Firefox) namespaces.
 * Declares a global 'ext' object to allow seamless cross-browser execution.
 */

const ext = typeof browser !== "undefined" ? browser : chrome;

// Fallback handles compatibility wrappers if needed for asynchronous APIs
// Firefox browser APIs return promises by default, whereas Chrome APIs traditionally use callbacks.
// To ensure maximum safety across platforms, we can write helpers to normalize callbacks.
const extCompat = {
    /**
     * Safely queries local storage with cross-browser promise-or-callback compatibility.
     * 
     * @param {string|string[]|object} keys Keys to retrieve.
     * @returns {Promise<object>} Retrieves the requested storage object.
     */
    getStorage: function(keys) {
        return new Promise((resolve) => {
            ext.storage.local.get(keys, (res) => {
                resolve(res || {});
            });
        });
    },

    /**
     * Safely writes to local storage.
     * 
     * @param {object} items Key-value dictionary.
     * @returns {Promise<void>}
     */
    setStorage: function(items) {
        return new Promise((resolve) => {
            ext.storage.local.set(items, () => {
                resolve();
            });
        });
    }
};

// Export to window/worker contexts
if (typeof window !== "undefined") {
    window.ext = ext;
    window.extCompat = extCompat;
} else if (typeof self !== "undefined") {
    self.ext = ext;
    self.extCompat = extCompat;
}
