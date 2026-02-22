"""
PDF report generator for MangroveWatch.

Uses pyppeteer (Chromium headless) to convert the HTML report to PDF.
Falls back gracefully if pyppeteer is not available or Chromium is not installed.

Usage:
    html = render_html_report(...)
    pdf_bytes = await render_pdf(html)
"""

from __future__ import annotations

import asyncio
import logging

logger = logging.getLogger(__name__)


async def render_pdf(html: str) -> bytes:
    """
    Render an HTML string to PDF bytes using pyppeteer's headless Chromium.

    Args:
        html: Complete self-contained HTML string (no external resources)

    Returns:
        PDF file bytes (A4 format)

    Raises:
        RuntimeError: if pyppeteer is unavailable or PDF generation fails
    """
    try:
        import pyppeteer  # noqa: F401
    except ImportError as exc:
        raise RuntimeError(
            "pyppeteer is not installed. Run: pip install pyppeteer"
        ) from exc

    try:
        from pyppeteer import launch
    except ImportError as exc:
        raise RuntimeError(f"Failed to import pyppeteer.launch: {exc}") from exc

    browser = None
    try:
        browser = await launch(
            headless=True,
            args=[
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-dev-shm-usage",
                "--disable-gpu",
                "--no-first-run",
                "--no-zygote",
                "--single-process",
            ],
            # Use a reasonable timeout for Chromium download / launch
            handleSIGINT=False,
            handleSIGTERM=False,
            handleSIGHUP=False,
        )
        page = await browser.newPage()

        # Set content directly — no network requests needed (self-contained HTML)
        await page.setContent(html, {"waitUntil": "load"})

        # A4 page size in pixels at 96 DPI
        pdf_bytes = await page.pdf(
            {
                "format": "A4",
                "printBackground": True,
                "margin": {
                    "top": "0",
                    "right": "0",
                    "bottom": "0",
                    "left": "0",
                },
            }
        )
        return pdf_bytes  # type: ignore[return-value]

    except Exception as exc:
        logger.error("PDF generation failed: %s", exc)
        raise RuntimeError(f"PDF generation failed: {exc}") from exc
    finally:
        if browser is not None:
            try:
                await browser.close()
            except Exception:
                pass
