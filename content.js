try {

    const script = document.createElement("script");

    script.src = chrome.runtime.getURL("inject.js");

    script.onload = function () {

        this.remove();

    };

    const target =

        document.head ||
        document.documentElement;

    if (target) {

        target.appendChild(script);

    }

} catch (e) {

    console.log("Injection failed");

}

window.addEventListener("message", (event) => {

    try {

        if (event.source !== window) return;

        if (

            event.data &&
            event.data.type ===
                "FINGERPRINTING_SIGNALS"

        ) {

            chrome.runtime.sendMessage({
                type: "REPORT_FINGERPRINT_SIGNALS",
                signals: event.data.signals
            });

        }

    } catch (e) {

        console.log(
            "Fingerprint signal error"
        );

    }

});