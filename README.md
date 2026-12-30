# Alzheimer's-disease

阿茲海默症自主研究工作站。

阿茲海默症研究工作站 v1.0
Windows：安裝 Node.js 22 以上後解壓縮全部檔案，按兩下 start.cmd。
WSL / Linux / macOS：node server.cjs，再開啟 http://127.0.0.1:8776 。
不需 npm install。若瀏覽器比服務先開啟，重新整理一次。
本機服務繫結 loopback；首次啟動即可斷網使用內建兩篇文獻。保持終端執行，關閉網頁仍會處理佇列。電腦關機／休眠時停止，下次啟動從持久化紀錄續跑。
資料保存在使用者家目錄的 .alz-research/checkpoint.json 和 progress.md。可在服務停止後備份整個目錄。瀏覽器版的進度存在當前瀏覽器，和本機服務各自獨立。
來源與方法：初始資料為 PMID 36449413、37459141。每六小時輪流執行一組 Europe PMC 檢索（每組最近25筆），每次手動檢索前進一組。最多保留1200篇。斷網時處理已收錄的題名並可匯出報告；五分鐘後重試查詢。報告標明主要終點資料與待複核事項；分類不是治療建議。
Colab：使用自己的 Google Cloud 專案啟用 Colab API，設定 OAuth 網頁應用程式，將頁面顯示的 origin 加入授權 JavaScript 來源，測試模式須加入測試帳號。將公開 client ID 填入網站，按登入 Google 並檢查。網站重新開啟時會嘗試既有 Google 授權，Google 要求互動時再次按登入。每分鐘檢查已配置 Runtime 和規格資格；選擇一個專供此研究的既有 Runtime 供待處理批次使用。專屬 Jupyter Session 為 alz-research。存取權杖只留在記憶體，過期、離線或無可用 Runtime 時回到本機。自行管理既有 Runtime 的啟動、用量與釋放。

無人值守 Colab（選用）：安裝 Google Cloud CLI，以自己的 Desktop OAuth client 完成一次
gcloud auth application-default login --client-id-file=desktop-client.json --scopes=https://www.googleapis.com/auth/colaboratory,https://www.googleapis.com/auth/colaboratory.readonly
在啟動服務的環境設定 ALZ_COLAB_RUNTIME 為已配置的 runtimes/名稱，例如 Windows CMD 使用 set ALZ_COLAB_RUNTIME=runtimes/你的名稱，然後執行 node server.cjs。本機執行器每四分鐘透過 Google CLI 取得權杖並檢查 Runtime；網頁關閉時也會持續執行。Google 要求重新授權時須再次登入。不要將 Desktop OAuth JSON 或 Google ADC 憑證放進網站目錄。
