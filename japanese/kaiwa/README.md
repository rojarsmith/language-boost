# 聲日和 V4.0

在這台 Windows 電腦雙擊 [start.cmd](start.cmd)，開啟 [練習頁](http://127.0.0.1:8766/)。如果網頁仍停在舊版，請重新整理。保留啟動服務的視窗，結束服務可按 Ctrl+C。VOICEVOX 是獨立的本機程序。

## 多人日語

1. 先選「多人日語」，再選專案會議、居酒屋聚餐、多人面試或自選組合。可改寫情境、難度，按姓名加入或移除角色，排第一位的角色主持。支援 2～5 位 AI 加上你。
2. 在對話區點角色姓名可試聽。選每輪 1 位至全員發言，預設 2 位。開始後可在「下一位發言者」點名，或在回答中說出角色名。系統優先採用下拉選單，其次比對姓名，否則接著上一位輪替。
3. 送出後，各角色共用 LM Studio 的同一個模型，順序讀取前面的發言。播放時會標示發言人。停止播放或插話可取消待播音訊，該輪文字仍可繼續產生並保存。按個別姓名只重播該句，按「重播」可重聽最近一輪。
4. 可查提示、修正辨識文字、重新開啟紀錄續練，或結束後查看報告。每次回答算一輪，與 AI 接話人數無關。多人只使用角色的說話風格與本場近期對話，不會讀入一對一私人記憶，也不會把群聊寫入一對一記憶。
5. 固定日語聲線使用 16 個不同的 VOICEVOX 說話者 ID，各自指定語速和語調。多人需要本機 VOICEVOX。英語、任務及 Qwen 情感試驗保留在一對一模式。

## 練習工具

- **對話練習**：選「自由對話」或八項日語任務。每個任務指定角色，包含三個目標與一個突發狀況。進度以關鍵詞估計，結束前可以勾選修正。可在「角色記憶與互動方式」保存背景與說話風格。這些設定依角色與語言分開，清空後再儲存即可移除。
- **聲音選擇**：日語預設 VOICEVOX，可選 Qwen3-TTS VoiceDesign 的溫柔、開心、關心或嚴肅。模型依提示生成，音色可能變動。一般回答經 LM Studio 串流，收到標點就排入合成與播放。開場、提示和報告仍整段產生。
- **發音實驗室**：先播放示範，再錄製跟讀。可比較兩段錄音、發聲時長、相對音高和辨識文字。圖形用自相關估算基頻，依各自中位音高換算半音，沒有做音素對齊或發音評分。下方可以用同一句話比較三種合成設定。
- **錯題複習**：在練習紀錄下方輸入原句並按「請老師改寫」。結束練習後也會比對五種常見錯誤。請核對原意再加入卡片。答錯當天重練，答對則依次間隔 1、3、7、14、30 天，之後每 30 天複習。刪除對話也會刪除其任務和卡片。
- **學習儀表板**：查看完成次數、任務數、練習日統計、到期卡片與 GPU 狀態。延遲顯示本分頁最近 30 輪內有數值的平均值。首字與首段播放從送出文字開始計算，未包含收音及語音辨識。

## 陪練流程

1. 選角色、語言和難度，使用預設情境或改寫自己的題目。按「開始新對話」聽第一句。
2. 戴耳機，按「開啟免按鍵」並允許麥克風。收音時可直接打斷播放，Silero VAD 偵測停頓約 0.58 秒後送出。長句每約 5 秒嘗試預覽辨識，超過約 7 秒會在較短的停頓處斷句，單段最多 30 秒。背景音可能干擾收音。按「關閉免按鍵」釋放麥克風。
3. 需要檢查辨識結果時，切回手動「錄音」，停止後可改字再送出。可按「重播」「看原文」或「中文提示」。
4. 按「結束練習」關閉收音並自動產生文字報告和記憶。未結束便關閉分頁時，已完成的對話輪次會保存，從「練習紀錄」選取後按「查看／續練」。沒有回答的練習只會顯示統計，不建立記憶。
5. 同角色、同語言下次最多讀取四次記憶（最近兩筆，另依字詞重疊比對舊紀錄），每次包含情境與最後兩句回答的節錄。預設初級日語開場固定，後續回應才使用記憶。報告參考最多十筆分布於整段練習的回答，每筆取前 120 字元。統計涵蓋全部已送出且取得回覆的回答。請用「刪除」移除單次對話、該次記憶與報告。

若聽寫有誤，請先關閉免按鍵，按回答下方「修正辨識文字」，再結束練習。修正會影響後續對話、報告和記憶，已產生的角色回覆會保留。

預設文字資料庫在 `%LOCALAPPDATA%\Kaiwa\practice.sqlite3`，沒有加密。錄音在記憶體處理。麥克風透過本機 WebSocket 傳送 16 kHz 單聲道，Silero VAD v6 使用 faster-whisper 內附的 ONNX 模型。語音辨識、模型改寫與摘要可能出錯，報告不評定發音或音高。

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
| 凜 | 京都散步、約會 | VOICEVOX:琴詠ニア |
| 陽菜 | 校園生活 | VOICEVOX:満別花丸 |
| 真由 | 同事、午餐聊天 | VOICEVOX:東北ずん子 |
| 彩香 | 咖啡店點餐 | VOICEVOX:あいえるたん |
| 莉子 | 業務談判 | VOICEVOX:中部つるぎ |
| 智子 | 經營決策 | VOICEVOX:夜語トバリ |
| Sophia | 跨國專案協調 | VOICEVOX:黒沢冴白 |
| 美玲 | 台日工作文化 | VOICEVOX:東北イタコ |

角色背景和用語由模型控制，不保證特定地方或國籍口音。可另選四種 Kokoro 日語聲音或切換英語使用美式與英式聲音。若要對外發表音訊，請先查看 [VOICEVOX 及各音源的條款](https://voicevox.hiroshiba.jp/term/)。

## 本機環境

- 開啟頁面時背景預載 Whisper 和 Silero，選角時初始化所選的 VOICEVOX 音源。服務在記憶體保留最近 96 個不同的合成片段供重播，重新啟動服務即清除。這些片段不含麥克風錄音。
- 啟動檔只在 Qwen 尚未載入時設定 GPU 卸載比例。GPU 0 剩餘至少 8000 MiB 時使用 0.85，否則使用 0.45。可用 KAIWA_GPU 覆寫。若希望留更多顯存給 Qwen3-TTS，可在載入語言模型前調低比例。

- 額外需要 websockets、onnxruntime 和支援 WebSocket 的 uvicorn。GPU 指標取自 nvidia-smi。
- 選用 Qwen3-TTS 時，模型預設讀取 .tmp/peakline-voice-design，額外套件讀取 .tmp/peakline-qwen/Lib/site-packages。KAIWA_TTS 可改指定模型資料夾。預設由 PyTorch 檢查剩餘顯存，大於 6 GiB 才選 CUDA，否則用 CPU。KAIWA_TTS_DEVICE 可指定 cpu 或 cuda:0。閒置 180 秒後釋放情感模型。

- LM Studio 在 127.0.0.1 的 1234 埠提供 qwen/qwen3.5-9b。啟動檔會嘗試載入模型，設定 4096 上下文、部分 GPU 卸載和 60 分鐘閒置期限。
- [VOICEVOX Engine 0.26.2](https://github.com/VOICEVOX/voicevox_engine/releases/tag/0.26.2) Windows CPU 版解壓到專案根目錄的 `.tmp/voicevox/windows-cpu/run.exe`，啟動檔在 50021 埠使用該引擎。若引擎未啟動，頁面會列出 Kokoro 選項。
- 預設使用本機 kokoro-venv，可用 KAIWA_PYTHON 指定其他 Python。需要 FastAPI、uvicorn、numpy、torch、kokoro 0.9.4、misaki 0.9.4 和 faster-whisper 1.2.1。
- Whisper large-v3-turbo 使用 CPU int8。Kokoro 使用 CPU。兩者讀取本機 Hugging Face 快取，包含 Kokoro 英語聲音 af_heart、af_bella、bf_emma。
- .tmp/ja-deps 存放 pyopenjtalk-plus、fugashi、jaconv、mojimoji、unidic-lite。另可沿用 .tmp/jp-tts-engine 的依賴。請保留 .tmp/ja-voices 下的 jf_alpha.pt、jf_tebukuro.pt、jf_gongitsune.pt、jf_nezumi.pt。可從 [Kokoro 語音庫](https://huggingface.co/hexgrad/Kokoro-82M/tree/main/voices) 取得。
- 模型、引擎與依賴不隨 Git 提交。清除 .tmp 或移機後請還原資源。

## 隔離測試

使用同一個 Python 環境執行 `python -B test_practice.py` 可在暫存資料庫驗證角色、跨次記憶、逐字稿修正及 100 輪模擬對話。此測試使用固定模型回覆。

需 Chrome、Node 的 playwright 套件、FFmpeg、已啟動的 LM Studio 和 VOICEVOX。在本目錄另開 PowerShell 執行以下命令，另用終端依序執行 `node test.cjs`、`node test_v3.cjs` 和 `node test_v4.cjs`。設置 `$env:TEST_EMOTION="1"` 可在 V3 測試中額外執行三種聲音比較。測試使用合成音檔模擬麥克風。

```powershell
$env:KAIWA_PORT='8767'
$env:KAIWA_DB="$PWD\..\..\.tmp\kaiwa-test.sqlite3"
C:\my\build\toolchain\kokoro-venv\Scripts\python.exe -B server.py
```
