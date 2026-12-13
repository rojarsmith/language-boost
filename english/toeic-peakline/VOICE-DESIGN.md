# Peakline 本機情境會話

在 Windows 執行 `start-studio.cmd`，開啟 [情境會話](http://127.0.0.1:8765/studio.html)。預設使用「固定音色」和「自動 · 依對話內容」。按「朗讀」聽開場白，或直接回答。切換聲音設定會保留對話。

- 固定音色使用 [Qwen3-TTS Base 0.6B](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-0.6B-Base) 和 [faster-qwen3-tts](https://github.com/andimarafioti/faster-qwen3-tts) 0.3.2。需要 CUDA。每位角色使用 `voices/` 內各自的合成參考錄音與逐字稿，這三段錄音由本機 VoiceDesign 生成。首次合成會建立 CUDA Graphs，後續請求重用計算圖與參考特徵。可用 `PEAKLINE_BASE_MODEL` 指定模型路徑。
- 回覆與語氣由 LM Studio 在同一輪生成。開場白依情境預設語氣，未知標籤使用角色原聲。重播時可手動指定情緒，切回自動會恢復每句原先的語氣。語氣控制是提示，實際表現與聲線仍可能隨句子變化。
- 需要變更口音時切換到 VoiceDesign。Kokoro 可用於快速聆聽，不使用情緒提示。

## 免按鍵通話

選好夥伴後按「開始免按鍵對話」，允許使用麥克風。此模式會切換到固定音色。全新的對話由夥伴先說開場白，若已有對話，則直接開始聆聽。可在對方說話時插話。按「結束對話」或離開頁面會釋放麥克風。切換到其他分頁時通話仍可能繼續，請主動掛斷。

瀏覽器每 20 毫秒檢查音量，保留開頭約 280 毫秒，約 100 毫秒的持續語音會中斷目前的回覆。停頓約 0.9 秒或單次發言達 40 秒就自動送出。建議使用耳機，喇叭回音與背景聲都可能誤觸插話。說話中途若需要較長的思考時間，可使用手動錄音。

Whisper 先辨識整段發言，LM Studio 生成一則完整文字後，Qwen3-TTS 分段合成並傳送 24 kHz 單聲道 PCM。瀏覽器在收到首段後就開始排程播放。插話會停止播放並取消舊請求，已顯示的逐字稿仍保留。第一次啟動模型需要暖機，伺服器會在生成下一塊音訊時檢查取消狀態。

## 每位夥伴的記憶

預設在目前瀏覽器的 localStorage 依角色分開保存最近 100 則不同的使用者發言，每則最多 300 字元。只保存已收到文字回覆的發言，包含自動辨識結果。錄音不寫入檔案。每一輪最多選取六則近期與關鍵字相符的記憶作為背景，模型不一定能準確回想每件事。

展開角色名稱下的「記憶」可暫停讀寫、逐筆刪除或清空。清除長期記憶後若也要清掉當前對話，請按「重新開始」。共用同一瀏覽器設定檔的人可以查看記憶，使用不同瀏覽器、連接埠或主機名稱時則不共用。清除網站資料會移除所有角色記憶。

## 模型與環境

- 本機已有模型時不必重新安裝。若換電腦或清除專案根目錄的 `.tmp`，可在 PowerShell 執行 `.\setup-voice-design.ps1`。腳本只安裝新增的語音相依套件與約 7 GB 的模型檔案。
- 需要原本的 Peakline Kokoro 環境、LM Studio、Qwen3.5 9B、Whisper turbo 和 Python 3.13。安裝腳本使用已安裝 huggingface_hub 的 Python，啟動檔使用 `PEAKLINE_PYTHON` 指向 Kokoro 環境。兩者應使用相同的 Python 次版本。
- 這台機器實測使用 PyTorch 2.7.0+cu128、Transformers 4.57.6、Accelerate 1.12.0、qwen-tts 0.1.1。沿用現有 Transformers，與 qwen-tts 宣告的 4.57.3 略有差異。直接呼叫推論 API，不需要啟動 Gradio。缺少 SoX 執行檔或 FlashAttention 時可能出現警告，此處使用 PyTorch SDPA 與 WAV 輸出。
- 模型來源為 [Qwen3-TTS VoiceDesign 1.7B](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign)。可用 `PEAKLINE_QWEN_MODEL` 指定本機模型資料夾，`PEAKLINE_QWEN_DEVICE` 可設為 `auto`、`cpu` 或 `cuda:0`。修改後需重啟服務。

## 效能與限制

首次生成會載入模型，之後常駐至服務關閉。只有 VoiceDesign 會依顯存自動選 GPU 或 CPU，且只有它使用 `PEAKLINE_QWEN_DEVICE`。若顯存不足，重啟服務並選用 Kokoro。按相同設定重播時瀏覽器會重用近期的合成結果。切回快速模式不會卸載已載入的模型。

角色音色由文字描述與固定亂數種子引導。不同句子可能有音色漂移，口音與情緒設定也可能沒有明顯效果。英式聽力練習可搭配快速模式的 Victoria 比較。

## 測試

啟動服務並設定 Playwright 後，在此目錄執行以下 PowerShell 指令。

```powershell
$env:PEAKLINE_QWEN = '1'
$env:PEAKLINE_STUDIO = '1'
node --test --test-concurrency=1 tests/studio.cjs tests/live.cjs
```
