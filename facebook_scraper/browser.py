from __future__ import annotations

import logging
import os
import time
from pathlib import Path
from typing import Any

from playwright.sync_api import sync_playwright, Browser, BrowserContext, Page, Playwright

logger = logging.getLogger(__name__)


class ElementHandle:
    """Wrapper around Playwright ElementHandle to provide Selenium-like API."""

    def __init__(self, page: Page, element: Any) -> None:
        self._page = page
        self._element = element

    def click(self) -> None:
        self._element.click()

    def clear(self) -> None:
        self._element.fill("")

    def send_keys(self, text: str) -> None:
        self._element.type(text)

    def is_displayed(self) -> bool:
        try:
            return self._element.is_visible()
        except Exception:
            return False

    def get_attribute(self, name: str) -> str | None:
        return self._element.get_attribute(name)

    @property
    def text(self) -> str:
        return self._element.inner_text()


class PlaywrightDriver:
    """Playwright-based driver with Selenium-compatible API."""

    def __init__(self, page: Page, playwright: Playwright, browser: Browser, context: BrowserContext) -> None:
        self._page = page
        self._playwright = playwright
        self._browser = browser
        self._context = context
        self._cookies: list[dict] = []

    def get(self, url: str) -> None:
        self._page.goto(url, wait_until="domcontentloaded")

    @property
    def current_url(self) -> str:
        return self._page.url

    @property
    def page_source(self) -> str:
        return self._page.content()

    def execute_script(self, script: str, *args: Any) -> Any:
        # Playwright's evaluate() doesn't accept 'return' statements directly.
        # Wrap the script in a function to match Selenium's behavior.
        wrapped = f"() => {{{script}}}"
        return self._page.evaluate(wrapped, args)

    def find_elements(self, by: str, value: str) -> list[ElementHandle]:
        """Find elements using Selenium-like locators."""
        if by == "css selector":
            elements = self._page.query_selector_all(value)
        elif by == "xpath":
            elements = self._page.query_selector_all(f"xpath={value}")
        else:
            elements = []
        return [ElementHandle(self._page, el) for el in elements]

    def add_cookie(self, cookie: dict) -> None:
        """Add a cookie to the browser context."""
        playwright_cookie = {
            "name": cookie.get("name", ""),
            "value": cookie.get("value", ""),
            "domain": cookie.get("domain", ""),
            "path": cookie.get("path", "/"),
        }
        if cookie.get("secure"):
            playwright_cookie["secure"] = True
        if cookie.get("httpOnly"):
            playwright_cookie["httpOnly"] = True
        same_site = cookie.get("sameSite", "Lax")
        if same_site in ("Strict", "Lax", "None"):
            playwright_cookie["sameSite"] = same_site
        if cookie.get("expiry") is not None:
            playwright_cookie["expires"] = cookie["expiry"]
        try:
            self._context.add_cookies([playwright_cookie])
        except Exception:
            pass

    def get_cookies(self) -> list[dict]:
        """Get all cookies."""
        return self._context.cookies()

    def quit(self) -> None:
        """Close browser and cleanup."""
        try:
            self._browser.close()
        except Exception:
            pass
        try:
            self._playwright.stop()
        except Exception:
            pass


def build_driver(headless: bool = True, profile_dir: str = ".chrome-profile") -> PlaywrightDriver:
    """Build a Playwright-based driver."""
    remote_url = os.getenv("SELENIUM_REMOTE_URL", "").strip()
    if remote_url:
        logger.info("Using remote Selenium server at %s (not supported with Playwright, using local browser)", remote_url)

    profile_path = Path(profile_dir).resolve()
    profile_path.mkdir(parents=True, exist_ok=True)

    logger.info("Starting Playwright browser...")
    logger.info("Using profile directory: %s", profile_path)

    playwright = sync_playwright().start()
    browser = playwright.chromium.launch(
        headless=headless,
        args=[
            "--no-sandbox",
            "--disable-dev-shm-usage",
            "--disable-gpu",
            "--disable-blink-features=AutomationControlled",
            "--disable-notifications",
            "--no-first-run",
            "--no-default-browser-check",
        ],
    )

    # Create context with persistent storage for cookies
    context = browser.new_context(
        viewport={"width": 1600, "height": 1000},
        user_agent="Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        locale="en-US",
        timezone_id=os.getenv("TZ", "UTC"),
    )

    # Load saved cookies if they exist
    cookies_file = profile_path / "facebook_cookies.json"
    if cookies_file.exists():
        try:
            import json
            cookies = json.loads(cookies_file.read_text(encoding="utf-8"))
            if cookies:
                context.add_cookies(cookies)
                logger.info("Loaded %d saved cookies.", len(cookies))
        except Exception as exc:
            logger.warning("Could not load saved cookies: %s", exc)

    page = context.new_page()

    return PlaywrightDriver(page, playwright, browser, context)


# Selenium compatibility imports for type hints
class By:
    CSS_SELECTOR = "css selector"
    XPATH = "xpath"
    NAME = "name"
    ID = "id"
