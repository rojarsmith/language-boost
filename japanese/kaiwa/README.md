# 聲日和 V2

在這台 Windows 電腦雙擊 [start.cmd](start.cmd)，開啟 [練習頁](http://127.0.0.1:8766/)。如果網頁仍停在舊版，請重新整理。保留啟動服務的視窗，結束服務可按 Ctrl+C。VOICEVOX 是獨立的本機程序。

## 陪練流程

1. 選角色、語言和難度，使用預設情境或改寫自己的題目。按「開始新對話」聽第一句。
2. 戴耳機，按「開啟免按鍵」並允許麥克風。收音時可直接打斷播放，停頓約一秒後自動送出。每段最長 30 秒。等待辨識、思考與合成完成再說下一句。按「關閉免按鍵」釋放麥克風。
3. 需要檢查辨識結果時，切回手動「錄音」，停止後可改字再送出。可按「重播」「看原文」或「中文提示」。
4. 按「結束練習」關閉收音並自動產生文字報告和記憶。未結束便關閉分頁時，已完成的對話輪次會保存，從「練習紀錄」選取後按「查看／續練」。沒有回答的練習只會顯示統計，不建立記憶。
5. 同角色、同語言下次讀取最近四次記憶，每次包含情境與最後兩句回答的節錄。預設初級日語開場固定，後續回應才使用記憶。報告參考最多十筆分布於整段練習的回答，每筆取前 120 字元。統計涵蓋全部已送出且取得回覆的回答。請用「刪除」移除單次對話、該次記憶與報告。

若聽寫有誤，請先關閉免按鍵，按回答下方「修正辨識文字」，再結束練習。修正會影響後續對話、報告和記憶，已產生的角色回覆會保留。

預設文字資料庫在 `%LOCALAPPDATA%\Kaiwa\practice.sqlite3`，沒有加密。錄音在記憶體處理。麥克風啟停採音量和靜音時間判定，背景聲可能誤觸。語音辨識、模型改寫與摘要可能出錯，報告不評定發音或音高。

## 日語角色與聲音

| 角色 | 情境 | 語音來源 |
| --- | --- | --- |
| 美咲 | 日語教學、生活對話 | VOICEVOX:冥鳴ひまり |
| 結衣 | 東京女友、出遊安排 | VOICEVOX:四国めたん |
| 葵 | 大阪女友、關西用語 | VOICEVOX:九州そら |
| 佐藤 | 部門主管、進度報告 | VOICEVOX:WhiteCUL |
| 高橋 | 工程師、程式碼審查 | VOICEVOX:雨晴はう |
| 小林 | 客戶、需求與報價 | VOICEVOX:春日部つむぎ |
| 田中 | 人資、求職面試 | VOICEVOX:No.7 |
| Emily | 美籍語伴、文化交流 | VOICEVOX:小夜/SAYO |

角色背景和用語由模型控制，不保證特定地方或國籍口音。可另選四種 Kokoro 日語聲音或切換英語使用美式與英式聲音。若要對外發表音訊，請先查看 [VOICEVOX 及各音源的條款](https://voicevox.hiroshiba.jp/term/)。

## 本機環境

- LM Studio 在 127.0.0.1 的 1234 埠提供 qwen/qwen3.5-9b。啟動檔會嘗試載入模型，設定 4096 上下文、部分 GPU 卸載和 60 分鐘閒置期限。
- [VOICEVOX Engine 0.26.2](https://github.com/VOICEVOX/voicevox_engine/releases/tag/0.26.2) Windows CPU 版解壓到專案根目錄的 `.tmp/voicevox/windows-cpu/run.exe`，啟動檔在 50021 埠使用該引擎。若引擎未啟動，頁面會列出 Kokoro 選項。
- 預設使用本機 kokoro-venv，可用 KAIWA_PYTHON 指定其他 Python。需要 FastAPI、uvicorn、numpy、torch、kokoro 0.9.4、misaki 0.9.4 和 faster-whisper 1.2.1。
- Whisper large-v3-turbo 使用 CPU int8。Kokoro 使用 CPU。兩者讀取本機 Hugging Face 快取，包含 Kokoro 英語聲音 af_heart、af_bella、bf_emma。
- .tmp/ja-deps 存放 pyopenjtalk-plus、fugashi、jaconv、mojimoji、unidic-lite。另可沿用 .tmp/jp-tts-engine 的依賴。請保留 .tmp/ja-voices 下的 jf_alpha.pt、jf_tebukuro.pt、jf_gongitsune.pt、jf_nezumi.pt。可從 [Kokoro 語音庫](https://huggingface.co/hexgrad/Kokoro-82M/tree/main/voices) 取得。
- 模型、引擎與依賴不隨 Git 提交。清除 .tmp 或移機後請還原資源。

## 隔離測試

使用同一個 Python 環境執行 `python -B test_practice.py` 可在暫存資料庫驗證角色、跨次記憶、逐字稿修正及 100 輪模擬對話。此測試使用固定模型回覆。

需 Chrome、Node 的 playwright 套件、FFmpeg、已啟動的 LM Studio 和 VOICEVOX。在本目錄另開 PowerShell 執行以下命令，另用終端執行 `node test.cjs`。測試使用合成音檔模擬麥克風。

```powershell
$env:KAIWA_PORT='8767'
$env:KAIWA_DB="$PWD\..\..\.tmp\kaiwa-test.sqlite3"
C:\my\build\toolchain\kokoro-venv\Scripts\python.exe -B server.py
```
