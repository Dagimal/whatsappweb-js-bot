from flask import Flask, jsonify
import asyncio
import threading
from playwright.async_api import async_playwright

app = Flask(__name__)

# Event loop global yang berjalan di thread sendiri
loop = asyncio.new_event_loop()

def start_loop(loop):
    asyncio.set_event_loop(loop)
    loop.run_forever()

threading.Thread(target=start_loop, args=(loop,), daemon=True).start()

# Inisialisasi Playwright dan browser global
playwright = None
browser = None
page_grafana = None
page_kuma = None

async def init_browser():
    global playwright, browser, page_grafana, page_kuma
    playwright = await async_playwright().start()
    browser = await playwright.chromium.launch(headless=True)

    # Inisialisasi halaman Grafana dan login
    page_grafana = await browser.new_page()
    await page_grafana.goto('http://10.14.211.186:3000/', wait_until='networkidle')
    await page_grafana.fill('input[name="user"]', 'admin')
    await page_grafana.fill('input[name="password"]', 'Gr4f4n4@2025!')
    await page_grafana.click('button:has-text("Log in")')
    await page_grafana.wait_for_timeout(2000)

    # Inisialisasi halaman Uptime Kuma dan login
    page_kuma = await browser.new_page()
    await page_kuma.goto('http://10.71.1.107:3001', wait_until='networkidle')
    await page_kuma.fill('input[placeholder="Username"]', 'sysadmin')
    await page_kuma.fill('input[placeholder="Password"]', 'Kuma@123')
    await page_kuma.click('button:has-text("Log in")')
    await page_kuma.wait_for_timeout(3000)
    await page_kuma.goto('http://10.71.1.107:3001/dashboard/', wait_until='domcontentloaded')
    await page_kuma.wait_for_timeout(3500)

# Kirim coroutine untuk di-run di event loop thread
def run_coro_in_loop(coro):
    future = asyncio.run_coroutine_threadsafe(coro, loop)
    return future.result()  # tunggu selesai dan return result atau raise error

async def screenshot_grafana_async():
    global page_grafana
    await page_grafana.evaluate("document.body.style.zoom='80%'")
    await page_grafana.wait_for_timeout(1000)
    await page_grafana.evaluate("window.scrollBy(0, 10)")
    await page_grafana.wait_for_timeout(1000)
    await asyncio.sleep(1)
    await page_grafana.screenshot(path='../grafana-dashboard.png')

async def screenshot_kuma_async():
    global page_kuma
    # Kalau perlu, refresh halaman sebelum screenshot
    await page_kuma.reload(wait_until='domcontentloaded')
    await page_kuma.wait_for_timeout(2000)
    await asyncio.sleep(1)
    await page_kuma.screenshot(path='../uptime-kuma-dashboard.png')

# Jalankan init_browser saat startup
run_coro_in_loop(init_browser())

@app.route('/run/screenshoot/grafana', methods=['GET'])
def run_grafana():
    try:
        run_coro_in_loop(screenshot_grafana_async())
        return jsonify({"status": "ok", "message": "Grafana screenshot taken"})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

@app.route('/run/screenshoot/kuma', methods=['GET'])
def run_kuma():
    try:
        run_coro_in_loop(screenshot_kuma_async())
        return jsonify({"status": "ok", "message": "Uptime Kuma screenshot taken"})
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=2222)
