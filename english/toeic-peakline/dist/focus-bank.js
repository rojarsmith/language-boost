const focusQuestions = [
  {
    "id": "focus-time-1",
    "mode": "L",
    "part": 4,
    "skill": "時間變更",
    "material": "Attention, passengers on the harbor shuttle. Your ticket shows a departure time of nine fifteen. A maintenance check will take half an hour longer than planned, so the boat will leave at nine forty-five. Please be on board by nine thirty-five.",
    "prompt": "When will the shuttle leave?",
    "choices": ["At 9:15.","At 9:35.","At 9:45.","At 10:15."],
    "right": 2,
    "why": "原船班是 9:15，廣播改為 9:45 出發。9:35 是登船期限。"
  },
  {
    "id": "focus-time-2",
    "mode": "L",
    "part": 3,
    "skill": "時間變更",
    "material": "Is the lighting rehearsal still at four on Friday?||The stage crew needs the hall then. We've brought the rehearsal forward by an hour. The costume fitting is still at two.||Thanks. I'll tell the cast.",
    "prompt": "When should the cast arrive for the rehearsal?",
    "choices": ["At two.","At three.","At four.","At five."],
    "right": 1,
    "why": "brought forward by an hour 表示提前一小時，原訂四點的彩排改為三點；兩點是試裝。"
  },
  {
    "id": "focus-time-3",
    "mode": "L",
    "part": 4,
    "skill": "時間變更",
    "material": "This is a message for the tenants of Birch House. The water inspection scheduled for Tuesday morning has been moved to Thursday afternoon. The lift inspection on Wednesday will go ahead as planned.",
    "prompt": "When will the water inspection take place?",
    "choices": ["Tuesday morning.","Wednesday morning.","Thursday morning.","Thursday afternoon."],
    "right": 3,
    "why": "先鎖定 water inspection，再聽 moved to 後的新時段 Thursday afternoon。"
  },
  {
    "id": "focus-reply-1",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Could I borrow the label printer for a minute?",
    "prompt": "Choose the best response.",
    "choices": ["The stockroom team has it until noon.","I printed twenty labels yesterday.","The instructions are in small print."],
    "right": 0,
    "why": "對方交代標籤機目前由庫房使用，間接表示現在借不到。"
  },
  {
    "id": "focus-reply-2",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Has the courier picked up the sample case yet?",
    "prompt": "Choose the best response.",
    "choices": ["The samples come in three sizes.","I picked the blue one.","It's still beside the reception desk."],
    "right": 2,
    "why": "箱子仍在櫃檯旁，表示快遞還沒取走。"
  },
  {
    "id": "focus-reply-3",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Would you be able to chair Thursday's budget meeting?",
    "prompt": "Choose the best response.",
    "choices": ["The chairs stack easily.","That's the day of my site visit.","The budget was approved yesterday."],
    "right": 1,
    "why": "答話者提出同日的外勤行程，暗示無法主持會議。"
  },
  {
    "id": "focus-word-1",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "Guests can adjust the desk lamp's _____ by turning the silver dial.",
    "choices": ["bright","brighten","brightly","brightness"],
    "right": 3,
    "why": "所有格 lamp’s 後面需要名詞作為 adjust 的受詞，因此選 brightness（亮度）。"
  },
  {
    "id": "focus-word-2",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "The archive boxes were labeled _____ so volunteers could find each file.",
    "choices": ["consistent","consistently","consistency","consist"],
    "right": 1,
    "why": "空格修飾動作 labeled，要用副詞 consistently（一致地）。"
  },
  {
    "id": "focus-word-3",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "The new handrail makes the rooftop walkway _____ for visitors.",
    "choices": ["access","accessibly","accessible","accessibility"],
    "right": 2,
    "why": "make + 受詞 + 形容詞，用 accessible 描述步道加裝扶手後的狀態。"
  },
  {
    "id": "focus-docs-1",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Tool library notice — Drill rental costs $8 per day. Members pay half the daily rate. A $15 deposit is collected once per rental and returned when the drill comes back.||Pickup slip — Member: Ana Cruz. Item: cordless drill. Rental period: three days. No payment received yet.",
    "prompt": "How much must Ana pay at pickup, including the deposit?",
    "choices": ["$12","$19","$27","$39"],
    "right": 2,
    "why": "取件單顯示 Ana 是會員且租三天。每日 8 元打五折後，3 × 4 加上一次押金 15，共 27 元。"
  },
  {
    "id": "focus-docs-2",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Print studio pickup notice — Blue receipts: collect posters at the west counter. Green receipts: collect them at the east counter. Both counters close at six.||Message from Kai — I have a green receipt for the five posters. I'll arrive at five thirty. Could you tell me where to go?",
    "prompt": "Where should Kai go to collect the posters?",
    "choices": ["The west counter.","The east counter.","The loading dock.","The main office."],
    "right": 1,
    "why": "訊息提供綠色收據的線索，取件公告把綠色收據對應到東側櫃檯。"
  },
  {
    "id": "focus-docs-3",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Bakery delivery schedule — North route: Monday and Thursday. South route: Tuesday and Friday. Orders must be placed by noon on the day before delivery.||Order message — Sent Wednesday at 2 p.m. Please send six trays to our North route shop on the earliest available delivery day.",
    "prompt": "On which day can the bakery first deliver this order?",
    "choices": ["Thursday of this week.","Friday of this week.","Monday of next week.","Tuesday of next week."],
    "right": 2,
    "why": "北線週一、四配送。週三下午兩點已過週四配送的截單時間，下一個可送日為下週一。"
  }
];
