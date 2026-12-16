# WebUI Lab

Web Programming課程實作專案。

## 學號
114321030 

## 本機執行

前端以原生 JavaScript SPA 實作，透過 `index.html?page=...` 在首頁、分類、搜尋與商品詳情間切換；FastAPI 同時提供登入 API 與靜態檔案。

```bash
python -m pip install -r requirements.txt
python -m uvicorn server:app --reload --host 127.0.0.1 --port 5500
```

## Google 登入本機設定

1. 在 Google Cloud 建立 Web OAuth Client ID，將 `http://localhost:5500` 加入 Authorized JavaScript origins。
2. 在 PowerShell 設定 Client ID 並啟動 FastAPI：

```powershell
$env:GOOGLE_CLIENT_ID = "your-client-id.apps.googleusercontent.com"
python -m pip install -r requirements.txt
python -m uvicorn server:app --reload --host 127.0.0.1 --port 5500
```
會員和 session 儲存在本機 `members.sqlite3`，不會提交到 Git。商品目錄、分類、搜尋、詳情與管理頁都讀取此 SQLite 資料庫；每個商品最多可上傳 10 張圖片，原圖和縮圖儲存在本機 `product_images/`，不提交到 Git。新增、編輯與刪除 API 會依登入帳號隔離，既有 15 件示範商品會在 `s114321030@mail1.ncnu.edu.tw` 首次登入時歸到該帳號。正式部署時設定 `APP_ENV=production` 以啟用 Secure session cookie，並將正式網址加入 Google OAuth 的 Authorized JavaScript origins。

正式環境若使用 PowerShell，請在同一個視窗設定環境變數後啟動服務。以下指令假設 HTTPS 由同機反向代理（例如 Caddy）處理；本機 HTTP 測試請勿設定 `APP_ENV=production`。

```powershell
$env:APP_ENV = "production"
$env:GOOGLE_CLIENT_ID = "your-client-id.apps.googleusercontent.com"
uvicorn server:app --reload --host 0.0.0.0 --port 7777
``` 

## PWA 本機測試

使用上方 FastAPI 指令啟動後，透過 `http://localhost:5500` 開啟網站（localhost 可供 service worker 測試）。網頁載入後，瀏覽器會註冊 service worker，快取主要頁面與靜態檔案；離線時可開啟已快取的頁面。登入 API 不會被快取。

在 Chrome DevTools 的 **Application** 面板確認 Manifest、Service Workers 與離線行為，再使用瀏覽器的安裝選項測試。正式部署必須使用 HTTPS，並確保 manifest、service worker、圖示及靜態檔案都由同一個網域提供。網站若部署在子路徑（例如 `/s114321030/`），PWA 資源路徑會以該目錄為基準。