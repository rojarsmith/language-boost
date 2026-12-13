# 聲日和

在這台 Windows 電腦雙擊 [start.cmd](start.cmd)，開啟 [本機練習頁](http://127.0.0.1:8766/)。啟動服務的命令視窗要保持開啟，用 Ctrl+C 停止。若服務已經執行，啟動檔會直接開啟頁面。

1. 選擇角色、難度和情境，可自行輸入情境。變更角色、語言或情境會清空對話。
2. 按「開始新對話」。日語初級內建九句情境開場，其他開場和後續對答由本機模型產生。
3. 先聽再說。可調整速度、重播最後一句、顯示原文或查看中文提示與示範回答。
4. 允許麥克風後按「錄音」，說完按「停止錄音」。每次最多 30 秒。確認辨識文字再按「送出」。也可打字。

例如主管問「昨日の作業はどこまで進みましたか？」時，可以試答「昨日はテストまで終わりました。今日は結果をまとめます。」

對話只保留在分頁記憶體，每次最多送最近五輪給本機 LM Studio。練習服務不寫入錄音。語音辨識可能自動修正發音或漏字，無法據此判斷音高重音是否正確。模型的文法建議和翻譯也可能有誤。

## 這台電腦的執行環境

- LM Studio 在 127.0.0.1 的 1234 埠提供 qwen/qwen3.5-9b。啟動檔會嘗試載入模型，設定 4096 上下文和 20 分鐘閒置期限。
- 預設使用本機 kokoro-venv，可用 KAIWA_PYTHON 指定其他 Python。需要 FastAPI、uvicorn、numpy、torch、kokoro 0.9.4、misaki 0.9.4 和 faster-whisper 1.2.1。
- Whisper large-v3-turbo 使用 CPU int8。Kokoro 使用 CPU。兩者都讀取現有 Hugging Face 快取，包含 Kokoro 英語聲音 af_heart、af_bella、bf_emma。
- 專案根目錄的 .tmp/ja-deps 存放 pyopenjtalk-plus、fugashi、jaconv、mojimoji、unidic-lite。另可沿用 .tmp/jp-tts-engine 的依賴。請保留 .tmp/ja-voices 下的 jf_alpha.pt、jf_tebukuro.pt、jf_gongitsune.pt、jf_nezumi.pt。可從 [Kokoro 語音庫](https://huggingface.co/hexgrad/Kokoro-82M/tree/main/voices) 取得。四個日語女聲沒有國別口音標籤。
- 以上環境與模型不隨 Git 提交。若清除 .tmp 或移至其他電腦，需要還原這些資源。
- 測試需安裝 Chrome 和 Node 的 playwright 套件。服務啟動後，在本目錄執行 `node test.cjs`，使用合成音檔模擬麥克風。
