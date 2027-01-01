# Privacy Policy — BterNet Proxy Switcher

**Effective Date:** 2026

**BterNet Proxy Switcher** is a 100% local, offline browser extension. We respect your privacy and do **not** collect, store, transmit, sell, or share any personal data or browsing activity.

## Data Handling
- **Local Storage Only:** Your proxy profiles, Auto Switch rules, theme, and language preferences are stored exclusively on your own device using `chrome.storage.local` / `browser.storage.local`.
- **No Telemetry or Analytics:** The extension makes zero background network requests to external servers and contains no analytics, ads, or tracking code.
- **Failed Request Monitoring (`webRequest`):** Network error events (`onErrorOccurred`) are inspected strictly in-memory for the active tab to display failed hostnames in the popup so you can optionally route them through a proxy profile. This data is cleared automatically when you navigate away or close the tab and never leaves your browser.
- **Proxy Configuration (`proxy`):** Used solely to apply your chosen proxy mode or PAC script locally in your browser.

## Contact
If you have questions, please open an issue at:
https://github.com/Hajiyor/bternet-proxy-extension/issues
