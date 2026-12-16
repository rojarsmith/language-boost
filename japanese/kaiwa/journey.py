"""Ninety linked scenes. Column format is validated when loading the syllabus."""
import json
import re
import routes

# title | actor | setting | opening | complication | three objectives, model answers and lexical cues
DATA = """成田機場入境|hr|station|日本にはどのような目的で来ましたか？|請確認住宿地址|說明目的/仕事で来ました。/仕事|說停留期/一年の予定です。/年|確認住處/東京のホテルに泊まります。/ホテル
前往市區|mayu|train|どちらの駅まで行きますか？|直達列車停駛，改乘其他路線|說出目的地/新宿までお願いします。/新宿|問轉乘/どこで乗り換えますか？/乗り換|確認月台/何番線ですか？/番線
旅館入住|ayaka|cafe|ご予約のお名前をお願いします。|原本房型客滿|報姓名/陳と申します。/申します|確認晚數/三泊です。/泊|要求禁菸房/禁煙の部屋をお願いします。/禁煙
租屋看房|sales|office|お部屋の条件を教えてください。|電車站附近的物件超出預算|說明預算/家賃は八万円までです。/家賃|交通條件/駅から十分以内がいいです。/駅|問看房/内見できますか？/内見
區公所辦理登記|client|office|今日はどのようなご用件ですか？|申請書少填一欄|說明來意/転入届を出したいです。/転入|問填寫處/どこに書きますか？/書き|確認文件/この書類でいいですか？/書類
開設銀行帳戶|director|office|口座のご利用目的は何ですか？|要求補出示身分證件|說明用途/給料の受け取りです。/給料|詢問證件/身分証は必要ですか？/身分証|確認費用/手数料はいくらですか？/手数料
申辦手機門號|sales|cafe|毎月どれくらいデータを使いますか？|優惠只適用一年合約|說明用量/月に十ギガです。/ギガ|確認綁約/契約期間は何か月ですか？/契約|選擇方案/このプランにします。/プラン
第一天報到|hr|office|新しい部署で自己紹介をお願いします。|臨時需要向全組介紹自己|打招呼/はじめまして。/はじめ|介紹專業/開発を担当します。/担当|表達期待/よろしくお願いします。/よろしく
領取工作設備|meiling|office|パソコンの設定は終わりましたか？|權限申請尚未核准|描述進度/設定は終わりました。/設定|回報問題/ログインできません。/ログイン|請求協助/確認をお願いします。/確認
午餐邀約|mayu|cafe|お昼、一緒に食べに行きませんか？|餐廳排隊三十分鐘|接受邀約/ぜひ行きたいです。/ぜひ|提議餐點/ラーメンはどうですか？/ラーメン|另提方案/別のお店にしましょう。/別
確認遠端規定|manager|online|今週の勤務予定を教えてください。|星期三全員都得進辦公室|說明計畫/在宅勤務を希望します。/在宅|調整日期/木曜日に変更します。/曜日|確認出席/水曜日は出社します。/出社
歡迎會致詞|director|bar|新しい仲間に一言お願いします。|有人問你過去的經驗|致謝/ありがとうございます。/ありがと|分享經驗/台湾で働いていました。/台湾|說目標/チームに貢献したいです。/貢献
晨會進度報告|manager|office|昨日の進捗はいかがですか？|測試時間縮短一天|報進度/設計が完了しました。/完了|說明風險/テストが心配です。/テスト|提對策/先に確認します。/確認
技術審查|engineer|online|どうしてこの設計にしたのですか？|舊版本相容性出問題|解釋設計/負荷を減らすためです。/負荷|說明驗證/動作を検証しました。/検証|提出回退/旧版に戻します。/戻
處理故障電話|client|phone|画面が動かないのですが。|客戶無法重新啟動|致歉/申し訳ありません。/申し訳|詢問狀況/いつからですか？/いつ|承諾回電/折り返しお電話します。/電話
協商延後交期|manager|office|金曜日の納品に間に合いますか？|展示時間不能改期|解釋原因/不具合が見つかりました。/不具合|提出替代/デモ版を用意します。/デモ|承諾日期/月曜日までに納品します。/曜日
交接跨國專案|sophia|online|次の担当者に何を伝えますか？|時區不同需要重排時間|說明負責人/私が担当です。/担当|釐清時差/日本時間の朝です。/時間|確認文件/資料を共有します。/資料
週末約會|partner|rain|今度の休み、何したい？|戶外活動因下雨取消|約時間/土曜日はどう？/曜日|提室內方案/映画にしよう。/映画|約碰面/駅で会おう。/駅
京都散步|rin|station|今日はどこから歩こうか？|公車路線臨時變更|選目的地/お寺に行きたいな。/寺|改交通/電車を使おう。/電車|提休息/少し休もう。/休
大阪美食之夜|aoi|bar|何食べたい？|第一間店已客滿|點餐/たこ焼きがいいな。/たこ焼|詢問等候/何分待ちかな？/待|決定下一站/次の店に行こう。/次
交換語言心得|emily|cafe|日本語の勉強で何が難しいですか？|對方希望一起練習|說弱點/敬語が難しいです。/敬語|舉例/例えば電話です。/例えば|約練習/一緒に練習しましょう。/練習
電車上遺失錢包|mayu|station|どんな物をなくしましたか？|站務人員追問車廂位置|說明物品/財布をなくしました。/財布|描述外觀/黒い革の財布です。/黒|說車廂/三号車にいました。/号車
雨天改行程|hina|rain|雨が強いね、どうしよう？|原訂場館休館|說明天氣/雨がやまないね。/雨|提替代/水族館はどう？/水族館|通知朋友/みんなに連絡するね。/連絡
商店退換貨|ayaka|cafe|商品のどこに問題がありますか？|沒有相同尺寸庫存|說明瑕疵/傷があります。/傷|出示收據/レシートがあります。/レシート|要求退款/返金をお願いします。/返金
臨時取消預約|sales|phone|ご予約の変更でしょうか？|需確認取消費用|提出取消/予約を取り消したいです。/予約|問費用/キャンセル料はかかりますか？/料|重新預約/来週に変更できますか？/来週
產品簡報|director|office|この提案の一番の利点は何ですか？|主管只給三十秒總結|說優點/時間を短縮できます。/短縮|給數據/二割削減できます。/割|請求決策/承認をお願いします。/承認
客戶議價|client|phone|もう少し安くなりませんか？|客戶要求八折|釐清預算/ご予算はいくらですか？/予算|協商範圍/機能を絞りましょう。/機能|提出報價/見積もりを送ります。/見積
技術面試|engineer|online|一番難しかった課題は何ですか？|追問一個失敗案例|描述課題/性能が課題でした。/性能|說明作法/処理を改善しました。/改善|反思學習/失敗から学びました。/学
職涯談判|hr|office|次の仕事で何を重視しますか？|預算限制無法立即加薪|表達目標/成長を重視します。/成長|談薪資/給与を相談したいです。/給与|確認時間/半年後に見直せますか？/半年
東京生活總結|teacher|cafe|この一か月で、何が一番印象に残りましたか？|追問明年要挑戰的事情|回顧生活/生活に慣れました。/生活|分享工作/仕事が楽しいです。/仕事|展望未來/来年も挑戦します。/来年"""


def parse(line):
    title, actor, env, opening, twist, *goals = line.split("|")
    return dict(title=title, actor=actor, env=env, opening=opening, twist=twist,
                goals=[tuple(g.split("/")) for g in goals])


DAYS = {f"day{i}":parse(line) for i,line in enumerate(DATA.splitlines(),1)}


routes.extend(DAYS)


def spec(key):
    d = DAYS[key]
    return d["actor"], d["title"], d["twist"], d["goals"]


def progress(con):
    rows = con.execute("""SELECT sid,name,overrides,lines,report FROM tasks
        JOIN sessions ON sid=id WHERE name LIKE 'day%' ORDER BY sessions.rowid""")
    result = {}
    for r in rows:
        key = r["name"]
        if key not in DAYS:
            continue
        answers = json.loads(r["lines"])[1::2]
        overrides = json.loads(r["overrides"])
        points = sum(overrides.get(str(i),bool(re.search(pattern," ".join(answers))))
                     for i,(_,_,pattern) in enumerate(DAYS[key]["goals"]))
        won = bool(r["report"] and answers and points==3)
        old = result.get(key,{})
        result[key] = dict(sid=r["sid"], active=not r["report"], points=points,
                           won=won or old.get("won",False),
                           decision=overrides.get("branch") if won else old.get("decision"),
                           outcome=answers[-1][:90] if won else old.get("outcome",""))
    return result


def episode(con, key):
    state = progress(con)
    i = int(key[3:])
    previous = state.get(f"day{i-1}",{})
    d = DAYS[key]
    return dict(day=i, previous=previous.get("outcome",""), env=d["env"], opening=d["opening"])
