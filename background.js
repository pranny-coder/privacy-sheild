const categoryRules = {

    Analytics: [
        "google-analytics",
        "analytics",
        "gtag"
    ],

    Advertising: [
        "ads",
        "doubleclick",
        "adservice",
        "amazon-adsystem",
        "googletagmanager"
    ],

    SocialTracking: [
        "facebook",
        "instagram",
        "login_sync",
        "sync"
    ],

    VideoTelemetry: [
        "youtube",
        "ptracking"
    ]

};

let tabData = {};

chrome.webRequest.onBeforeRequest.addListener(

    function(details) {

        const url = details.url;

        const tabId = details.tabId;

        if (tabId < 0) return;

        if (!tabData[tabId]) {

            tabData[tabId] = {

                domain: "",

                trackers: [],

                categories: {

                    Analytics: new Set(),

                    Advertising: new Set(),

                    SocialTracking: new Set(),

                    VideoTelemetry: new Set()

                }

            };
        }

        // Set main domain once

        try {

            if (!tabData[tabId].domain) {

                const parsedUrl = new URL(url);

                tabData[tabId].domain =
                    parsedUrl.hostname;
            }

        } catch (e) {}

        // Categorize requests

        for (const category in categoryRules) {

            categoryRules[category].forEach(keyword => {

                if (url.includes(keyword)) {

                    try {

                        let trackerName = keyword;

                        if (url.includes("facebook")) {

                            trackerName =
                                "Facebook Tracker";

                        }

                        else if (url.includes("instagram")) {

                            trackerName =
                                "Instagram Tracker";

                        }

                        else if (url.includes("doubleclick")) {

                            trackerName =
                                "DoubleClick Ads";

                        }

                        else if (
                            url.includes(
                                "google-analytics"
                            )
                        ) {

                            trackerName =
                                "Google Analytics";

                        }

                        else if (
                            url.includes(
                                "googletagmanager"
                            )
                        ) {

                            trackerName =
                                "Google Tag Manager";

                        }

                        else if (
                            url.includes(
                                "amazon-adsystem"
                            )
                        ) {

                            trackerName =
                                "Amazon Adsystem";

                        }

                        else if (
                            url.includes(
                                "youtube"
                            )
                        ) {

                            trackerName =
                                "YouTube Telemetry";

                        }

                        tabData[tabId]
                            .trackers
                            .push(trackerName);

                        tabData[tabId]
                            .categories[category]
                            .add(trackerName);

                    } catch (e) {}

                }

            });

        }

        // Remove duplicates

        tabData[tabId].trackers = [

            ...new Set(tabData[tabId].trackers)

        ];

        // Convert Sets to Arrays

        const serializableData = {};

        for (const id in tabData) {

            serializableData[id] = {

                domain: tabData[id].domain,

                trackers: tabData[id].trackers,

                categories: {

                    Analytics: [
                        ...tabData[id]
                            .categories
                            .Analytics
                    ],

                    Advertising: [
                        ...tabData[id]
                            .categories
                            .Advertising
                    ],

                    SocialTracking: [
                        ...tabData[id]
                            .categories
                            .SocialTracking
                    ],

                    VideoTelemetry: [
                        ...tabData[id]
                            .categories
                            .VideoTelemetry
                    ]

                }

            };
        }

        chrome.storage.local.set({

            tabTelemetry: serializableData

        });

    },

    { urls: ["<all_urls>"] }

);