import argparse
import time
from urllib.parse import urlencode, urljoin

from playwright.sync_api import sync_playwright


FORUM_URL = "https://www.dcard.tw/f/ncnu?tab=latest"
SEARCH_URL = "https://www.dcard.tw/search"


def collect_posts(page, url: str, keywords: list[str], scrolls: int) -> dict[str, str]:
    page.goto(url, wait_until="domcontentloaded", timeout=60000)
    page.wait_for_timeout(2500)

    posts: dict[str, str] = {}

    for _ in range(scrolls + 1):
        # 擷取目前頁面上指向暨南大學板文章的連結及其文字
        items = page.locator('a[href*="/f/ncnu/p/"]').evaluate_all(
            """links => links.map(a => ({
                href: a.href,
                text: (a.innerText || a.textContent || "").trim()
            }))"""
        )

        for item in items:
            href = urljoin(url, item["href"])
            text = " ".join(item["text"].split())

            if not text:
                continue

            if any(keyword in text for keyword in keywords):
                posts[href] = text

        # 往下捲動，讓頁面載入更多文章
        page.evaluate("window.scrollTo(0, document.body.scrollHeight)")
        page.wait_for_timeout(1200)

    return posts


def main() -> None:
    parser = argparse.ArgumentParser(description="搜尋 Dcard 暨南大學板文章")
    parser.add_argument(
        "--keywords",
        nargs="+",
        default=["賣", "售"],
        help="要搜尋的關鍵字，預設為：賣 售",
    )
    parser.add_argument(
        "--mode",
        choices=["latest", "search"],
        default="search",
        help="latest：掃描最新文章；search：使用 Dcard 搜尋頁",
    )
    parser.add_argument(
        "--scrolls",
        type=int,
        default=5,
        help="頁面向下捲動次數，越大通常能載入越多文章",
    )
    args = parser.parse_args()

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(locale="zh-TW")

        results: dict[str, str] = {}

        if args.mode == "latest":
            results.update(
                collect_posts(page, FORUM_URL, args.keywords, args.scrolls)
            )
        else:
            # 搜尋頁一次查一個關鍵字
            for keyword in args.keywords:
                query = urlencode({
                    "tab": "latest",
                    "query": keyword,
                    "forum": "ncnu",
                })
                url = f"{SEARCH_URL}?{query}"
                results.update(
                    collect_posts(page, url, [keyword], args.scrolls)
                )

        browser.close()

    if not results:
        print("沒有找到符合條件的文章，或頁面尚未載入文章。")
        return

    for url, text in results.items():
        print(f"內容：{text}")
        print(f"連結：{url}")
        print()


if __name__ == "__main__":
    main()