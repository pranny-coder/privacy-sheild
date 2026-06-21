(function () {

    let fingerprintingSignals = {

        canvas: 0,

        audio: 0,

        webgl: 0,

        navigatorAccess: 0,

        gpuInfoAccess: 0,

        canvasEntropyReads: 0,

        hardwareConcurrencyAccess: 0,

        deviceMemoryAccess: 0,

        screenAccess: 0,

        timezoneAccess: 0

    };

    // Canvas

    try {

        const originalToDataURL =
            HTMLCanvasElement.prototype.toDataURL;

        HTMLCanvasElement.prototype.toDataURL =
            function () {

                fingerprintingSignals.canvas++;

                fingerprintingSignals
                    .canvasEntropyReads++;

                return originalToDataURL.apply(
                    this,
                    arguments
                );
            };

    } catch (e) {}

    // Audio

    try {

        const OriginalAudioContext =

            window.AudioContext ||

            window.webkitAudioContext;

        if (OriginalAudioContext) {

            window.AudioContext =
                function () {

                    fingerprintingSignals.audio++;

                    return new OriginalAudioContext();

                };

        }

    } catch (e) {}

    // WebGL

    try {

        if (window.WebGLRenderingContext) {

            const originalGetParameter =

                WebGLRenderingContext
                    .prototype
                    .getParameter;

            WebGLRenderingContext
                .prototype
                .getParameter =
                function () {

                    fingerprintingSignals.webgl++;

                    const gpuParams = [

                        37445,
                        37446

                    ];

                    if (

                        gpuParams.includes(
                            arguments[0]
                        )

                    ) {

                        fingerprintingSignals
                            .gpuInfoAccess++;

                    }

                    return originalGetParameter.apply(

                        this,

                        arguments

                    );

                };

        }

    } catch (e) {}

    // Navigator

    try {

        const originalPlatform =
            navigator.platform;

        Object.defineProperty(

            navigator,

            "platform",

            {

                get: function () {

                    fingerprintingSignals
                        .navigatorAccess++;

                    return originalPlatform;

                }

            }

        );

    } catch (e) {}

    // Hardware

    try {

        const originalHC =
            navigator.hardwareConcurrency;

        Object.defineProperty(

            navigator,

            "hardwareConcurrency",

            {

                get: function () {

                    fingerprintingSignals
                        .hardwareConcurrencyAccess++;

                    return originalHC;

                }

            }

        );

    } catch (e) {}

    // Memory

    try {

        const originalMemory =
            navigator.deviceMemory;

        Object.defineProperty(

            navigator,

            "deviceMemory",

            {

                get: function () {

                    fingerprintingSignals
                        .deviceMemoryAccess++;

                    return originalMemory;

                }

            }

        );

    } catch (e) {}

    // Screen

    try {

        const originalWidth =
            screen.width;

        Object.defineProperty(

            screen,

            "width",

            {

                get: function () {

                    fingerprintingSignals
                        .screenAccess++;

                    return originalWidth;

                }

            }

        );

    } catch (e) {}

    // Timezone

    try {

        const originalResolvedOptions =

            Intl.DateTimeFormat
                .prototype
                .resolvedOptions;

        Intl.DateTimeFormat
            .prototype
            .resolvedOptions =
            function () {

                fingerprintingSignals
                    .timezoneAccess++;

                return originalResolvedOptions.apply(

                    this,

                    arguments

                );

            };

    } catch (e) {}

    // Send data

    setInterval(() => {

        window.postMessage({

            type: "FINGERPRINTING_SIGNALS",

            signals: fingerprintingSignals

        }, "*");

    }, 3000);

})();