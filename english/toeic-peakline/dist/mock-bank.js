const mockQuestions = [
  {
    "id": "ma01",
    "mode": "L",
    "part": 2,
    "skill": "地點詢問",
    "material": "Where should the volunteers leave their coats?",
    "prompt": "Choose the best response.",
    "choices": [
      "Until five thirty.",
      "In the lockers downstairs.",
      "There are twelve volunteers."
    ],
    "right": 1,
    "why": "Where 問的是地點，應把外套放在樓下的置物櫃。"
  },
  {
    "id": "ma02",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Has the replacement scanner arrived yet?",
    "prompt": "Choose the best response.",
    "choices": [
      "It scans both sides.",
      "A replacement badge.",
      "The tracking page still says it is in transit."
    ],
    "right": 2,
    "why": "in transit 表示運送中，間接回答掃描器還沒到。"
  },
  {
    "id": "ma03",
    "mode": "L",
    "part": 3,
    "skill": "辨認原因",
    "material": "Could you put the samples on the back shelf?||I would, but the paint there is still wet. I can put them on the front table for now.",
    "prompt": "Why does the second speaker suggest a different location?",
    "choices": [
      "The shelf was recently painted.",
      "The samples are too heavy.",
      "The front table is wet.",
      "The shelf is already full."
    ],
    "right": 0,
    "why": "still wet 指架上的油漆還沒乾，因此暫時改放前桌。"
  },
  {
    "id": "ma04",
    "mode": "L",
    "part": 3,
    "skill": "下一步行動",
    "material": "Do you have the final guest list?||Almost. Two guests have not confirmed.||Then send me the names you have, and we can add the others later.",
    "prompt": "What is the second speaker asked to do first?",
    "choices": [
      "Cancel two invitations.",
      "Call every guest.",
      "Wait for both replies.",
      "Share the current list."
    ],
    "right": 3,
    "why": "send me the names you have 是先寄現有名單，剩下的名字之後再補。"
  },
  {
    "id": "ma05",
    "mode": "L",
    "part": 4,
    "skill": "公告細節",
    "material": "Attention, passengers. The train on platform seven is for Riverside. If you are traveling to West Hill, stay on platform five. Your train will arrive in ten minutes.",
    "prompt": "Where should West Hill passengers wait?",
    "choices": [
      "Platform ten.",
      "Platform five.",
      "Platform seven.",
      "At Riverside."
    ],
    "right": 1,
    "why": "seven 是往 Riverside 的月台，往 West Hill 的乘客要留在五號月台。"
  },
  {
    "id": "ma06",
    "mode": "L",
    "part": 4,
    "skill": "例外條件",
    "material": "During the library renovation, members can return books through the side gate. Please bring borrowed tablets to the service desk, however, so that staff can check the equipment.",
    "prompt": "Which items must go to the service desk?",
    "choices": [
      "All new books.",
      "Membership cards.",
      "Borrowed tablets.",
      "Renovation tools."
    ],
    "right": 2,
    "why": "however 引出例外。平板要交到服務櫃台，讓工作人員檢查。"
  },
  {
    "id": "ma07",
    "mode": "R",
    "part": 5,
    "skill": "主動詞時態",
    "material": "",
    "prompt": "The technician _____ the broken switch last Thursday.",
    "choices": [
      "replaced",
      "replacement",
      "replaces",
      "replacing"
    ],
    "right": 0,
    "why": "last Thursday 指過去的明確時間，動詞要用過去式 replaced。"
  },
  {
    "id": "ma08",
    "mode": "R",
    "part": 5,
    "skill": "詞性選擇",
    "material": "",
    "prompt": "Please read the instructions _____ before assembling the stand.",
    "choices": [
      "care",
      "careful",
      "carefulness",
      "carefully"
    ],
    "right": 3,
    "why": "修飾 read 這個動作要用副詞 carefully。"
  },
  {
    "id": "ma09",
    "mode": "R",
    "part": 6,
    "skill": "篇章銜接",
    "material": "The roof garden will be closed this weekend for repairs. _____. Normal access will resume on Monday.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "The plants arrived yesterday.",
      "Please use the ground-floor courtyard during this period.",
      "The garden opened ten years ago.",
      "The roof has a fine view."
    ],
    "right": 1,
    "why": "this period 指屋頂關閉的週末。提供替代空間，才與前後的通知相連。"
  },
  {
    "id": "ma10",
    "mode": "R",
    "part": 6,
    "skill": "邏輯關係",
    "material": "Thank you for requesting a booth. We have received your application. _____, we still need a copy of your insurance certificate before we can confirm the booking.",
    "prompt": "Which word best fills the gap?",
    "choices": [
      "Therefore",
      "Similarly",
      "However",
      "Otherwise"
    ],
    "right": 2,
    "why": "已收到申請，但確認前仍缺文件，兩句是轉折關係。"
  },
  {
    "id": "ma11",
    "mode": "R",
    "part": 7,
    "skill": "單篇細節",
    "material": "Workshop reminder • Please bring a laptop. Power cables will be provided. The optional printed workbook costs $8; a digital copy is included with registration.",
    "prompt": "What can registered participants get without an extra charge?",
    "choices": [
      "A printed workbook.",
      "A laptop.",
      "A parking pass.",
      "A digital workbook."
    ],
    "right": 3,
    "why": "included with registration 表示電子版已含在報名費中。紙本另付八元。"
  },
  {
    "id": "ma12",
    "mode": "R",
    "part": 7,
    "skill": "文件整合",
    "material": "Policy • Express delivery is available only for in-stock items ordered before 2 p.m.\nOrder record • Placed 1:15 p.m. Item: desk lamp. Stock status: awaiting next shipment.",
    "prompt": "Why is this order ineligible for express delivery?",
    "choices": [
      "The lamp is currently unavailable.",
      "The order was placed too late.",
      "The order is too small.",
      "The address is missing."
    ],
    "right": 0,
    "why": "下單時間符合要求，但庫存狀態是等待下一批到貨，未符合 in-stock 條件。"
  },
  {
    "id": "mb01",
    "mode": "L",
    "part": 2,
    "skill": "時間詢問",
    "material": "When are the new uniforms being delivered?",
    "prompt": "Choose the best response.",
    "choices": [
      "The blue jackets.",
      "At the loading dock.",
      "Early next Wednesday."
    ],
    "right": 2,
    "why": "When 問時間。Early next Wednesday 表示下週三一早。"
  },
  {
    "id": "mb02",
    "mode": "L",
    "part": 2,
    "skill": "回應建議",
    "material": "Why don’t we move the training session online?",
    "prompt": "Choose the best response.",
    "choices": [
      "Good idea. I will send everyone a link.",
      "The line ends here.",
      "It moved very slowly."
    ],
    "right": 0,
    "why": "Why don’t we 是提出建議，寄連結是接受線上授課的合理回應。"
  },
  {
    "id": "mb03",
    "mode": "L",
    "part": 3,
    "skill": "修正資訊",
    "material": "I see the tour begins at the museum entrance.||That was the original plan. The guide will meet us at the fountain instead.",
    "prompt": "Where will the group meet the guide?",
    "choices": [
      "At the museum entrance.",
      "At the station.",
      "Inside the gallery.",
      "At the fountain."
    ],
    "right": 3,
    "why": "instead 之後才是確定的集合處，入口是原先安排。"
  },
  {
    "id": "mb04",
    "mode": "L",
    "part": 3,
    "skill": "推論意圖",
    "material": "Should I buy six more tickets for the afternoon show?||Let me check how many colleagues are still coming before you do that.",
    "prompt": "What does the second speaker want the first speaker to do?",
    "choices": [
      "Choose the morning show.",
      "Wait before purchasing tickets.",
      "Contact the theater immediately.",
      "Buy six tickets now."
    ],
    "right": 1,
    "why": "before you do that 表示先確認出席人數，再決定購票。"
  },
  {
    "id": "mb05",
    "mode": "L",
    "part": 4,
    "skill": "辨認對象",
    "material": "Welcome to the community kitchen. New volunteers should attend a safety talk in Room Three before collecting an apron. Returning volunteers may go straight to the preparation area.",
    "prompt": "Who should go to Room Three?",
    "choices": [
      "All kitchen staff.",
      "Returning volunteers.",
      "First-time volunteers.",
      "Apron suppliers."
    ],
    "right": 2,
    "why": "只有首次服務者要先聽安全講解。Returning volunteers 可直接到備料區。"
  },
  {
    "id": "mb06",
    "mode": "L",
    "part": 4,
    "skill": "承諾與條件",
    "material": "This is a message about your bicycle repair. The brakes are ready, but we need your approval before replacing the worn tire. Please call us by noon if you want to collect the bicycle today.",
    "prompt": "What does the shop need from the customer?",
    "choices": [
      "Permission to replace a tire.",
      "Payment for a new bicycle.",
      "A different pickup address.",
      "A receipt for the brakes."
    ],
    "right": 0,
    "why": "need your approval before replacing 指的是換輪胎前要取得同意。"
  },
  {
    "id": "mb07",
    "mode": "R",
    "part": 5,
    "skill": "介系詞",
    "material": "",
    "prompt": "The temporary entrance will remain open _____ the renovation.",
    "choices": [
      "among",
      "during",
      "onto",
      "along"
    ],
    "right": 1,
    "why": "during 加名詞片語，表示在整修期間。"
  },
  {
    "id": "mb08",
    "mode": "R",
    "part": 5,
    "skill": "被動語態",
    "material": "",
    "prompt": "All travel receipts must _____ with the expense form.",
    "choices": [
      "submit",
      "submitting",
      "submission",
      "be submitted"
    ],
    "right": 3,
    "why": "收據是被提交的文件，must 後面接 be submitted。"
  },
  {
    "id": "mb09",
    "mode": "R",
    "part": 6,
    "skill": "指涉對象",
    "material": "We are offering five travel grants to student presenters. _____ will cover the cost of one return train ticket. Applications close on Friday.",
    "prompt": "Which phrase best fills the gap?",
    "choices": [
      "Each grant",
      "Every train",
      "The deadline",
      "Each presenter’s ticket"
    ],
    "right": 0,
    "why": "前一句引入補助金，接著說明每份補助能支付一張來回車票。"
  },
  {
    "id": "mb10",
    "mode": "R",
    "part": 6,
    "skill": "順序關係",
    "material": "Open the booking page and choose a time slot. _____, enter your contact details. A confirmation will appear after you press Submit.",
    "prompt": "Which word best fills the gap?",
    "choices": [
      "Previously",
      "Instead",
      "Next",
      "Nevertheless"
    ],
    "right": 2,
    "why": "操作步驟依序為選時段、填資料、按送出，Next 表示下一步。"
  },
  {
    "id": "mb11",
    "mode": "R",
    "part": 7,
    "skill": "辨認期限",
    "material": "Staff notice • Send dietary requests by May 4. The banquet is on May 14. Requests received after the deadline will be considered only if the kitchen has the ingredients.",
    "prompt": "What happens to a request received on May 6?",
    "choices": [
      "It is automatically accepted.",
      "It depends on ingredient availability.",
      "It changes the banquet date.",
      "It must be resubmitted on May 14."
    ],
    "right": 1,
    "why": "五月六日已超過四日的截止日，因此要看廚房是否有食材。"
  },
  {
    "id": "mb12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件金額",
    "material": "Rate card • Half-day room rental: $120. Projector: $25. Screen: included with room.\nReservation • One half-day rental with a screen. The presenter is bringing her own projector.",
    "prompt": "How much should the organizer budget for this reservation?",
    "choices": [
      "$25.",
      "$95.",
      "$145.",
      "$120."
    ],
    "right": 3,
    "why": "螢幕已包含在租金中，投影機自行攜帶，因此只需支付半日場租 120 元。"
  },
  {
    "id": "mc01",
    "mode": "L",
    "part": 2,
    "skill": "確認數量",
    "material": "How many name tags should I set aside for visitors?",
    "prompt": "Choose the best response.",
    "choices": [
      "Put them on the chairs.",
      "Six, plus one spare.",
      "At the visitor entrance."
    ],
    "right": 1,
    "why": "How many 問數量。六張再加一張備用，共要留下七張名牌。"
  },
  {
    "id": "mc02",
    "mode": "L",
    "part": 2,
    "skill": "替代方案",
    "material": "Would you like a paper copy of the floor plan?",
    "prompt": "Choose the best response.",
    "choices": [
      "The floor was cleaned yesterday.",
      "A copy shop on Pine Street.",
      "A link to the digital version would be easier."
    ],
    "right": 2,
    "why": "對方問是否需要紙本。回答者表示電子版連結更方便，提出了另一種取得平面圖的方式。"
  },
  {
    "id": "mc03",
    "mode": "L",
    "part": 3,
    "skill": "找出延誤原因",
    "material": "Can we send the new menu to the printer this morning?||The prices are final, but the photographer is still editing the cover image. She promised to send it by noon.",
    "prompt": "What is the team waiting for?",
    "choices": [
      "A finished photograph.",
      "A revised price list.",
      "A printing estimate.",
      "A delivery address."
    ],
    "right": 0,
    "why": "價格已確定。but 之後才是阻礙送印的原因，封面照片仍在編修。"
  },
  {
    "id": "mc04",
    "mode": "L",
    "part": 3,
    "skill": "判讀下一步",
    "material": "My visitor pass expires at five, and the seminar runs until six.||The reception desk can extend it. Show them your registration email before the afternoon break.",
    "prompt": "What should the visitor do?",
    "choices": [
      "Leave the seminar at five.",
      "Request a different seminar.",
      "Print a new invitation at home.",
      "Take proof of registration to reception."
    ],
    "right": 3,
    "why": "櫃檯可以延長通行時間，訪客需要出示報名電郵。proof of registration 改寫了 registration email。"
  },
  {
    "id": "mc05",
    "mode": "L",
    "part": 4,
    "skill": "辨認替代服務",
    "material": "A message for guests at Harbor Lodge. The dining room will open an hour late tomorrow while we inspect the ovens. Guests leaving before seven may collect a packed breakfast from the front desk. Please place your order there tonight.",
    "prompt": "What should guests leaving early do tonight?",
    "choices": [
      "Inspect the dining room.",
      "Order breakfast at reception.",
      "Return their room keys.",
      "Pick up their packed meals."
    ],
    "right": 1,
    "why": "tonight 是預訂的時間，隔天提早離開時才領餐。front desk 與 reception 同義。"
  },
  {
    "id": "mc06",
    "mode": "L",
    "part": 4,
    "skill": "區分必要與選配",
    "material": "Thank you for joining our walking tour. A map is included in your ticket price. If you would like to borrow a headset, leave a ten-dollar deposit with your guide. You will get the money back when you return the headset.",
    "prompt": "Under what condition will a visitor get the deposit back?",
    "choices": [
      "By showing the map.",
      "By buying a second ticket.",
      "By handing back the headset.",
      "By reserving the next tour."
    ],
    "right": 2,
    "why": "押金只適用於借用耳機的人。when you return the headset 說明退還押金的條件。"
  },
  {
    "id": "mc07",
    "mode": "R",
    "part": 5,
    "skill": "比較級",
    "material": "",
    "prompt": "The revised checklist is _____ to follow than the previous version.",
    "choices": [
      "easiest",
      "easily",
      "ease",
      "easier"
    ],
    "right": 3,
    "why": "than 引出比較對象，easy 的比較級是 easier。整句表示修訂後的清單更容易照著做。"
  },
  {
    "id": "mc08",
    "mode": "R",
    "part": 5,
    "skill": "所有格限定詞",
    "material": "",
    "prompt": "Before entering the laboratory, visitors must place _____ bags in a locker.",
    "choices": [
      "their",
      "they",
      "them",
      "theirs"
    ],
    "right": 0,
    "why": "空格後已有名詞 bags，需要用所有格限定詞 their 來表示訪客的包袋。"
  },
  {
    "id": "mc09",
    "mode": "R",
    "part": 6,
    "skill": "對應指示",
    "material": "Please attach a label to each box before the movers arrive. _____. This will help the crew take each box directly to the right office.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "The elevators were installed last year.",
      "We have not chosen a moving company.",
      "Write the destination room number on the label.",
      "Most offices use the same size boxes."
    ],
    "right": 2,
    "why": "後句說搬運人員可以直接找到正確辦公室，因此標籤上要註明目的地房號。"
  },
  {
    "id": "mc10",
    "mode": "R",
    "part": 6,
    "skill": "動作先後",
    "material": "Thank you for sending the draft flyer. Our editor will check the event details this afternoon. _____ she finishes, we will send you the file for final approval.",
    "prompt": "Which word best fills the gap?",
    "choices": [
      "Despite",
      "Once",
      "During",
      "Unless"
    ],
    "right": 1,
    "why": "Once she finishes 表示編輯完成檢查後，就會寄出檔案請對方核准。During 和 despite 不能直接接這個完整子句。"
  },
  {
    "id": "mc11",
    "mode": "R",
    "part": 7,
    "skill": "重述時間要求",
    "material": "Garden Center pickup notice\nOnline orders are held for three days after the pickup email is sent. Need more time? Reply to that email before the hold expires and we can keep the order for two extra days.",
    "prompt": "How can customers extend the pickup period?",
    "choices": [
      "Place a second order.",
      "Pay a storage fee at the center.",
      "Wait for the order to expire.",
      "Reply to the pickup email before the deadline."
    ],
    "right": 3,
    "why": "通知要求在保留期限屆滿前回覆取貨電郵，才能多保留兩天。"
  },
  {
    "id": "mc12",
    "mode": "R",
    "part": 7,
    "skill": "比對數量與包裝",
    "material": "Supply catalog • Sketchbooks are sold in packs of eight. Packs cannot be split.\nInstructor’s note • We expect 27 students. Each needs one sketchbook. There are five unused sketchbooks in the cupboard.",
    "prompt": "What is the smallest number of packs the instructor should order?",
    "choices": [
      "Two.",
      "Three.",
      "Four.",
      "Five."
    ],
    "right": 1,
    "why": "27 人扣掉現有 5 本，還缺 22 本。每包 8 本，2 包不足，3 包共 24 本才夠。"
  },
  {
    "id": "md01",
    "mode": "L",
    "part": 2,
    "skill": "辨認負責人",
    "material": "Who should approve the changes to the lobby display?",
    "prompt": "Choose the best response.",
    "choices": [
      "On the ground floor.",
      "Before the lobby opens.",
      "The branch manager handles that."
    ],
    "right": 2,
    "why": "Who 問的是負責人。handles that 表示分行經理負責處理這件事。"
  },
  {
    "id": "md02",
    "mode": "L",
    "part": 2,
    "skill": "澄清選項",
    "material": "Are these folders for the new hires or for their supervisors?",
    "prompt": "Choose the best response.",
    "choices": [
      "The new hires get them at orientation.",
      "Yes, it was a new folder.",
      "She supervises the night shift."
    ],
    "right": 0,
    "why": "這是二選一的問句。回答說明資料夾要在職前說明會發給新進人員。"
  },
  {
    "id": "md03",
    "mode": "L",
    "part": 3,
    "skill": "數量修正",
    "material": "I ordered thirty mugs for the awards dinner. That should cover everyone, right?||We have thirty guests, but the two hosts need mugs as well. Could you add two to the order?",
    "prompt": "How many mugs are needed in total?",
    "choices": [
      "Two.",
      "Twenty-eight.",
      "Thirty.",
      "Thirty-two."
    ],
    "right": 3,
    "why": "原有三十位賓客，另有兩位主持人也需要杯子，合計三十二個。"
  },
  {
    "id": "md04",
    "mode": "L",
    "part": 3,
    "skill": "間接表達偏好",
    "material": "I found a cheaper flight for the conference, but it lands at midnight.||My presentation starts at eight the next morning. Is the earlier flight still available?",
    "prompt": "Why does the second speaker ask about the earlier flight?",
    "choices": [
      "It costs less.",
      "The speaker has an early commitment.",
      "The conference ends at midnight.",
      "The hotel has canceled the booking."
    ],
    "right": 1,
    "why": "對方提到隔天早上八點就要簡報，因此詢問能較早抵達的航班。"
  },
  {
    "id": "md05",
    "mode": "L",
    "part": 4,
    "skill": "分辨公告對象",
    "material": "This announcement is for exhibitors at the craft fair. You may unload your goods at the south gate until nine. After unloading, move your vehicle to the field behind the hall. The spaces beside the gate must stay clear for other deliveries.",
    "prompt": "Where should exhibitors park after unloading?",
    "choices": [
      "In the field behind the hall.",
      "Beside the south gate.",
      "Inside the exhibition hall.",
      "At the visitor entrance."
    ],
    "right": 0,
    "why": "南門只供卸貨。After unloading 引出下一步，要把車移到會場後方的空地。"
  },
  {
    "id": "md06",
    "mode": "L",
    "part": 4,
    "skill": "依條件採取行動",
    "material": "You have reached Meadow Clinic. If you already have an appointment and only need to change the time, press four. For a copy of a past invoice, press two. To book your first visit, please stay on the line.",
    "prompt": "What should a caller do to reschedule an existing visit?",
    "choices": [
      "Press two.",
      "Wait for an operator.",
      "Press four.",
      "Call back after the visit."
    ],
    "right": 2,
    "why": "reschedule 是重新安排時間，對應 change the time。已有預約且只需改時間的人要按四。"
  },
  {
    "id": "md07",
    "mode": "R",
    "part": 5,
    "skill": "不可數名詞的一致性",
    "material": "",
    "prompt": "The equipment for the outdoor screenings _____ stored in the basement between events.",
    "choices": [
      "are",
      "is",
      "have",
      "were"
    ],
    "right": 1,
    "why": "主詞 equipment 是不可數名詞，即使指多件器材也用單數 is。for the outdoor screenings 是修飾語。"
  },
  {
    "id": "md08",
    "mode": "R",
    "part": 5,
    "skill": "固定搭配",
    "material": "",
    "prompt": "The editor looks forward to _____ the final manuscript next week.",
    "choices": [
      "receive",
      "received",
      "receives",
      "receiving"
    ],
    "right": 3,
    "why": "look forward to 中的 to 是介系詞，後接動名詞 receiving，表示期待收到最終稿件。"
  },
  {
    "id": "md09",
    "mode": "R",
    "part": 6,
    "skill": "篇章對比",
    "material": "All four branches used to close at six. Starting next month, the downtown branch will stay open until eight on weekdays. _____. Please check your branch name before planning an evening visit.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "The other three will keep their current closing time.",
      "All branches will open two hours later.",
      "The downtown branch closed permanently.",
      "A new branch is under construction abroad."
    ],
    "right": 0,
    "why": "下一句提醒讀者確認分店，因為延長營業只適用於市中心分店，其餘三家仍於六點打烊。"
  },
  {
    "id": "md10",
    "mode": "R",
    "part": 6,
    "skill": "字義與語境",
    "material": "We appreciate your feedback on the prototype. Several testers found the handle difficult to grip. The design team will _____ the handle to make it easier to hold. A new sample will be ready in April.",
    "prompt": "Which word best fills the gap?",
    "choices": [
      "invoice",
      "attend",
      "reshape",
      "postpone"
    ],
    "right": 2,
    "why": "測試者反映握把不好握，設計團隊要改變其形狀。reshape 表示重新塑形。"
  },
  {
    "id": "md11",
    "mode": "R",
    "part": 7,
    "skill": "辨識合格對象",
    "material": "Recognition program • Staff may nominate a colleague who has worked here for at least one year. Managers may submit nominations but cannot be nominated. Each nomination must include a short example of the colleague’s work.",
    "prompt": "Who is eligible to receive the award?",
    "choices": [
      "A manager with five years of service.",
      "A technician who joined three years ago and has no management duties.",
      "A new assistant in her first month.",
      "A customer who visits the office every week."
    ],
    "right": 1,
    "why": "獲提名者必須是任職至少一年的非主管員工。服務三年的技術員符合這兩項條件。"
  },
  {
    "id": "md12",
    "mode": "R",
    "part": 7,
    "skill": "比對行程與票種",
    "material": "Ferry schedule • Island departures: 8:20, 10:20, 12:20. Boarding closes ten minutes before each departure.\nTicket email • Your ticket is valid for the 10:20 departure only. To change sailings, visit the ticket office before boarding closes.",
    "prompt": "When does boarding close for this passenger’s booked sailing?",
    "choices": [
      "8:10.",
      "10:20.",
      "12:10.",
      "10:10."
    ],
    "right": 3,
    "why": "票券指定搭乘 10:20 的船班，登船在十分鐘前的 10:10 截止，因此換班須在 10:10 之前辦理。"
  },
  {
    "id": "me01",
    "mode": "L",
    "part": 2,
    "skill": "頻率詢問",
    "material": "How often does the florist change the window display?",
    "prompt": "Choose the best response.",
    "choices": [
      "Just inside the window.",
      "About twice a month.",
      "Three bunches of roses."
    ],
    "right": 1,
    "why": "How often 問頻率。twice a month 表示每月兩次。"
  },
  {
    "id": "me02",
    "mode": "L",
    "part": 2,
    "skill": "辨認婉拒",
    "material": "Can you take the minutes at this afternoon’s committee meeting?",
    "prompt": "Choose the best response.",
    "choices": [
      "It lasted fifty minutes.",
      "They met in the cafeteria.",
      "I’ll be interviewing a candidate then."
    ],
    "right": 2,
    "why": "take the minutes 是做會議紀錄。回答者當時要面試應徵者，間接表示無法幫忙。"
  },
  {
    "id": "me03",
    "mode": "L",
    "part": 3,
    "skill": "推論場地需求",
    "material": "The studio upstairs is quieter. Should we record the piano there?||The piano won’t fit through the upstairs doorway. Let’s use the hall and record before the audience comes in.",
    "prompt": "Why do the speakers decide to use the hall?",
    "choices": [
      "The instrument cannot be moved into the studio.",
      "The audience asked for a recording.",
      "The hall has a smaller doorway.",
      "The upstairs room is too noisy."
    ],
    "right": 0,
    "why": "樓上的錄音室比較安靜，但鋼琴過不了門。選擇大廳是受到樂器尺寸限制。"
  },
  {
    "id": "me04",
    "mode": "L",
    "part": 3,
    "skill": "辨認修訂重點",
    "material": "I checked the proofs for the concert program. The performers’ names are all correct.||Good. The violinist just called, though. She’s playing after the choir, so we need to switch the order on page three.",
    "prompt": "What needs to be changed on page three?",
    "choices": [
      "The name of the choir.",
      "The date of the concert.",
      "The ticket price.",
      "The sequence of performances."
    ],
    "right": 3,
    "why": "人名已確認正確。switch the order 是調整順序，小提琴手改在合唱團之後演出。"
  },
  {
    "id": "me05",
    "mode": "L",
    "part": 4,
    "skill": "理解公告目的",
    "material": "Good morning, stallholders. Last week, several shoppers missed our market because the street signs were hard to see. We have printed larger signs. Please collect one at the information booth and display it at your entrance.",
    "prompt": "Why were larger signs printed?",
    "choices": [
      "To advertise new prices.",
      "To help visitors find the market.",
      "To identify the information staff.",
      "To list available stalls."
    ],
    "right": 1,
    "why": "路牌不夠醒目，導致顧客找不到市集。放大路牌是為了讓入口更容易被找到。"
  },
  {
    "id": "me06",
    "mode": "L",
    "part": 4,
    "skill": "判讀取件條件",
    "material": "This is Northside Framing calling about your photograph. The frame is ready. If someone else collects it for you, please email us their name before they arrive. They will need to show identification at the counter.",
    "prompt": "What must the customer do before a friend collects the photograph?",
    "choices": [
      "Pay for a second frame.",
      "Send the original photograph.",
      "Email the friend’s name to the shop.",
      "Leave identification at the shop."
    ],
    "right": 2,
    "why": "顧客要先把代領人的姓名寄給店家；到櫃檯出示證件的是代領人。"
  },
  {
    "id": "me07",
    "mode": "R",
    "part": 5,
    "skill": "關係代名詞",
    "material": "",
    "prompt": "The illustrator _____ designed our new logo will speak at the launch.",
    "choices": [
      "whose",
      "which",
      "who",
      "whom"
    ],
    "right": 2,
    "why": "先行詞 illustrator 指人，關係子句缺少 designed 的主詞，應使用 who。"
  },
  {
    "id": "me08",
    "mode": "R",
    "part": 5,
    "skill": "分詞形容詞",
    "material": "",
    "prompt": "Only _____ members may vote in the association’s election.",
    "choices": [
      "register",
      "registers",
      "registration",
      "registered"
    ],
    "right": 3,
    "why": "registered members 指已登記的會員。過去分詞 registered 在此修飾名詞 members。"
  },
  {
    "id": "me09",
    "mode": "R",
    "part": 6,
    "skill": "指示順序",
    "material": "Your exhibition badge is attached to this email. _____. Staff will scan the code on the printed page when you enter the hall.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "Please print it before you arrive.",
      "The exhibition was held last year.",
      "The hall will close for lunch.",
      "Staff badges are a different color."
    ],
    "right": 0,
    "why": "下一句提到工作人員會掃描紙上的代碼，因此前一步要先把電子識別證列印出來。"
  },
  {
    "id": "me10",
    "mode": "R",
    "part": 6,
    "skill": "動詞搭配",
    "material": "Dear Ms. Lin, thank you for lending us the sculpture. Our records list your old address. Could you _____ your current address so that we can arrange the return shipment?",
    "prompt": "Which word best fills the gap?",
    "choices": [
      "deliver",
      "confirm",
      "attend",
      "weigh"
    ],
    "right": 1,
    "why": "主辦單位只有舊地址，寄回雕塑前需要對方確認目前的地址。confirm your address 是確認地址。"
  },
  {
    "id": "me11",
    "mode": "R",
    "part": 7,
    "skill": "辨認歸還規則",
    "material": "Costume hire agreement\nReturn all items to the fittings desk by noon on Monday. Leave the cleaning to our staff. If a costume needs a repair, pin a note to its hanger so the wardrobe team can find the damage.",
    "prompt": "What should a customer do with a torn costume?",
    "choices": [
      "Wash it before returning it.",
      "Take it to a tailor on Monday.",
      "Attach a note to its hanger.",
      "Keep it until the next fitting."
    ],
    "right": 2,
    "why": "撕破的戲服需要修補。店家要求把說明別在衣架上，方便服裝人員找到破損處。"
  },
  {
    "id": "me12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件折扣計算",
    "material": "Print shop offer • Posters cost $5 each. Orders of 20 or more posters receive 10% off the poster price. Delivery costs $8 per order and is excluded from the discount.\nOrder slip • 20 posters, delivery requested.",
    "prompt": "What total should appear on the invoice?",
    "choices": [
      "$90.",
      "$98.",
      "$100.",
      "$108."
    ],
    "right": 1,
    "why": "20 張海報原價 100 元，符合九折門檻，折後 90 元。運費 8 元另計，因此帳單共 98 元。"
  },
  {
    "id": "mf01",
    "mode": "L",
    "part": 2,
    "skill": "交通方式",
    "material": "How will the visiting engineers get from the station to our factory?",
    "prompt": "Choose the best response.",
    "choices": [
      "Our driver will pick them up.",
      "The factory opened last year.",
      "Their visit lasts two days."
    ],
    "right": 0,
    "why": "How ... get from ... to ... 問交通安排。司機去接他們，就是從車站到工廠的方式。"
  },
  {
    "id": "mf02",
    "mode": "L",
    "part": 2,
    "skill": "辨認查詢途徑",
    "material": "Do we still have enough envelopes for the mailing?",
    "prompt": "Choose the best response.",
    "choices": [
      "Yes, the email was brief.",
      "She addressed the audience.",
      "Let me check the supply cabinet."
    ],
    "right": 2,
    "why": "問句想確認信封存量。回答者提出查看用品櫃，可以直接查明數量。"
  },
  {
    "id": "mf03",
    "mode": "L",
    "part": 3,
    "skill": "辨認計價單位",
    "material": "The quote says eighty dollars for the translation. Is that for the whole brochure?||That’s the rate per page. We only need the two pages with safety instructions translated.",
    "prompt": "How much will the requested translation cost?",
    "choices": [
      "Forty dollars.",
      "Eighty dollars.",
      "Two hundred dollars.",
      "One hundred sixty dollars."
    ],
    "right": 3,
    "why": "報價是每頁 80 元，只翻譯兩頁，合計 160 元。"
  },
  {
    "id": "mf04",
    "mode": "L",
    "part": 3,
    "skill": "辨識先後順序",
    "material": "Should I send the new staff their building passes today?||Hold on. Two of them have the same surname. I’ll send you their employee numbers so you can match each pass to the right person.",
    "prompt": "What will the second speaker do next?",
    "choices": [
      "Print new building passes.",
      "Provide identification numbers.",
      "Change the employees’ surnames.",
      "Collect the old passes."
    ],
    "right": 1,
    "why": "兩人同姓，要先提供員工編號，才能把通行證交給正確的人。"
  },
  {
    "id": "mf05",
    "mode": "L",
    "part": 4,
    "skill": "篩選適用對象",
    "material": "A reminder for this week’s mentoring event. Mentors will receive their partners’ names by email on Monday. Participants seeking a mentor should check in at the blue table on arrival. Mentors can go straight to their assigned seats.",
    "prompt": "Who should check in at the blue table?",
    "choices": [
      "People looking for a mentor.",
      "The people sending the emails.",
      "All mentors with assigned seats.",
      "Everyone attending the event."
    ],
    "right": 0,
    "why": "seeking a mentor 指希望獲得指導的參加者。導師可以直接到指定座位。"
  },
  {
    "id": "mf06",
    "mode": "L",
    "part": 4,
    "skill": "辨認未來安排",
    "material": "Thank you for testing our reservation system. You may notice that the confirmation messages still show our old telephone number. We have corrected the number in the next version, which will be installed on Friday evening. Until then, please give callers the number printed on your desk card.",
    "prompt": "What should staff use as a reference until Friday evening?",
    "choices": [
      "The next software release.",
      "A recent confirmation message.",
      "A list of reservations.",
      "The card on their desk."
    ],
    "right": 3,
    "why": "新版安裝前，系統的確認訊息仍顯示舊號碼。工作人員應以桌上卡片印的號碼為準。"
  },
  {
    "id": "mf07",
    "mode": "R",
    "part": 5,
    "skill": "副詞修飾形容詞",
    "material": "",
    "prompt": "The two estimates are based on _____ different assumptions about demand.",
    "choices": [
      "complete",
      "completion",
      "completely",
      "completes"
    ],
    "right": 2,
    "why": "different 是形容詞，需要用副詞 completely 修飾，表示對需求的假設截然不同。"
  },
  {
    "id": "mf08",
    "mode": "R",
    "part": 5,
    "skill": "條件與例外",
    "material": "",
    "prompt": "Employees must attend the afternoon briefing _____ their supervisor has already excused them.",
    "choices": [
      "despite",
      "unless",
      "during",
      "whereas"
    ],
    "right": 1,
    "why": "unless 表示「除非」。員工原則上要出席，主管已准假的人例外。"
  },
  {
    "id": "mf09",
    "mode": "R",
    "part": 6,
    "skill": "代名詞指涉",
    "material": "We have placed comment boxes beside both exits. Please drop your suggestions into either box. A member of the training team will empty _____ every Friday.",
    "prompt": "Which word best fills the gap?",
    "choices": [
      "their",
      "they",
      "themselves",
      "them"
    ],
    "right": 3,
    "why": "empty 在這裡是「清空」，後面需要受格代名詞 them，代指前文的兩個意見箱。"
  },
  {
    "id": "mf10",
    "mode": "R",
    "part": 6,
    "skill": "說明試辦安排",
    "material": "We will try staggered lunch breaks in July to reduce queues in the cafeteria. _____. We will use their feedback to decide whether to continue the trial in August.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "We will ask employees how long they waited during the trial.",
      "The cafeteria serves soup every day.",
      "The old building has three floors.",
      "All employees must bring their own chairs."
    ],
    "right": 0,
    "why": "後句的 their feedback 需要有回饋者，詢問員工試辦期間等了多久，也切合縮短排隊時間的目的。"
  },
  {
    "id": "mf11",
    "mode": "R",
    "part": 7,
    "skill": "推論費用範圍",
    "material": "Repair service notice • A technician can inspect your appliance at home for $35. If you authorize the repair during that visit, the $35 counts toward the repair bill. If you decline, the inspection fee remains payable.",
    "prompt": "What happens if a customer declines the repair after the inspection?",
    "choices": [
      "The technician refunds $35.",
      "The repair is rescheduled automatically.",
      "The customer still owes the inspection fee.",
      "The fee is credited to a future visit."
    ],
    "right": 2,
    "why": "decline 指不接受這次維修。條款說此時 inspection fee remains payable，所以檢查費仍須支付。"
  },
  {
    "id": "mf12",
    "mode": "R",
    "part": 7,
    "skill": "整合預約與限制",
    "material": "Room guide • Birch seats 14 and has no video equipment. Cedar seats 12 and supports video calls. Maple seats 18 and supports video calls.\nMeeting request • Thirteen people will attend in person, and a colleague will join from abroad by video.",
    "prompt": "Which room meets both requirements?",
    "choices": [
      "Birch only.",
      "Cedar only.",
      "Maple only.",
      "Both Cedar and Maple."
    ],
    "right": 2,
    "why": "會議同時需要至少 13 個現場座位及視訊設備。Birch 缺設備，Cedar 只有 12 席，Maple 兩項都符合。"
  },
  {
    "id": "mg01",
    "mode": "L",
    "part": 2,
    "skill": "辨認地點",
    "material": "Where can I weigh this parcel before I buy postage?",
    "prompt": "Choose the best response.",
    "choices": [
      "Just under two kilograms.",
      "On the scale beside the counter.",
      "The parcel arrived yesterday."
    ],
    "right": 1,
    "why": "Where 問地點。the scale beside the counter 指櫃檯旁的秤，可以在那裡量包裹重量。"
  },
  {
    "id": "mg02",
    "mode": "L",
    "part": 2,
    "skill": "辨認替代人選",
    "material": "Could you lead the warehouse tour on Tuesday?",
    "prompt": "Choose the best response.",
    "choices": [
      "The tour lasted an hour.",
      "Through the loading bay.",
      "I’ll be away, but Nina knows the route."
    ],
    "right": 2,
    "why": "說話者當天不在，接著提到熟悉路線的 Nina，是在推薦其他可帶團的人。"
  },
  {
    "id": "mg03",
    "mode": "L",
    "part": 3,
    "skill": "判斷變更原因",
    "material": "Shall we use the glass jars for the first batch of jam?||The lids for those jars haven’t arrived. Let’s fill the sample cups today and save the jars for tomorrow.",
    "prompt": "Why does the second speaker suggest using sample cups?",
    "choices": [
      "The jar lids are missing.",
      "The jam needs another day to cool.",
      "The cups are cheaper.",
      "The glass jars are too small."
    ],
    "right": 0,
    "why": "玻璃罐本身已備妥，但蓋子還沒送到，因此先用試吃杯分裝。"
  },
  {
    "id": "mg04",
    "mode": "L",
    "part": 3,
    "skill": "辨認下一步",
    "material": "The driver has been waiting at our rear entrance for ten minutes.||That gate is for outgoing shipments. I’ll meet her there and walk her to the receiving desk.",
    "prompt": "What will the second speaker do next?",
    "choices": [
      "Send a parcel to the driver.",
      "Open the receiving desk tomorrow.",
      "Cancel an outgoing shipment.",
      "Guide the driver to the correct desk."
    ],
    "right": 3,
    "why": "walk her to 在此是「陪她走到」。第二位說話者會帶司機到負責收貨的櫃檯。"
  },
  {
    "id": "mg05",
    "mode": "L",
    "part": 4,
    "skill": "找出公告重點",
    "material": "A message for customers collecting bakery orders. Your receipt shows a shelf number. Please collect your bread from that shelf. Cakes are kept in the refrigerator, so show your receipt to a staff member if your order includes a cake.",
    "prompt": "What should a customer collecting a cake do?",
    "choices": [
      "Leave the receipt on a shelf.",
      "Show the receipt to an employee.",
      "Take a cake from the bread shelf.",
      "Call the bakery after pickup."
    ],
    "right": 1,
    "why": "蛋糕放在冰箱裡，領取時要向店員出示收據。架號是供客人自取麵包使用的。"
  },
  {
    "id": "mg06",
    "mode": "L",
    "part": 4,
    "skill": "區分舊安排與新安排",
    "material": "Welcome to the food photography workshop. Our outdoor session was planned for this morning. The courtyard is still in use, so we will photograph table settings indoors first. We can move outside once the lunch service ends.",
    "prompt": "When will the outdoor session take place?",
    "choices": [
      "Before the indoor session.",
      "During the morning delivery.",
      "After lunch service finishes.",
      "As soon as the tables are set."
    ],
    "right": 2,
    "why": "原訂上午的戶外拍攝改期。once the lunch service ends 表示午餐供應結束後才能移到戶外。"
  },
  {
    "id": "mg07",
    "mode": "R",
    "part": 5,
    "skill": "不定詞搭配",
    "material": "",
    "prompt": "The distributor agreed _____ the damaged cartons at no extra charge.",
    "choices": [
      "replace",
      "replacement",
      "replacing",
      "to replace"
    ],
    "right": 3,
    "why": "agree to do something 表示同意做某事。供應商同意免費更換受損紙箱。"
  },
  {
    "id": "mg08",
    "mode": "R",
    "part": 5,
    "skill": "名詞詞形",
    "material": "",
    "prompt": "The tasting panel praised the _____ of the new recipe.",
    "choices": [
      "simple",
      "simplicity",
      "simply",
      "simplify"
    ],
    "right": 1,
    "why": "the 與 of the new recipe 之間需要名詞。simplicity 指新配方的簡潔。"
  },
  {
    "id": "mg09",
    "mode": "R",
    "part": 6,
    "skill": "辨認通知中的因果",
    "material": "The labels on our small spice jars are difficult to read. Several customers have asked for larger lettering. _____, the next batch of labels will use a bigger typeface.",
    "prompt": "Which phrase best fills the gap?",
    "choices": [
      "Nevertheless",
      "By contrast",
      "For this reason",
      "Previously"
    ],
    "right": 2,
    "why": "前文說標籤難讀、有客人要求放大字體。採用較大字體是回應這項需求的結果。"
  },
  {
    "id": "mg10",
    "mode": "R",
    "part": 6,
    "skill": "篇章細節銜接",
    "material": "Dear tenants, the mailroom shelves will be replaced on Friday. _____. Any parcels still on the shelves that evening will be moved to the reception desk.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "Please collect your parcels before five that afternoon.",
      "Our rent payments are due next month.",
      "The new shelves were delivered last winter to another building.",
      "Reception sells envelopes in three sizes."
    ],
    "right": 0,
    "why": "後一句交代當晚仍未領取的包裹會移到櫃檯，因此空格應先提醒住戶在更換層架前取件。"
  },
  {
    "id": "mg11",
    "mode": "R",
    "part": 7,
    "skill": "分辨訂單狀態",
    "material": "Bulk order instructions • We send an automatic email as soon as your request reaches us. The email contains a reference number. Your pickup slot is reserved only when our dispatcher sends a second message with a time.",
    "prompt": "What does the first email confirm?",
    "choices": [
      "A pickup time has been set.",
      "The goods have been packed.",
      "The payment has cleared.",
      "The request has been received."
    ],
    "right": 3,
    "why": "第一封自動信只確認收到申請並提供編號。收到調度員寄來含時間的第二封信後，取貨時段才確定。"
  },
  {
    "id": "mg12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件計算運費",
    "material": "Courier tariff • For parcels up to and including 3 kg, delivery costs $9. Each additional kilogram or part of a kilogram costs $2.\nDispatch note • One parcel. Packed weight: 4.2 kg.",
    "prompt": "What delivery charge applies to this parcel?",
    "choices": [
      "$11.",
      "$13.",
      "$9.",
      "$15."
    ],
    "right": 1,
    "why": "超過 3 公斤的部分為 1.2 公斤。費率規定不足一公斤也以一公斤計，因此加收兩次 2 元，總計 13 元。"
  },
  {
    "id": "mh01",
    "mode": "L",
    "part": 2,
    "skill": "選擇問句",
    "material": "Would you prefer a seat near the window or near the aisle?",
    "prompt": "Choose the best response.",
    "choices": [
      "The aisle, please. I’ll need to get up early.",
      "The windows were cleaned.",
      "Yes, the seats are reserved."
    ],
    "right": 0,
    "why": "問句要在兩個位置中擇一。回答者選走道座位，因為需要提早起身。"
  },
  {
    "id": "mh02",
    "mode": "L",
    "part": 2,
    "skill": "間接詢問進度",
    "material": "Did anyone record yesterday’s staff presentation?",
    "prompt": "Choose the best response.",
    "choices": [
      "I presented my badge.",
      "The staff room is upstairs.",
      "There’s a video of it on our team site."
    ],
    "right": 2,
    "why": "團隊網站上有那場簡報的影片，間接表示有人錄下了簡報。"
  },
  {
    "id": "mh03",
    "mode": "L",
    "part": 3,
    "skill": "推論物品用途",
    "material": "Why are you taking a roll of tape to the training room?||The floor arrows keep sliding when people walk on them. I want them to stay in place during the safety drill.",
    "prompt": "What will the second speaker use the tape for?",
    "choices": [
      "To mark attendance.",
      "To secure directions on the floor.",
      "To repair a training video.",
      "To close the room entrance."
    ],
    "right": 1,
    "why": "arrows keep sliding 表示地上的指示箭頭會滑動。拿膠帶是為了把它們固定好。"
  },
  {
    "id": "mh04",
    "mode": "L",
    "part": 3,
    "skill": "核對附加條件",
    "material": "Can we put my bicycle on the morning shuttle?||Bicycles are allowed, but each one needs its own reservation. Your seat booking covers only you.",
    "prompt": "What must the first speaker do to take the bicycle?",
    "choices": [
      "Buy a seat for another passenger.",
      "Choose an afternoon shuttle.",
      "Cancel the existing seat booking.",
      "Make a separate reservation for the bicycle."
    ],
    "right": 3,
    "why": "each one needs its own reservation 表示腳踏車要另外預約。原有的座位預約只適用於乘客本人。"
  },
  {
    "id": "mh05",
    "mode": "L",
    "part": 4,
    "skill": "確認來電者的請求",
    "material": "Hello, this is Omar at the town archive. Thank you for offering to donate the old maps. Before you bring them in, could you send me their measurements? I need to make sure our flat storage drawers are large enough.",
    "prompt": "What information does Omar request?",
    "choices": [
      "The dimensions of the maps.",
      "The price of the storage drawers.",
      "The donor’s home address.",
      "The dates printed on the maps."
    ],
    "right": 0,
    "why": "measurements 指尺寸。Omar 需要確認典藏用的平放式抽屜是否夠大。"
  },
  {
    "id": "mh06",
    "mode": "L",
    "part": 4,
    "skill": "掌握退款方式",
    "material": "Thank you for registering for the evening lecture. The speaker cannot travel today, so the event has been canceled. Card payments will be refunded automatically. If you paid cash at the box office, take your ticket there to receive your refund.",
    "prompt": "What should a customer who paid cash do?",
    "choices": [
      "Wait for a credit on a card.",
      "Contact the speaker directly.",
      "Present the ticket at the box office.",
      "Reserve a seat for another lecture."
    ],
    "right": 2,
    "why": "刷卡款項會自動退回，現金購票者則要持票到原售票處領取退款。"
  },
  {
    "id": "mh07",
    "mode": "R",
    "part": 5,
    "skill": "時間介系詞",
    "material": "",
    "prompt": "The campaign has attracted over 200 volunteers _____ its launch in March.",
    "choices": [
      "among",
      "since",
      "while",
      "during which"
    ],
    "right": 1,
    "why": "現在完成式搭配 since 加起始時間，表示從三月啟動以來累積了兩百多位志工。"
  },
  {
    "id": "mh08",
    "mode": "R",
    "part": 5,
    "skill": "平行動詞結構",
    "material": "",
    "prompt": "The coordinator is responsible for booking venues and _____ speakers.",
    "choices": [
      "invite",
      "invitation",
      "invited",
      "inviting"
    ],
    "right": 3,
    "why": "介系詞 for 後的兩個動作由 and 連接，booking 和 inviting 都用動名詞。"
  },
  {
    "id": "mh09",
    "mode": "R",
    "part": 6,
    "skill": "對照新舊流程",
    "material": "Under our old policy, travel claims had to include original boarding passes. _____, a scanned copy will be sufficient. This change takes effect on the first of next month.",
    "prompt": "Which expression best fills the gap?",
    "choices": [
      "In other words",
      "For example",
      "Under the revised policy",
      "At the same price"
    ],
    "right": 2,
    "why": "舊辦法要求登機證正本。新辦法下個月生效，屆時只需掃描件，因此用 Under the revised policy 引出新規定。"
  },
  {
    "id": "mh10",
    "mode": "R",
    "part": 6,
    "skill": "補足申請步驟",
    "material": "To join the language exchange, fill out the short form on our website. _____. We use that information to match you with a suitable conversation partner.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "Tell us which languages you speak and which one you want to practice.",
      "The library was built near a public park.",
      "The exchange ran for six weeks last year.",
      "Refreshments are served in the entrance hall."
    ],
    "right": 0,
    "why": "that information 指配對所需的資料。填寫自己會說和想練習的語言，主辦單位才能安排合適的語伴。"
  },
  {
    "id": "mh11",
    "mode": "R",
    "part": 7,
    "skill": "解讀候補規則",
    "material": "Course waiting list • When a place opens, the first person on the list receives an email offer. That person has 12 hours to accept. If we receive no reply, we offer the place to the next person. Joining the list is free.",
    "prompt": "What happens if the first person does not reply within 12 hours?",
    "choices": [
      "The course fee increases.",
      "The place is offered to someone else.",
      "The entire list is canceled.",
      "The place is held until the course begins."
    ],
    "right": 1,
    "why": "規則明訂超過 12 小時沒有回覆，名額會依序提供給下一位候補者。"
  },
  {
    "id": "mh12",
    "mode": "R",
    "part": 7,
    "skill": "核對時程與間隔",
    "material": "Assembly schedule • Room checks: 8:45, 9:15, 9:45, 10:15. Select one check for each presentation.\nPresenter’s email • I will arrive at 9:05. I need at least 20 minutes after I arrive to set up my equipment before the room check.",
    "prompt": "Which is the earliest room check the presenter can select?",
    "choices": [
      "8:45.",
      "9:15.",
      "9:45.",
      "10:15."
    ],
    "right": 2,
    "why": "9:05 抵達後至少需要 20 分鐘架設器材，最早 9:25 才準備好。符合條件的第一個檢查時段是 9:45。"
  },
  {
    "id": "mi01",
    "mode": "L",
    "part": 2,
    "skill": "辨認歸屬",
    "material": "Whose umbrella was left in the interview room?",
    "prompt": "Choose the best response.",
    "choices": [
      "Only when it rains.",
      "Next to the elevator.",
      "I think it belongs to the last applicant."
    ],
    "right": 2,
    "why": "Whose 問物品屬於誰。the last applicant 是最後一位面試者，回答指出可能的失主。"
  },
  {
    "id": "mi02",
    "mode": "L",
    "part": 2,
    "skill": "間接確認可用時間",
    "material": "Is the loading ramp free at three this afternoon?",
    "prompt": "Choose the best response.",
    "choices": [
      "Our furniture delivery is booked for that time.",
      "There’s no charge for the samples.",
      "Three boxes of lamps."
    ],
    "right": 0,
    "why": "free 在這裡指「有沒有空檔」。家具已約在三點送達，暗示當時有人要使用卸貨坡道。"
  },
  {
    "id": "mi03",
    "mode": "L",
    "part": 3,
    "skill": "辨別問題成因",
    "material": "Why did the total on the fabric invoice go up? Did we order more material?||No, the number of meters is the same. We asked for the rolls to be sent overnight, and that added a delivery charge.",
    "prompt": "What caused the increase on the invoice?",
    "choices": [
      "More fabric was ordered.",
      "The rolls were cut to a different width.",
      "The fabric price rose.",
      "The buyer chose a faster shipping service."
    ],
    "right": 3,
    "why": "布料長度沒變。overnight 表示要求隔夜送達，新增的運費才是總額上升的原因。"
  },
  {
    "id": "mi04",
    "mode": "L",
    "part": 3,
    "skill": "聽出承諾的行動",
    "material": "I’ve set the table for our product demonstration, but the back row might not see the smaller tools.||There’s a camera in my office. I’ll bring it down so we can project a close-up on the wall.",
    "prompt": "What does the second speaker offer to do?",
    "choices": [
      "Move the back row outdoors.",
      "Bring equipment to show a larger view.",
      "Replace the smaller tools.",
      "Postpone the demonstration."
    ],
    "right": 1,
    "why": "project a close-up 是把特寫畫面投影出來。說話者要取相機，讓後排也看得到細節。"
  },
  {
    "id": "mi05",
    "mode": "L",
    "part": 4,
    "skill": "分辨領取方式",
    "material": "Welcome to the upholstery class. You’ll find practice fabric at each workbench. The fabric you chose for your own chair is in the cupboard near the door. Each piece has a paper band with a student’s name on it. Please check that band before you cut anything.",
    "prompt": "How can students identify the fabric for their own chairs?",
    "choices": [
      "Look for their names on the paper bands.",
      "Choose the fabric already on their workbenches.",
      "Measure the width of the cupboard.",
      "Ask for a sample at the door."
    ],
    "right": 0,
    "why": "工作台上的是練習布。個人椅子用的布料放在櫃子裡，用紙帶上的學生姓名辨認。"
  },
  {
    "id": "mi06",
    "mode": "L",
    "part": 4,
    "skill": "掌握通話目的",
    "material": "Hello, this is Elena from the tile showroom. You asked whether our blue tiles would match the paint in your lobby. I’ve put two sample tiles aside for you. You can borrow them until Monday and compare them under the lights in your building.",
    "prompt": "Why has Elena set aside two tiles?",
    "choices": [
      "To repair a damaged display.",
      "To reserve the last items in a sale.",
      "To let a customer check the color on site.",
      "To teach a customer how to install them."
    ],
    "right": 2,
    "why": "顧客想知道磁磚與油漆是否相配。Elena 留下樣品，讓顧客在大廳實際的燈光下比色。"
  },
  {
    "id": "mi07",
    "mode": "R",
    "part": 5,
    "skill": "依主詞選動詞",
    "material": "",
    "prompt": "Each of the rental vans _____ a folding ramp for heavy boxes.",
    "choices": [
      "carry",
      "carries",
      "carrying",
      "to carry"
    ],
    "right": 1,
    "why": "主詞是單數的 Each。of the rental vans 說明範圍，因此動詞要用 carries。"
  },
  {
    "id": "mi08",
    "mode": "R",
    "part": 5,
    "skill": "分辨形容詞與副詞",
    "material": "",
    "prompt": "The revised sewing pattern is _____ enough for a beginner to follow.",
    "choices": [
      "clearly",
      "clarify",
      "clarity",
      "clear"
    ],
    "right": 3,
    "why": "is 後面用形容詞 clear 描述紙型說明的清楚程度。此處 enough 放在形容詞後面。"
  },
  {
    "id": "mi09",
    "mode": "R",
    "part": 6,
    "skill": "用上下文選動詞",
    "material": "Some items in our online catalog are made to order. Before you pay, please _____ the production time shown beside the item. It tells you how long we need to make it before shipping.",
    "prompt": "Which word best fills the gap?",
    "choices": [
      "check",
      "pack",
      "lend",
      "repair"
    ],
    "right": 0,
    "why": "下一句說明標出的時間是製作所需時間。付款前應查看（check）該時間，才知道多久後能出貨。"
  },
  {
    "id": "mi10",
    "mode": "R",
    "part": 6,
    "skill": "銜接例子與建議",
    "material": "The design team welcomes photographs showing how our desks are used. _____. A photo like that helps us see which cables and devices need more space.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "Our warehouse closes at six on Fridays.",
      "Every desk comes with written instructions.",
      "For example, show us your desk with your usual equipment connected.",
      "You can pay for your desk in two installments."
    ],
    "right": 2,
    "why": "A photo like that 指前一句的照片。拍下接上日常設備的桌面，才能看出線材和裝置佔了多少空間。"
  },
  {
    "id": "mi11",
    "mode": "R",
    "part": 7,
    "skill": "辨識寄售付款條件",
    "material": "Consignment terms • We display local artists’ work for up to six weeks. The gallery pays artists on the last weekday of the month for pieces sold that month. Unsold pieces may be collected at the end of the display period.",
    "prompt": "What triggers a payment to an artist?",
    "choices": [
      "Delivering a piece to the gallery.",
      "Having a piece purchased by a customer.",
      "Leaving a piece on display for six weeks.",
      "Collecting a piece at the end of the display."
    ],
    "right": 1,
    "why": "款項是針對 pieces sold，也就是已售出的作品。每月最後一個工作日是付款日，上架本身不會產生款項。"
  },
  {
    "id": "mi12",
    "mode": "R",
    "part": 7,
    "skill": "核對折抵金額",
    "material": "Tailoring receipt • Jacket alteration: $68. Deposit paid: $20. Balance due on collection.\nCustomer email • Please add the $7 garment bag to my order. I’ll pay for it when I collect the jacket.",
    "prompt": "How much should the customer pay at collection?",
    "choices": [
      "$48.",
      "$75.",
      "$88.",
      "$55."
    ],
    "right": 3,
    "why": "修改費 68 元先扣除已付訂金 20 元，尾款是 48 元。取件時另付衣袋費 7 元，合計 55 元。"
  },
  {
    "id": "mj01",
    "mode": "L",
    "part": 2,
    "skill": "確認截止時間",
    "material": "By when do you need my comments on the draft agenda?",
    "prompt": "Choose the best response.",
    "choices": [
      "On the second page.",
      "By noon on Thursday.",
      "The agenda is two pages long."
    ],
    "right": 1,
    "why": "By when 問最晚何時要完成。By noon on Thursday 表示最晚在星期四中午前交回意見。"
  },
  {
    "id": "mj02",
    "mode": "L",
    "part": 2,
    "skill": "辨認主動協助",
    "material": "These boxes are too wide for the cart, aren’t they?",
    "prompt": "Choose the best response.",
    "choices": [
      "I can fetch the larger cart from downstairs.",
      "Only the small boxes were empty.",
      "The store accepts credit cards."
    ],
    "right": 0,
    "why": "說話者指出箱子太寬，回應者提出去樓下拿大推車，直接解決搬運問題。"
  },
  {
    "id": "mj03",
    "mode": "L",
    "part": 3,
    "skill": "辨認選擇理由",
    "material": "The express train gets us there twenty minutes sooner. Shall I book it?||The local train stops right beside the exhibition center. On the express, we’d have to take a taxi back from the terminal. Let’s take the local.",
    "prompt": "Why does the second speaker prefer the local train?",
    "choices": [
      "It has reserved seats.",
      "It runs later in the evening.",
      "It stops closer to the destination.",
      "It arrives twenty minutes earlier."
    ],
    "right": 2,
    "why": "快車雖然較早到終點站，卻得再搭計程車折返。區間車就停在展覽中心旁，因此位置更方便。"
  },
  {
    "id": "mj04",
    "mode": "L",
    "part": 3,
    "skill": "聽懂交接安排",
    "material": "I’m about to hand over the front desk. Has anyone returned the locker key for number sixteen?||The guest is still using it. I’ve written the locker number in the shift log so the evening clerk knows to collect the key.",
    "prompt": "What has the second speaker already done?",
    "choices": [
      "Returned the locker key.",
      "Emptied the locker.",
      "Called the evening guest.",
      "Added a reminder to the shift log."
    ],
    "right": 3,
    "why": "鑰匙仍在客人手上。I’ve written 表示已完成的動作，即把置物櫃號碼記入交班簿，提醒晚班同事收回鑰匙。"
  },
  {
    "id": "mj05",
    "mode": "L",
    "part": 4,
    "skill": "區分兩個付款步驟",
    "material": "A reminder for sellers at our neighborhood book sale. Buyers choose books at your table, but all payments go through the central cashier. Write the price and your table number on a slip for each buyer. The table number lets us credit the sale to you.",
    "prompt": "Why should sellers write their table number on the slip?",
    "choices": [
      "To show buyers where the cashier sits.",
      "To ensure the correct seller receives the proceeds.",
      "To reserve a table for the next sale.",
      "To tell buyers how many books are left."
    ],
    "right": 1,
    "why": "款項統一由收銀台處理。credit the sale to you 表示依攤號把這筆銷售收入歸給正確的賣家。"
  },
  {
    "id": "mj06",
    "mode": "L",
    "part": 4,
    "skill": "從線索推論行動",
    "material": "This is a message from Willow Guesthouse. A street parade will pass our main entrance on Saturday afternoon. Guests arriving with luggage can still reach us by car. Ask your driver to use the lane behind the bakery, where a porter will meet you at our side door.",
    "prompt": "What should guests arriving by car on Saturday afternoon do?",
    "choices": [
      "Leave their luggage at the bakery.",
      "Wait for the parade to finish.",
      "Direct the driver to the lane behind the bakery.",
      "Meet the porter at the main entrance."
    ],
    "right": 2,
    "why": "遊行會經過正門。旅館請客人告訴司機改走麵包店後方的巷子，再由行李員於旅館側門接應。"
  },
  {
    "id": "mj07",
    "mode": "R",
    "part": 5,
    "skill": "區辨讓步連接詞",
    "material": "",
    "prompt": "_____ the hall was nearly full, the usher found two seats together.",
    "choices": [
      "Although",
      "Despite",
      "During",
      "Because of"
    ],
    "right": 0,
    "why": "空格後有完整子句 the hall was nearly full，需用連接詞 Although。整句表示儘管大廳幾乎滿座，帶位員仍找到相鄰座位。"
  },
  {
    "id": "mj08",
    "mode": "R",
    "part": 5,
    "skill": "辨認職務名詞",
    "material": "",
    "prompt": "One _____ from each branch will attend the planning session.",
    "choices": [
      "represent",
      "representing",
      "representative",
      "represents"
    ],
    "right": 2,
    "why": "One 後面需要可數單數名詞。representative 指代表，整句表示各分公司派一位代表參加規劃會議。"
  },
  {
    "id": "mj09",
    "mode": "R",
    "part": 6,
    "skill": "辨認步驟關係",
    "material": "To borrow a portable screen, first choose a date on the equipment calendar. _____, enter the meeting room number so our staff know where to deliver it. You will receive a confirmation after submitting the form.",
    "prompt": "Which word best fills the gap?",
    "choices": [
      "Otherwise",
      "Next",
      "Previously",
      "Nevertheless"
    ],
    "right": 1,
    "why": "first 引出填表的第一步，接著填入會議室號碼，因此用 Next 標示下一步。"
  },
  {
    "id": "mj10",
    "mode": "R",
    "part": 6,
    "skill": "連結問題與解決方法",
    "material": "Visitors sometimes confuse our two buildings because both entrances face King Street. _____. Please include the appropriate color in any directions you send to guests.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "The offices are closed on public holidays.",
      "The receptionists share a telephone directory.",
      "Both buildings were renovated last summer.",
      "We have marked the east entrance in blue and the west entrance in green."
    ],
    "right": 3,
    "why": "下一句要求指路時註明相應顏色，空格必須先解釋兩個入口各用哪種顏色標示。"
  },
  {
    "id": "mj11",
    "mode": "R",
    "part": 7,
    "skill": "解析訪客政策",
    "material": "Trial membership • A trial pass includes one free guest visit. The member must accompany the guest on arrival. After checking in together, the guest may attend a different activity from the member. Guest visits must be booked by phone.",
    "prompt": "Which arrangement is allowed under the trial pass?",
    "choices": [
      "The guest checks in alone before the member arrives.",
      "The member books two free visits for one guest.",
      "After booking by phone, both check in together and join separate classes.",
      "The guest books online and meets the member after class."
    ],
    "right": 2,
    "why": "規則要求電話預約，且會員與訪客一起報到。報到後可以各自參加不同活動。"
  },
  {
    "id": "mj12",
    "mode": "R",
    "part": 7,
    "skill": "比對班表與承諾",
    "material": "Volunteer rota • Morning shift: 8:00–12:00. Midday shift: 10:00–14:00. Afternoon shift: 13:00–17:00. Volunteers must cover a whole shift.\nMessage from Iris • I can arrive at 9:30 and need to leave by 15:00.",
    "prompt": "Which shift can Iris cover in full?",
    "choices": [
      "The morning shift only.",
      "The midday shift only.",
      "The afternoon shift only.",
      "Both the midday and afternoon shifts."
    ],
    "right": 1,
    "why": "Iris 最早 9:30 到、最晚 15:00 離開。早班開始時她還沒到，下午班結束時她已離開，只有 10:00 到 14:00 的班次能全程值勤。"
  },
  {
    "id": "mk01",
    "mode": "L",
    "part": 2,
    "skill": "確認負責部門",
    "material": "Which department keeps the spare uniforms?",
    "prompt": "Choose the best response.",
    "choices": [
      "They come in three sizes.",
      "The laundry team has them.",
      "A uniform fits quite well."
    ],
    "right": 1,
    "why": "Which department 問負責單位。the laundry team 指保管備用制服的洗衣組。"
  },
  {
    "id": "mk02",
    "mode": "L",
    "part": 2,
    "skill": "辨認間接建議",
    "material": "Should we open a second checkout counter?",
    "prompt": "Choose the best response.",
    "choices": [
      "I checked the figures twice.",
      "The receipt is in the bag.",
      "The line already reaches the entrance."
    ],
    "right": 2,
    "why": "排隊人龍已經延伸到入口，暗示客人很多，值得再開一個收銀櫃檯。"
  },
  {
    "id": "mk03",
    "mode": "L",
    "part": 3,
    "skill": "辨認訂單差異",
    "material": "I thought these notebooks were going to have our logo on the front.||They will. This plain one is just to show you the paper and the binding before we print the covers.",
    "prompt": "Why does the notebook have a plain cover?",
    "choices": [
      "It is a sample for checking materials.",
      "The customer canceled the logo.",
      "It is meant for internal use only.",
      "The logo will go on the back."
    ],
    "right": 0,
    "why": "這本是讓客戶檢查紙質和裝訂的樣本；封面還沒付印，所以暫時沒有標誌。"
  },
  {
    "id": "mk04",
    "mode": "L",
    "part": 3,
    "skill": "找出設計限制",
    "material": "Let’s hang the welcome sign over the registration desk.||The hall manager said we can’t attach anything to those walls. I’ll borrow a stand and put it next to the desk instead.",
    "prompt": "Why will the speakers use a stand?",
    "choices": [
      "The sign is too short to hang.",
      "The desk will be moved outside.",
      "The manager needs the desk for a meeting.",
      "The venue restricts what can be fixed to the walls."
    ],
    "right": 3,
    "why": "場館經理禁止把物品固定在牆上，所以改借立架，放在報到桌旁。"
  },
  {
    "id": "mk05",
    "mode": "L",
    "part": 4,
    "skill": "依資格選擇通道",
    "material": "Welcome to the design awards. If you have already collected your badge, use the doors facing the courtyard. Guests who still need a badge should enter through the lobby and give their names to the staff at the desk. Both routes lead to the same auditorium.",
    "prompt": "Which entrance should guests use if they already have badges?",
    "choices": [
      "The lobby entrance.",
      "The doors facing the courtyard.",
      "The door behind the staff desk.",
      "The performers’ entrance."
    ],
    "right": 1,
    "why": "已領識別證的人走面向中庭的門；還要領證的人才從大廳進入。"
  },
  {
    "id": "mk06",
    "mode": "L",
    "part": 4,
    "skill": "辨認數字所指對象",
    "material": "A reminder for workshop leaders. We have rented twenty display boards for the open day. Four are reserved for the entrance map and event schedule. The rest are available for student projects. Please put your name on the board you plan to use.",
    "prompt": "How many boards are available for student projects?",
    "choices": [
      "Four.",
      "Twelve.",
      "Sixteen.",
      "Twenty."
    ],
    "right": 2,
    "why": "總共租了 20 塊展示板，其中 4 塊留給入口地圖與活動時程，所以學生作品可用 16 塊。"
  },
  {
    "id": "mk07",
    "mode": "R",
    "part": 5,
    "skill": "動詞後的受詞補語",
    "material": "",
    "prompt": "The revised schedule allows every instructor _____ a short break between classes.",
    "choices": [
      "to take",
      "takes",
      "taken",
      "taking"
    ],
    "right": 0,
    "why": "allow someone to do something 表示「讓某人能做某事」，因此用 to take。"
  },
  {
    "id": "mk08",
    "mode": "R",
    "part": 5,
    "skill": "判斷名詞單複數",
    "material": "",
    "prompt": "The panel will review several _____ for the unused courtyard.",
    "choices": [
      "propose",
      "proposed",
      "proposing",
      "proposals"
    ],
    "right": 3,
    "why": "several 後面接複數可數名詞。proposals 指多項提案，其他選項都是動詞形式。"
  },
  {
    "id": "mk09",
    "mode": "R",
    "part": 6,
    "skill": "從例子推回規則",
    "material": "In the new staff directory, you can search by skill as well as by name. _____. This is useful when you know what help you need but do not know whom to ask.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "The old directory had a green cover.",
      "For example, entering “bookkeeping” lists colleagues with accounting experience.",
      "All staff receive the same holiday allowance.",
      "The search page is closed on public holidays."
    ],
    "right": 1,
    "why": "前句介紹可以按技能搜尋，後句說即使不知道要找誰也能求助。以 bookkeeping 找到有會計經驗的同事，正好示範這個功能。"
  },
  {
    "id": "mk10",
    "mode": "R",
    "part": 6,
    "skill": "選擇符合語境的動詞",
    "material": "Thank you for agreeing to read our proposal. The attached version contains information we have not announced. Please do not _____ it to anyone outside the review panel. We will send you a public version next week.",
    "prompt": "Which word best fills the gap?",
    "choices": [
      "repair",
      "weigh",
      "forward",
      "assemble"
    ],
    "right": 2,
    "why": "附件含有尚未公布的資訊。forward it to anyone 指把檔案轉寄給別人，符合限制傳閱的語境。"
  },
  {
    "id": "mk11",
    "mode": "R",
    "part": 7,
    "skill": "區分延期與換場",
    "material": "Outdoor cinema notice • In light rain, screenings continue in the covered pavilion at the scheduled time. If high winds make the pavilion unsafe, we postpone the screening and email ticket holders a new date. Tickets remain valid for that date.",
    "prompt": "What happens if there is light rain but no high wind?",
    "choices": [
      "The film is shown on time in the pavilion.",
      "Ticket holders must choose a new date.",
      "The showing moves to the following day.",
      "Tickets are refunded automatically."
    ],
    "right": 0,
    "why": "小雨時只改到有遮蔽的涼亭，仍依原定時間放映。只有強風吹到涼亭不安全時，才會延期。"
  },
  {
    "id": "mk12",
    "mode": "R",
    "part": 7,
    "skill": "整合價目與優惠時段",
    "material": "Copy center rates • Binding costs $4 per booklet. Jobs collected after 4 p.m. receive a $6 discount on the total binding charge if the order contains at least ten booklets.\nCollection slip • Twelve booklets, binding only. Pickup at 4:30 p.m.",
    "prompt": "How much is due for this order?",
    "choices": [
      "$48.",
      "$54.",
      "$66.",
      "$42."
    ],
    "right": 3,
    "why": "12 本的裝訂費是 12 × 4 = 48 元。數量達十本且下午四點後取件，整單減 6 元，應付 42 元。"
  },
  {
    "id": "ml01",
    "mode": "L",
    "part": 2,
    "skill": "確認建議的日期",
    "material": "Would Friday morning work for the equipment inspection?",
    "prompt": "Choose the best response.",
    "choices": [
      "It works on batteries.",
      "The equipment is brand new.",
      "The workshop is empty then, so yes."
    ],
    "right": 2,
    "why": "Would ... work? 在這裡是詢問時間是否合適。對方說那時工作間沒人使用，表示可以安排檢查。"
  },
  {
    "id": "ml02",
    "mode": "L",
    "part": 2,
    "skill": "判斷數量需求",
    "material": "Do we need to order more visitor wristbands?",
    "prompt": "Choose the best response.",
    "choices": [
      "There’s an unopened box under my desk.",
      "The visitors wore blue shirts.",
      "The band plays at seven."
    ],
    "right": 0,
    "why": "詢問是否需要補訂時，指出桌下還有一盒未開封的手環，是提供庫存資訊讓對方判斷。"
  },
  {
    "id": "ml03",
    "mode": "L",
    "part": 3,
    "skill": "理解電話轉接安排",
    "material": "I have a caller asking about the rent on an empty shop. Should I put her through to repairs?||Send her to leasing. Repairs only handles problems reported by our current tenants.",
    "prompt": "Which team should receive the call?",
    "choices": [
      "Repairs.",
      "Leasing.",
      "Payroll.",
      "Security."
    ],
    "right": 1,
    "why": "來電者打聽空店面的租金，應找租賃部門 leasing。維修部門只處理現有房客通報的問題。"
  },
  {
    "id": "ml04",
    "mode": "L",
    "part": 3,
    "skill": "判讀先決條件",
    "material": "Can I start packing these donated books for the school?||Please wait until I’ve counted them. The school needs the exact number for its records, and it’s easier to count them on the shelves.",
    "prompt": "What must happen before the books are packed?",
    "choices": [
      "The shelves must be moved.",
      "The school must send more boxes.",
      "The book titles must be translated.",
      "Someone must determine the total number of books."
    ],
    "right": 3,
    "why": "wait until I’ve counted them 表示要先清點再裝箱；學校需要確切數量做紀錄。"
  },
  {
    "id": "ml05",
    "mode": "L",
    "part": 4,
    "skill": "從廣播找出服務對象",
    "material": "Attention, passengers. A coach will leave from bay eight for Lakeview in ten minutes. It replaces the canceled train and will accept tickets for that train. Passengers traveling beyond Lakeview should speak to the agent by the timetable for onward travel arrangements.",
    "prompt": "Who should speak to the agent?",
    "choices": [
      "Everyone boarding at bay eight.",
      "Passengers whose final stop is past Lakeview.",
      "Only people buying new train tickets.",
      "Passengers ending their journey at Lakeview."
    ],
    "right": 1,
    "why": "beyond Lakeview 指目的地還在 Lakeview 更遠處。這些旅客要找服務人員安排後續行程。"
  },
  {
    "id": "ml06",
    "mode": "L",
    "part": 4,
    "skill": "辨認試用服務的下一步",
    "material": "Thanks for borrowing our demonstration coffee grinder. We have included a prepaid return label in the box. At the end of the trial, put the grinder back in its packaging, attach the label, and leave it with the courier at your regular afternoon pickup.",
    "prompt": "What does the company provide for returning the grinder?",
    "choices": [
      "A new grinder.",
      "A special morning pickup.",
      "A label with postage already paid.",
      "A refund for buying packaging."
    ],
    "right": 2,
    "why": "prepaid return label 指郵資已付的退貨標籤。客戶用原包裝裝好後，交給平日下午來收件的快遞員即可。"
  },
  {
    "id": "ml07",
    "mode": "R",
    "part": 5,
    "skill": "辨別修飾對象",
    "material": "",
    "prompt": "The museum hired a guide who speaks both languages _____.",
    "choices": [
      "fluent",
      "fluency",
      "fluencies",
      "fluently"
    ],
    "right": 3,
    "why": "空格修飾動詞 speaks，應用副詞 fluently，表示能流利使用兩種語言。"
  },
  {
    "id": "ml08",
    "mode": "R",
    "part": 5,
    "skill": "現在完成式的被動語態",
    "material": "",
    "prompt": "Since January, three neighborhood shops have _____ into shared studios.",
    "choices": [
      "been converted",
      "converting",
      "convert",
      "conversion"
    ],
    "right": 0,
    "why": "店面是被改建的對象。have been converted into 表示從一月以來已有三間店面被改成共用工作室。"
  },
  {
    "id": "ml09",
    "mode": "R",
    "part": 6,
    "skill": "推論委婉提醒",
    "material": "Dear speakers, your session includes ten minutes for questions. _____. If your slides take up the entire session, the audience will have no chance to ask about your work.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "Our guests have already left the building.",
      "Please allow for those ten minutes when planning your talk.",
      "The projector comes with a spare cable.",
      "The audience will choose the venue."
    ],
    "right": 1,
    "why": "後句提醒投影片講太久就沒有提問時間，因此前一句要請講者規劃內容時預留十分鐘。"
  },
  {
    "id": "ml10",
    "mode": "R",
    "part": 6,
    "skill": "由時間線選擇時態",
    "material": "We tested our new return kiosk at one store last month. During that trial, customers _____ nearly 300 items without assistance. We now plan to install kiosks at two more stores.",
    "prompt": "Which word best fills the gap?",
    "choices": [
      "returning",
      "will return",
      "returned",
      "to return"
    ],
    "right": 2,
    "why": "last month 說明試辦已結束。During that trial 描述試辦期間發生的事，應用過去式 returned。"
  },
  {
    "id": "ml11",
    "mode": "R",
    "part": 7,
    "skill": "解讀交換活動規則",
    "material": "Plant swap rules • Bring one healthy plant in a pot and receive one swap token. Exchange a token for any plant on the swap tables. Pots on the display shelf are on loan from the garden club and are excluded from the swap.",
    "prompt": "Which plant may a visitor take with a swap token?",
    "choices": [
      "Any plant on the swap tables.",
      "Any plant on the garden club’s display shelf.",
      "Only a plant of the same size as the one brought.",
      "Only a plant supplied by the garden club."
    ],
    "right": 0,
    "why": "代幣可換交換桌上的任一盆植物。展示架上的盆栽由園藝社出借，並未開放交換。"
  },
  {
    "id": "ml12",
    "mode": "R",
    "part": 7,
    "skill": "比對交通與報到時限",
    "material": "Visitor instructions • Check in at reception no later than 9:40. Allow 15 minutes to walk from North Station to reception.\nTrain arrivals at North Station • 8:55, 9:20, 9:30, 9:50.",
    "prompt": "Which is the latest listed train arrival that allows enough time to check in?",
    "choices": [
      "8:55.",
      "9:30.",
      "9:50.",
      "9:20."
    ],
    "right": 3,
    "why": "最晚 9:40 報到，要預留 15 分鐘步行，火車最晚須在 9:25 抵達。表列班次中，最後一班符合的是 9:20。"
  },
  {
    "id": "mm01",
    "mode": "L",
    "part": 2,
    "skill": "確認物品交接",
    "material": "Who has the measuring wheel for the site visit?",
    "prompt": "Choose the best response.",
    "choices": [
      "Marta signed it out this morning.",
      "It takes about half an hour.",
      "Along the back fence."
    ],
    "right": 0,
    "why": "Who 問持有人。signed it out 指登記借出，表示測量輪在 Marta 手上。"
  },
  {
    "id": "mm02",
    "mode": "L",
    "part": 2,
    "skill": "理解請求的目的",
    "material": "Could you hold the lift for a moment?",
    "prompt": "Choose the best response.",
    "choices": [
      "It holds six people.",
      "It was serviced last week.",
      "Of course. I’ll keep the doors open."
    ],
    "right": 2,
    "why": "hold the lift 是請人讓電梯等一下。keep the doors open 是對這項請求的直接回應。"
  },
  {
    "id": "mm03",
    "mode": "L",
    "part": 3,
    "skill": "聽出更動的原因",
    "material": "The layout looks fine on my screen. Why are the captions being moved?||When the booklet is folded, two of them disappear into the crease. Moving them a little will keep every word visible.",
    "prompt": "Why will the captions be moved?",
    "choices": [
      "The editor wants shorter sentences.",
      "The fold hides part of the text.",
      "The photographs were removed.",
      "The screen displays the wrong colors."
    ],
    "right": 1,
    "why": "crease 指紙張的折痕。螢幕上的版面正常，但印成冊並摺起來時，折痕會遮住部分圖說。"
  },
  {
    "id": "mm04",
    "mode": "L",
    "part": 3,
    "skill": "辨認替代作法",
    "material": "We only have one microphone for the panel. Should we rent another?||The speakers can share this one. I’ll repeat questions from the audience into it so everyone can hear.",
    "prompt": "How will the audience’s questions be made audible?",
    "choices": [
      "A second microphone will be rented.",
      "Panelists will read them from a screen.",
      "The audience will move onto the stage.",
      "The second speaker will repeat them into the microphone."
    ],
    "right": 3,
    "why": "repeat questions ... into it 說明第二位說話者會用現有的麥克風複述問題。"
  },
  {
    "id": "mm05",
    "mode": "L",
    "part": 4,
    "skill": "區分通知適用時段",
    "material": "A notice for drivers at Parkside Garage. Starting next week, the entrance on Elm Street will close at six each evening. After that, enter through the ramp on Oak Street. The exit on Elm Street will stay open all night.",
    "prompt": "How should a driver enter the garage at seven in the evening next week?",
    "choices": [
      "Use the ramp on Oak Street.",
      "Enter through the Elm Street exit.",
      "Wait until the next morning.",
      "Use the Elm Street entrance."
    ],
    "right": 0,
    "why": "下週起 Elm Street 的入口傍晚六點關閉，晚上七點要從 Oak Street 的坡道進入。Elm Street 整晚開放的是出口。"
  },
  {
    "id": "mm06",
    "mode": "L",
    "part": 4,
    "skill": "判斷留言期待的回應",
    "material": "Hello, this is Priya from the ceramics studio. Your bowl has come out of the kiln. We usually post finished work, but you mentioned that you might be nearby on Friday. Could you let me know whether to wrap the bowl for shipping or set it aside for pickup?",
    "prompt": "What does Priya ask the customer to decide?",
    "choices": [
      "Which glaze to apply.",
      "When to fire the bowl.",
      "How to receive the finished bowl.",
      "How many bowls to order."
    ],
    "right": 2,
    "why": "碗已經出窯，Priya 正在等顧客決定要郵寄，還是留在工作室自取。"
  },
  {
    "id": "mm07",
    "mode": "R",
    "part": 5,
    "skill": "被動語態中的過去分詞",
    "material": "",
    "prompt": "The street-level entrance will remain closed until the new lock has been _____.",
    "choices": [
      "install",
      "installation",
      "installing",
      "installed"
    ],
    "right": 3,
    "why": "has been 後接過去分詞 installed，表示新鎖完成安裝後才會重新開放入口。"
  },
  {
    "id": "mm08",
    "mode": "R",
    "part": 5,
    "skill": "指示代名詞的替代用法",
    "material": "",
    "prompt": "The lockers in the west wing are larger than _____ in the east wing.",
    "choices": [
      "that",
      "those",
      "theirs",
      "this"
    ],
    "right": 1,
    "why": "比較的是兩區的置物櫃。those in the east wing 代替複數名詞 the lockers in the east wing。"
  },
  {
    "id": "mm09",
    "mode": "R",
    "part": 6,
    "skill": "判斷期限的起算點",
    "material": "Dear members, you can now reserve a tool online. We will email you when it is ready. From that point, you have two working days to collect it. _____. After the two days, the tool goes back into the lending pool.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "The collection period begins with our email, even if you placed the request earlier.",
      "The tool is yours to keep after the second day.",
      "A tool can only be reserved at the counter.",
      "Staff will email the previous borrower your address."
    ],
    "right": 0,
    "why": "From that point 承接前一句的備妥通知。兩個工作日是從收到通知起算，並非從預約當下起算。"
  },
  {
    "id": "mm10",
    "mode": "R",
    "part": 6,
    "skill": "辨識更正說明",
    "material": "In yesterday’s invitation, we listed Hall B as the venue for the designers’ breakfast. That hall is hosting a different event. The breakfast will _____ take place in Hall D. Your original ticket is valid there.",
    "prompt": "Which word best fills the gap?",
    "choices": [
      "formerly",
      "rarely",
      "instead",
      "equally"
    ],
    "right": 2,
    "why": "前文更正誤列的 B 廳。instead 表示早餐會改在 D 廳舉行。"
  },
  {
    "id": "mm11",
    "mode": "R",
    "part": 7,
    "skill": "辨認優惠的使用條件",
    "material": "Rainy-day voucher • If rain interrupts your outdoor lesson after it has started, the coach will give you a voucher for one group lesson. Use it within 30 days. It cannot be applied to private coaching or exchanged for cash.",
    "prompt": "Which use of the voucher is permitted?",
    "choices": [
      "Exchanging it for a refund that week.",
      "Taking a group lesson two weeks later.",
      "Booking a private lesson the next day.",
      "Taking a group lesson two months later."
    ],
    "right": 1,
    "why": "補課券限 30 天內用於團體課。兩週後上團體課同時符合時限與課程類型。"
  },
  {
    "id": "mm12",
    "mode": "R",
    "part": 7,
    "skill": "整合人數與租用級距",
    "material": "Locker hire • A small bank has 6 lockers and costs $18 per day. A large bank has 10 lockers and costs $25 per day. Banks may be combined.\nTeam note • Sixteen runners each need a separate locker for one day.",
    "prompt": "What is the lowest total hire cost that meets the team’s needs?",
    "choices": [
      "$36.",
      "$50.",
      "$54.",
      "$43."
    ],
    "right": 3,
    "why": "一小組加一大組剛好有 16 格，只需 18＋25＝43 元。兩小組只有 12 格，兩大組或三小組都較貴。"
  },
  {
    "id": "mn01",
    "mode": "L",
    "part": 2,
    "skill": "辨認二選一的回應",
    "material": "Is the new seating chart in the email itself or in an attachment?",
    "prompt": "Choose the best response.",
    "choices": [
      "The seats are near the front.",
      "There’s a PDF attached.",
      "I sat beside the coordinator."
    ],
    "right": 1,
    "why": "題目問座位表在信件內文還是附件。a PDF attached 表示座位表在附加的 PDF 檔裡。"
  },
  {
    "id": "mn02",
    "mode": "L",
    "part": 2,
    "skill": "辨認行程衝突",
    "material": "Why can’t Lee join the supplier call at eleven?",
    "prompt": "Choose the best response.",
    "choices": [
      "It’s the supplier’s first order.",
      "The call went very well.",
      "He’ll be showing a client around the plant then."
    ],
    "right": 2,
    "why": "Why 問無法參加的原因。then 指十一點，Lee 當時已有帶客戶參觀工廠的安排。"
  },
  {
    "id": "mn03",
    "mode": "L",
    "part": 3,
    "skill": "推論修訂要點",
    "material": "I timed our station announcement. It runs twelve seconds over the limit.||Let’s keep the platform change and take out the welcome message. Travelers need the new platform number most.",
    "prompt": "What do the speakers plan to remove?",
    "choices": [
      "The greeting.",
      "The platform number.",
      "The train’s destination.",
      "The time limit."
    ],
    "right": 0,
    "why": "take out the welcome message 就是刪除開場問候，以便在時限內保留重要的月台變更資訊。"
  },
  {
    "id": "mn04",
    "mode": "L",
    "part": 3,
    "skill": "核對缺少的資料",
    "material": "Can I release this payment to the caterer? The amount matches the order.||Not yet. The invoice has no event date. Ask them to add it so we can charge the right department.",
    "prompt": "What should the caterer add to the invoice?",
    "choices": [
      "A different total.",
      "A new menu.",
      "The name of every guest.",
      "The date of the event."
    ],
    "right": 3,
    "why": "金額已與訂單相符，但發票缺少活動日期。補上日期後，公司才能把費用歸入正確部門。"
  },
  {
    "id": "mn05",
    "mode": "L",
    "part": 4,
    "skill": "辨識數量與變動",
    "material": "Good afternoon, workshop assistants. Fourteen participants registered for the morning class. Two have moved to the afternoon class, and one new participant has joined the morning group. Please prepare one kit for each person now in the morning group.",
    "prompt": "How many kits does the morning group need now?",
    "choices": [
      "Eleven.",
      "Twelve.",
      "Thirteen.",
      "Fifteen."
    ],
    "right": 2,
    "why": "原本 14 人，2 人轉去下午班，另有 1 人加入上午班，所以需要 14－2＋1＝13 份材料。"
  },
  {
    "id": "mn06",
    "mode": "L",
    "part": 4,
    "skill": "聽出公告的目的",
    "material": "For those taking part in the river cleanup, we’ll weigh the collected material at the finish point. Please bring your bags to the weighing table before putting them in the bins. The figures will help us compare this year’s collection with last year’s.",
    "prompt": "Why are volunteers asked to visit the weighing table?",
    "choices": [
      "To collect a new bag.",
      "To measure the material for a yearly comparison.",
      "To separate their personal belongings.",
      "To check the weight of the bins before the event."
    ],
    "right": 1,
    "why": "主辦方要記錄本次清理物的重量，才能與去年比較，因此袋子須先秤重再投入收集桶。"
  },
  {
    "id": "mn07",
    "mode": "R",
    "part": 5,
    "skill": "辨認轉折介系詞",
    "material": "",
    "prompt": "_____ a sharp rise in paper costs, the printer kept its quoted price.",
    "choices": [
      "Although",
      "Because",
      "Despite",
      "Unless"
    ],
    "right": 2,
    "why": "空格後是名詞片語 a sharp rise。Despite 接名詞，表示儘管紙價大漲，印刷廠仍維持報價。"
  },
  {
    "id": "mn08",
    "mode": "R",
    "part": 5,
    "skill": "辨認修飾人的分詞",
    "material": "",
    "prompt": "Employees _____ in the weekend language course should contact the training office.",
    "choices": [
      "interest",
      "interesting",
      "interests",
      "interested"
    ],
    "right": 3,
    "why": "interested in 表示對某事感興趣。Employees interested in ... 相當於 Employees who are interested in ...。"
  },
  {
    "id": "mn09",
    "mode": "R",
    "part": 6,
    "skill": "連結問題與改進措施",
    "material": "Our reception team noticed that first-time visitors often waited in the wrong queue. _____. Since that change, staff have spent less time redirecting people.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "We placed signs above the queues showing which service each one offers.",
      "Visitor numbers were higher last spring.",
      "The reception desk opens at eight on weekdays.",
      "Several staff members walk to work."
    ],
    "right": 0,
    "why": "that change 要指一項改善排錯隊的措施。用標示說明每列隊伍辦理的服務，能減少人員指引的時間。"
  },
  {
    "id": "mn10",
    "mode": "R",
    "part": 6,
    "skill": "從語境選擇動詞",
    "material": "Your plant order is ready to ship. Our courier cannot leave live plants outside an empty office. Please _____ someone to accept the delivery at your address on Friday. A signature will be required.",
    "prompt": "Which verb best fills the gap?",
    "choices": [
      "predict",
      "designate",
      "weigh",
      "export"
    ],
    "right": 1,
    "why": "快遞需要有人簽收活體植物。designate someone to accept the delivery 指指定一位收件人。"
  },
  {
    "id": "mn11",
    "mode": "R",
    "part": 7,
    "skill": "區分免費與付費項目",
    "material": "Walking festival notice • Guided walks are free. A ticket is required for each walk because group sizes are limited. The optional shuttle back to the starting point costs $3 and is paid for on board. Walkers may return on foot.",
    "prompt": "What must a participant who plans to walk back do?",
    "choices": [
      "Buy a shuttle ticket in advance.",
      "Pay $3 at the starting point.",
      "Obtain a ticket for the guided walk.",
      "Reserve a seat on the shuttle."
    ],
    "right": 2,
    "why": "導覽健行免費，但因人數有限仍須取得活動票。自行步行返回的人毋須購買接駁服務。"
  },
  {
    "id": "mn12",
    "mode": "R",
    "part": 7,
    "skill": "比對開放時段與工作需求",
    "material": "Recording booth availability • Tuesday: 9:00–9:45, 10:00–11:30, 13:00–14:00.\nProducer’s message • We need 15 minutes for setup and 55 for recording. Both must fit in one uninterrupted slot.",
    "prompt": "Which slot can the producer use?",
    "choices": [
      "9:00–9:45 only.",
      "13:00–14:00 only.",
      "Both 9:00–9:45 and 13:00–14:00.",
      "10:00–11:30 only."
    ],
    "right": 3,
    "why": "架設與錄音合計需要連續 70 分鐘。三個時段分別為 45、90、60 分鐘，只有 10:00 到 11:30 足夠。"
  },
  {
    "id": "mo01",
    "mode": "L",
    "part": 2,
    "skill": "辨認文件位置",
    "material": "Where should I file the signed leases?",
    "prompt": "Choose the best response.",
    "choices": [
      "For another twelve months.",
      "In the blue cabinet behind reception.",
      "The landlord signed yesterday."
    ],
    "right": 1,
    "why": "Where 詢問歸檔地點，只有接待處後方的藍色櫃子回答了位置。"
  },
  {
    "id": "mo02",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Is the pottery wheel free for my demonstration this morning?",
    "prompt": "Choose the best response.",
    "choices": [
      "The clay comes in ten-pound bags.",
      "The wheel turns clockwise.",
      "Rita's class has it until lunch."
    ],
    "right": 2,
    "why": "Rita 的班級會用陶輪到午餐時間，暗示上午無法借用。"
  },
  {
    "id": "mo03",
    "mode": "L",
    "part": 3,
    "skill": "聽出尺寸限制",
    "material": "Can we take the framed map through the front entrance?||I measured the doorway. The frame fits through it, but the corner beyond it is too tight to turn.||Let's use the straight corridor from the loading bay.",
    "prompt": "Why will the speakers use the loading bay?",
    "choices": [
      "There is too little turning space near the front entrance.",
      "The frame is taller than the front doorway.",
      "The front entrance is locked.",
      "The loading bay has a lift."
    ],
    "right": 0,
    "why": "門框能通過，問題是進門後的轉角空間太小。卸貨區連接的是直走廊。"
  },
  {
    "id": "mo04",
    "mode": "L",
    "part": 3,
    "skill": "辨認決定依據",
    "material": "I have two versions of the booklet cover. Do you prefer the glossy one?||It catches the light when people read outdoors. Let's use the matte finish.||All right. I'll tell the printer.",
    "prompt": "Why does the second speaker prefer the matte cover?",
    "choices": [
      "It costs less to print.",
      "It dries more quickly.",
      "It has space for a larger title.",
      "It produces less glare outdoors."
    ],
    "right": 3,
    "why": "說話者指出亮面在戶外會反光，因此選擇霧面封面。"
  },
  {
    "id": "mo05",
    "mode": "L",
    "part": 4,
    "skill": "時間變更",
    "material": "A message for the team fitting the new shelves. The truck was due at a quarter past ten. The driver now expects to reach the shop twenty minutes later than that. Please meet the truck when it arrives. The shop will open at eleven as usual.",
    "prompt": "When should the team meet the truck?",
    "choices": [
      "At 10:15.",
      "At 10:35.",
      "At 10:55.",
      "At 11:00."
    ],
    "right": 1,
    "why": "原訂 10:15，司機預計晚 20 分鐘抵達，因此接車時間是 10:35。11:00 是商店開門時間。"
  },
  {
    "id": "mo06",
    "mode": "L",
    "part": 4,
    "skill": "依分類選擇處理方式",
    "material": "This is a reminder for stallholders at the flower market. Leave empty wooden crates beside your stall for the growers to collect. Flatten any cardboard cartons and take those to the bin by the gate. Please keep the walkway clear.",
    "prompt": "What should stallholders do with wooden crates?",
    "choices": [
      "Flatten them before closing.",
      "Put them in the bin by the gate.",
      "Leave them beside their stalls.",
      "Return them to the market office."
    ],
    "right": 2,
    "why": "種植者會到攤位旁收木箱。壓平後送到門邊回收桶的是紙箱。"
  },
  {
    "id": "mo07",
    "mode": "R",
    "part": 5,
    "skill": "辨認完成時態",
    "material": "",
    "prompt": "By the time the electrician arrived yesterday, the caretaker _____ the power to the damaged sign.",
    "choices": [
      "will disconnect",
      "is disconnecting",
      "had disconnected",
      "disconnects"
    ],
    "right": 2,
    "why": "切斷電源發生在昨天技師抵達之前，較早的過去動作用 had disconnected。"
  },
  {
    "id": "mo08",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "The tailor took a final _____ of the sleeve before cutting the cloth.",
    "choices": [
      "measurable",
      "measurably",
      "measured",
      "measurement"
    ],
    "right": 3,
    "why": "a final 後需要名詞，take a measurement of 表示測量某物的尺寸。"
  },
  {
    "id": "mo09",
    "mode": "R",
    "part": 6,
    "skill": "連結措施與原因",
    "material": "We used to send every workshop participant a printed map. Many visitors told us they arrived by different routes. _____. The links in that message open walking, cycling, and driving directions.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "We now email a choice of routes before each workshop.",
      "We ordered thicker paper for future maps.",
      "The main road was built in the last century.",
      "Registration closes when all seats are filled."
    ],
    "right": 0,
    "why": "後句的 that message 和 links 呼應改用電子郵件提供多條路線，也解決參加者來程不同的問題。"
  },
  {
    "id": "mo10",
    "mode": "R",
    "part": 6,
    "skill": "選擇合理的篇章連接詞",
    "material": "Routine polishing can be done while the hall is open. Replacing a cracked floor tile, _____, requires us to close the affected area until the adhesive dries.",
    "prompt": "Which expression best fills the gap?",
    "choices": [
      "for example",
      "by contrast",
      "as a result",
      "in addition to"
    ],
    "right": 1,
    "why": "兩句對照不同的施工條件，前者可照常開放，後者需要封閉區域，選 by contrast。"
  },
  {
    "id": "mo11",
    "mode": "R",
    "part": 7,
    "skill": "辨識取件授權條件",
    "material": "Photo desk policy • To collect your own order, show the order code. Someone collecting it for you must present the code and a note signed by you. We accept a clear photo of the signed note on a phone.",
    "prompt": "What must a neighbor bring to collect a customer's order?",
    "choices": [
      "The customer's phone and a receipt.",
      "A printed note and two photographs.",
      "Only the order code.",
      "The order code and the customer's signed authorization."
    ],
    "right": 3,
    "why": "代領者需出示訂單代碼及由顧客簽名的授權書，手機中的清晰照片也可。"
  },
  {
    "id": "mo12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Linen supplier's price list • Standard tablecloths rent for $6 each. Extra-long cloths rent for $9 each. Orders of ten cloths or more qualify for free delivery. Smaller orders carry an $8 delivery fee.\nBanquet team's order • Please deliver seven standard cloths and two extra-long ones for Friday's dinner.",
    "prompt": "What is the total charge for the banquet team's order?",
    "choices": [
      "$60.",
      "$62.",
      "$68.",
      "$76."
    ],
    "right": 2,
    "why": "訂單有 7 條標準和 2 條加長桌布，租金為 7 × 6 加 2 × 9，共 60 元。合計 9 條未達免運門檻，加運費 8 元為 68 元。"
  },
  {
    "id": "mp01",
    "mode": "L",
    "part": 2,
    "skill": "確認交付方式",
    "material": "How would you like us to send the revised floor plan?",
    "prompt": "Choose the best response.",
    "choices": [
      "As a PDF attachment, please.",
      "The second floor is closed.",
      "I revised the plan on Monday."
    ],
    "right": 0,
    "why": "How 詢問寄送方式，以 PDF 附件寄送直接回答了問題。"
  },
  {
    "id": "mp02",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Should we print another hundred menus tonight?",
    "prompt": "Choose the best response.",
    "choices": [
      "The soup changes every Monday.",
      "There are two unopened cartons from yesterday's print run.",
      "I had lunch at the new café."
    ],
    "right": 1,
    "why": "對方指出昨天印的菜單還有兩箱未開，暗示可以先用現有庫存。"
  },
  {
    "id": "mp03",
    "mode": "L",
    "part": 3,
    "skill": "時間變更",
    "material": "I put the safety walk on my calendar for Wednesday afternoon. Is that still right?||The inspector has to leave town on Wednesday morning, so we've brought it forward to Tuesday. The two o'clock start stays the same.||Thanks. I'll meet you at the main gate.",
    "prompt": "When will the safety walk take place?",
    "choices": [
      "Wednesday at two.",
      "Tuesday morning.",
      "Tuesday at two.",
      "Wednesday morning."
    ],
    "right": 2,
    "why": "brought it forward to Tuesday 表示提前到週二，開始時間仍是下午兩點。"
  },
  {
    "id": "mp04",
    "mode": "L",
    "part": 3,
    "skill": "找出尚待確認的細節",
    "material": "Your estimate lists the oak frame and the glass. Does it include hanging the mirror?||No, that depends on the wall. Could you send us a close-up of its surface?||I'll take one before the decorators arrive.",
    "prompt": "What will the customer do next?",
    "choices": [
      "Buy a different mirror.",
      "Ask for a wooden wall.",
      "Install the frame.",
      "Send a photograph of the wall."
    ],
    "right": 3,
    "why": "報價尚未含安裝，店家要先看牆面。顧客最後答應拍近照。"
  },
  {
    "id": "mp05",
    "mode": "L",
    "part": 4,
    "skill": "掌握公告目的",
    "material": "A note for stall assistants at today's book fair. Our receipt printer has run out of paper. Until the replacement roll arrives, use the numbered receipt pads under the counter. Give the top copy to the buyer and keep the second copy in the pad.",
    "prompt": "Why is the announcement being made?",
    "choices": [
      "To explain a temporary way to issue receipts.",
      "To announce a change in book prices.",
      "To ask buyers to return their receipts.",
      "To introduce a new numbering system."
    ],
    "right": 0,
    "why": "收據機缺紙，廣播說明紙捲抵達前如何用手寫收據及如何分配兩聯。"
  },
  {
    "id": "mp06",
    "mode": "L",
    "part": 4,
    "skill": "辨認必備文件",
    "material": "Thank you for calling the harbor permit office. To renew a permit online, upload a copy of your current insurance certificate. We can retrieve your original application ourselves, so there is no need to send it again. You will receive an email once the renewal is approved.",
    "prompt": "Which document should a permit holder upload?",
    "choices": [
      "The approval email.",
      "The original application.",
      "A payment receipt.",
      "A current insurance certificate."
    ],
    "right": 3,
    "why": "續證時須上傳有效保險證明。原始申請書由辦公室自行調閱，核准信則在完成後寄出。"
  },
  {
    "id": "mp07",
    "mode": "R",
    "part": 5,
    "skill": "選擇關係副詞",
    "material": "",
    "prompt": "The depot has a covered area _____ drivers can inspect their vans before departure.",
    "choices": [
      "whose",
      "where",
      "which",
      "what"
    ],
    "right": 1,
    "why": "後面已有完整子句 drivers can inspect their vans，where 表示「在該區域」。"
  },
  {
    "id": "mp08",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "To protect the lenses, pack each projector _____ in its own padded case.",
    "choices": [
      "separate",
      "separation",
      "separately",
      "separates"
    ],
    "right": 2,
    "why": "空格修飾動作 pack，要用副詞 separately，表示每台投影機分開裝箱。"
  },
  {
    "id": "mp09",
    "mode": "R",
    "part": 6,
    "skill": "辨別用字與語境",
    "material": "The new aprons will be available in four sizes. Before we place the bulk order, each team leader should _____ how many aprons of each size the team needs. Send the figures to Purchasing by Friday.",
    "prompt": "Which verb best fills the gap?",
    "choices": [
      "polish",
      "postpone",
      "fasten",
      "confirm"
    ],
    "right": 3,
    "why": "採購需要各尺寸的確切數量，故請各組長確認數字，選 confirm。"
  },
  {
    "id": "mp10",
    "mode": "R",
    "part": 6,
    "skill": "推論後文所指物件",
    "material": "Some artists ship their pieces to our gallery in reusable cases. _____. We attach those tags to the empty cases so we can return each one to the right artist after the exhibition.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "We ask each artist to include two tags bearing their name.",
      "We hang large pieces near the entrance.",
      "We have extended weekend opening hours.",
      "We photograph every piece before unpacking the next one."
    ],
    "right": 0,
    "why": "those tags 需要先出現的標籤作指涉；寫上藝術家姓名才方便依標籤歸還箱子。"
  },
  {
    "id": "mp11",
    "mode": "R",
    "part": 7,
    "skill": "辨識報銷憑證",
    "material": "Travel desk memo • To claim a taxi fare, attach an itemized receipt. If the driver cannot provide one, submit the trip record from the booking app instead. A bank statement alone is insufficient because it does not show the route.",
    "prompt": "What may an employee submit when an itemized taxi receipt is unavailable?",
    "choices": [
      "A bank statement showing the payment.",
      "The trip record from the booking app.",
      "A copy of the driver's schedule.",
      "A map of all local taxi routes."
    ],
    "right": 1,
    "why": "備忘錄准許用叫車 App 的行程紀錄替代明細收據，銀行對帳單缺少路線資料。"
  },
  {
    "id": "mp12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Kiln booking chart • Kiln A holds pieces up to 30 cm tall and is free on Tuesday. Kiln B holds pieces up to 50 cm tall and is free on Friday. Kiln C holds pieces up to 45 cm tall and is free on Wednesday.\nArtist's message • My new vase is 42 cm tall. I can bring it any day this week, but it must be fired before Friday.",
    "prompt": "Which kiln should the artist reserve?",
    "choices": [
      "Kiln A on Tuesday.",
      "Kiln B on Friday.",
      "Kiln C on Wednesday.",
      "Either Kiln A or Kiln B."
    ],
    "right": 2,
    "why": "花瓶高 42 公分且須在週五前燒製。A 的高度不足，B 的時段太晚，只有週三的 C 同時符合兩項要求。"
  },
  {
    "id": "mq01",
    "mode": "L",
    "part": 2,
    "skill": "確認數量",
    "material": "How many folding screens should we take to the trade fair?",
    "prompt": "Choose the best response.",
    "choices": [
      "The screens fold in half.",
      "Four, including the spare.",
      "By the service lift."
    ],
    "right": 1,
    "why": "How many 詢問件數。包括備用的那一面，總共要帶四面屏風。"
  },
  {
    "id": "mq02",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Can I pay for the fabric samples with a company card?",
    "prompt": "Choose the best response.",
    "choices": [
      "The striped fabric is in stock.",
      "I left my business cards upstairs.",
      "Our card reader is out for repair today."
    ],
    "right": 2,
    "why": "讀卡機正在送修，暗示目前無法在此刷公司卡。business cards 指名片。"
  },
  {
    "id": "mq03",
    "mode": "L",
    "part": 3,
    "skill": "辨認分配原因",
    "material": "Shall we give both volunteer teams the same colored vests?||Let's give the guides yellow ones. Visitors need to spot them in the crowd. The people setting up tables can wear gray.||I'll sort them into two piles.",
    "prompt": "Why will the guides wear yellow?",
    "choices": [
      "So visitors can recognize them easily.",
      "So they can enter the storage room.",
      "Because the gray vests are too small.",
      "Because they are setting up the tables."
    ],
    "right": 0,
    "why": "黃背心讓訪客在人群中認出導覽員。灰背心是給布置桌椅的人。"
  },
  {
    "id": "mq04",
    "mode": "L",
    "part": 3,
    "skill": "時間變更",
    "material": "I wrote down ten forty for the sound check. Is that right?||That was the original time. The quartet wants an extra ten minutes on stage, so the engineer has moved our check back to ten fifty. The doors still open at eleven thirty.||I'll let the announcer know.",
    "prompt": "When will the sound check begin?",
    "choices": [
      "At 10:30.",
      "At 10:40.",
      "At 11:30.",
      "At 10:50."
    ],
    "right": 3,
    "why": "工程師把試音從 10:40 延後十分鐘至 10:50。11:30 是開放入場的時間。"
  },
  {
    "id": "mq05",
    "mode": "L",
    "part": 4,
    "skill": "辨識操作條件",
    "material": "Welcome to the parcel lockers. Scan your pickup code and wait for a door to open. If the screen accepts your code but no door opens, press the call button beside the screen. Staff can release the door from the service desk.",
    "prompt": "What should a customer do if a valid code fails to open a locker?",
    "choices": [
      "Request a new pickup code.",
      "Press the call button.",
      "Pull each locker door.",
      "Scan the parcel label."
    ],
    "right": 1,
    "why": "廣播指定條件是代碼已被接受但櫃門沒開，此時應按螢幕旁的通話鈕求助。"
  },
  {
    "id": "mq06",
    "mode": "L",
    "part": 4,
    "skill": "辨認留言請求",
    "material": "Hello, this is Nico from the campus newsletter. Your article about the rowing club is ready for print. The photograph is fine, but the caption gives only the rowers' first names. Could you send their family names before we go to press?",
    "prompt": "What does Nico need?",
    "choices": [
      "A shorter article.",
      "A different photograph.",
      "The rowers' surnames.",
      "The date of the race."
    ],
    "right": 2,
    "why": "照片本身可用，缺的是圖說中選手的姓氏。family names 和 surnames 同義。"
  },
  {
    "id": "mq07",
    "mode": "R",
    "part": 5,
    "skill": "辨認條件句時態",
    "material": "",
    "prompt": "If the spare motor _____ tomorrow, the mechanic will install it before the evening shift.",
    "choices": [
      "arrived",
      "arrives",
      "will arrive",
      "had arrived"
    ],
    "right": 1,
    "why": "表示未來可能發生的條件時，if 子句使用現在簡單式。主詞 the spare motor 為單數，選 arrives。"
  },
  {
    "id": "mq08",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "The revised catalog provides a _____ description of the care each fabric requires.",
    "choices": [
      "detail",
      "detailing",
      "details",
      "detailed"
    ],
    "right": 3,
    "why": "description 是名詞，此處需要形容詞 detailed，表示「詳細的說明」。"
  },
  {
    "id": "mq09",
    "mode": "R",
    "part": 6,
    "skill": "連結問題與解法",
    "material": "Visitors often confused our two garden gates because both were painted green. _____. Since then, callers have been able to tell staff exactly which gate they are standing beside.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "We extended the greenhouse opening hours.",
      "The garden has two full-time gardeners.",
      "We put a different bird emblem on each gate.",
      "We repainted both gates the same shade of green."
    ],
    "right": 2,
    "why": "在兩扇門上使用不同的鳥類圖案，讓訪客有明確特徵可以描述位置。"
  },
  {
    "id": "mq10",
    "mode": "R",
    "part": 6,
    "skill": "辨認語境中的動詞",
    "material": "Your booth booking includes one chair. Additional chairs are available, but space on the delivery truck is limited. Please _____ any additional chairs when you book so we can load the correct number.",
    "prompt": "Which verb best fills the gap?",
    "choices": [
      "request",
      "polish",
      "unload",
      "repair"
    ],
    "right": 0,
    "why": "展位承租人須在預訂時提出額外椅子的需求，主辦方才能依數量裝車。"
  },
  {
    "id": "mq11",
    "mode": "R",
    "part": 7,
    "skill": "判斷通知適用對象",
    "material": "Workshop access memo • Staff badges open the design studio on weekdays. Visiting designers must be met at reception by a staff member on their first visit. On later visits, they may sign in at reception and go straight to the studio.",
    "prompt": "What must a returning visiting designer do before entering the studio?",
    "choices": [
      "Collect a permanent staff badge.",
      "Wait for an escort at the studio.",
      "Schedule another first visit.",
      "Sign in at reception."
    ],
    "right": 3,
    "why": "再次來訪的設計師需先到接待處簽到，之後可自行前往工作室。"
  },
  {
    "id": "mq12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Frame shop guide • Birch and Maple frames both hold 40 cm prints. Birch must stand on a shelf. Maple can hang on a wall. Cedar hangs on a wall but holds only 30 cm prints.\nCustomer message • I want to hang my 40 cm print above the desk. Please keep it at its original size.",
    "prompt": "Which frame meets the customer's requirements?",
    "choices": [
      "Birch only.",
      "Maple only.",
      "Cedar only.",
      "Both Birch and Cedar."
    ],
    "right": 1,
    "why": "顧客要求掛牆且保留 40 公分尺寸。Birch 只能立放，Cedar 只容得下 30 公分，Maple 符合兩項條件。"
  },
  {
    "id": "mr01",
    "mode": "L",
    "part": 2,
    "skill": "確認負責人",
    "material": "Who is keeping the attendance sheet for today's briefing?",
    "prompt": "Choose the best response.",
    "choices": [
      "Marina, the shift supervisor.",
      "At the morning briefing.",
      "About twenty names."
    ],
    "right": 0,
    "why": "Who 詢問負責人。班別主管 Marina 是唯一回答人物的選項。"
  },
  {
    "id": "mr02",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Do you think this trolley will fit in the service lift?",
    "prompt": "Choose the best response.",
    "choices": [
      "The lift is on the ground floor.",
      "We lifted the boxes yesterday.",
      "I took an identical one up in it this morning."
    ],
    "right": 2,
    "why": "說話者早上用同一部電梯運過相同的推車，這個經驗間接表示尺寸合適。"
  },
  {
    "id": "mr03",
    "mode": "L",
    "part": 3,
    "skill": "找出修訂內容",
    "material": "The bakery approved the text on the new bags. Can we start printing?||One small change first. On the sample bag, the fold hides the last digit of their phone number.||I'll move the number closer to the center.",
    "prompt": "What will the first speaker change?",
    "choices": [
      "The size of the bag.",
      "The position of the phone number.",
      "The bakery's opening hours.",
      "The color of the ink."
    ],
    "right": 1,
    "why": "袋子的折線遮住了電話號碼的最後一碼，因此要把整組號碼往中央移。"
  },
  {
    "id": "mr04",
    "mode": "L",
    "part": 3,
    "skill": "辨認下一步行動",
    "material": "We have enough paint for the benches, but our brushes leave streaks on the test board.||The shop lent us a small roller. Let's try that on the other side before we paint a bench.||Good idea. I'll turn the board over.",
    "prompt": "What will the speakers do before painting a bench?",
    "choices": [
      "Mix a different color.",
      "Buy more paint.",
      "Return the roller.",
      "Test the roller on a board."
    ],
    "right": 3,
    "why": "兩人決定先在測試板背面試用滾筒，確認效果後才漆長椅。"
  },
  {
    "id": "mr05",
    "mode": "L",
    "part": 4,
    "skill": "辨識公告中的例外",
    "material": "This announcement is for runners collecting race numbers. Most runners should join the line under the white tent. If your registration confirmation shows an incorrect name, go directly to the desk with the green flag. The volunteers there can print a corrected number.",
    "prompt": "Who should go to the desk with the green flag?",
    "choices": [
      "Runners whose names were recorded incorrectly.",
      "Runners who have finished the race.",
      "Everyone collecting a race number.",
      "Volunteers returning their flags."
    ],
    "right": 0,
    "why": "綠旗櫃檯專為報名確認資料姓名有誤的跑者更正號碼布。"
  },
  {
    "id": "mr06",
    "mode": "L",
    "part": 4,
    "skill": "時間變更",
    "material": "Here is an update for members of the neighborhood film club. Our screening was advertised for Friday evening. The theater will be used for a school event that night, so the screening will take place on Sunday instead. The starting time is still seven. Saturday's editing workshop is unaffected.",
    "prompt": "When will the club show the film?",
    "choices": [
      "Friday at seven.",
      "Saturday at seven.",
      "Sunday at seven.",
      "Sunday at nine."
    ],
    "right": 2,
    "why": "放映由週五改至週日，開始時間仍是七點。週六舉行的是剪輯工作坊。"
  },
  {
    "id": "mr07",
    "mode": "R",
    "part": 5,
    "skill": "辨認被動語態",
    "material": "",
    "prompt": "All visitor badges must _____ to the security desk before guests leave the building.",
    "choices": [
      "return",
      "be returned",
      "have returned",
      "returning"
    ],
    "right": 1,
    "why": "識別證是被歸還的物品，情態動詞 must 後接 be 加過去分詞。"
  },
  {
    "id": "mr08",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "The survey will help the museum assess the _____ of its new ticketing system.",
    "choices": [
      "effective",
      "effectively",
      "effectiveness",
      "effecting"
    ],
    "right": 2,
    "why": "the 後的空格是 assess 的受詞，需用名詞 effectiveness，表示售票系統的成效。"
  },
  {
    "id": "mr09",
    "mode": "R",
    "part": 6,
    "skill": "透過例子理解篇章",
    "material": "The café buys ingredients from several nearby farms. _____, the pears in this week's tart come from an orchard just outside town. The supplier's name is printed on the menu.",
    "prompt": "Which expression best fills the gap?",
    "choices": [
      "Otherwise",
      "In contrast",
      "Nevertheless",
      "For example"
    ],
    "right": 3,
    "why": "梨子來自附近果園，是前句「向鄰近農場採購」的一個具體例子，選 For example。"
  },
  {
    "id": "mr10",
    "mode": "R",
    "part": 6,
    "skill": "依指涉補入句子",
    "material": "Our repair team used to carry loose screws in a single pouch. _____. With one compartment for each size, the technicians now spend less time searching for the right screw.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "We replaced the pouch with a divided box.",
      "Our next training day is in June.",
      "Customers can book visits online.",
      "We ordered a larger supply of screws."
    ],
    "right": 0,
    "why": "後句的 one compartment for each size 說明新收納方式有隔間，對應 divided box。"
  },
  {
    "id": "mr11",
    "mode": "R",
    "part": 7,
    "skill": "辨認取消預訂的條件",
    "material": "Community kitchen policy • Groups may cancel without a fee up to 48 hours before their booked session. After that, the full fee is due unless another group books the same session. The booking is transferable only through the kitchen office.",
    "prompt": "When is a group excused from the fee for cancelling 24 hours before its session?",
    "choices": [
      "When it notifies another group directly.",
      "When another group books that session.",
      "When its booking is for a weekday.",
      "When it has used the kitchen before."
    ],
    "right": 1,
    "why": "提前 24 小時已過免費取消期限。只有在同一時段由其他團體訂下時才能免繳。"
  },
  {
    "id": "mr12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Copy desk rate card • A color copy costs 40 cents per page. Black-and-white copies cost 10 cents per page. Binding costs $2 per booklet, regardless of length.\nPrint request • Please make three bound copies of my report. Each booklet needs one color cover and ten black-and-white pages.",
    "prompt": "How much will the entire order cost?",
    "choices": [
      "$4.20.",
      "$6.20.",
      "$7.20.",
      "$10.20."
    ],
    "right": 3,
    "why": "每本費用為彩色封面 0.40 元、黑白內頁 10 × 0.10 元和裝訂 2 元，共 3.40 元。三本合計 10.20 元。"
  },
  {
    "id": "ms01",
    "mode": "L",
    "part": 2,
    "skill": "確認送達地點",
    "material": "Where should the driver leave the crates of peaches?",
    "prompt": "Choose the best response.",
    "choices": [
      "Before the fruit market opens.",
      "At the side door of the jam kitchen.",
      "About six crates this time."
    ],
    "right": 1,
    "why": "Where 詢問放貨地點。side door of the jam kitchen 指果醬廚房的側門。"
  },
  {
    "id": "ms02",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Could you countersign the mileage claim before I take it to payroll?",
    "prompt": "Choose the best response.",
    "choices": [
      "The trip was eighty miles.",
      "Payroll is on the second floor.",
      "Only the fleet manager is authorized to do that."
    ],
    "right": 2,
    "why": "對方指出只有車隊經理有權加簽，暗示自己無法簽，申請人得找經理。"
  },
  {
    "id": "ms03",
    "mode": "L",
    "part": 3,
    "skill": "時間變更",
    "material": "The afternoon tasting was meant to start at a quarter to three, wasn't it?||Yes, but the chef needs the room for another half hour. We've shifted the tasting back by thirty minutes.||I'll update the invitation so guests know when to arrive.",
    "prompt": "When will the tasting start?",
    "choices": [
      "At 2:15.",
      "At 2:45.",
      "At 3:15.",
      "At 3:45."
    ],
    "right": 2,
    "why": "a quarter to three 是 2:45。廚師多用半小時，試吃會順延至 3:15。"
  },
  {
    "id": "ms04",
    "mode": "L",
    "part": 3,
    "skill": "辨認選材原因",
    "material": "I brought two kinds of tape for marking the dancers' positions. The black one hardly shows against the stage.||Then let's use the white one. The dancers need to see their marks even when the lights are low.||I'll put a strip by each chair.",
    "prompt": "Why do the speakers choose the white tape?",
    "choices": [
      "It stands out on the stage.",
      "It leaves less glue on the floor.",
      "It comes in longer strips.",
      "It matches the chairs."
    ],
    "right": 0,
    "why": "舞台上的黑膠帶不明顯，選白色是為了讓舞者在燈光暗時仍看得到定位標記。"
  },
  {
    "id": "ms05",
    "mode": "L",
    "part": 4,
    "skill": "判斷取用資格",
    "material": "A notice for passengers in the station lounge. The charging sockets along the window are available to everyone. The lockers beneath them are reserved for travelers with an overnight ticket. Please show that ticket at the lounge desk to collect a locker key.",
    "prompt": "What does a passenger need in order to use a locker?",
    "choices": [
      "A reservation for a window seat.",
      "A receipt for charging a device.",
      "A key from the train conductor.",
      "A ticket for overnight travel."
    ],
    "right": 3,
    "why": "窗邊的插座人人可用，但下方置物櫃保留給持夜車票的旅客，須憑票領取鑰匙。"
  },
  {
    "id": "ms06",
    "mode": "L",
    "part": 4,
    "skill": "掌握來電目的",
    "material": "Hello, this is Maya at Brookside Florist. The glass bowls for your centerpieces arrived intact. Before we fill them, could you tell me whether the tables are round or rectangular? That will help us decide how to arrange the stems.",
    "prompt": "What does Maya want to find out?",
    "choices": [
      "How many bowls were broken.",
      "What shape the tables are.",
      "When the glassware will arrive.",
      "Who will deliver the flowers."
    ],
    "right": 1,
    "why": "Maya 已收到完好的玻璃碗，來電是要確認桌形，以便安排花材。"
  },
  {
    "id": "ms07",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "The committee questioned the _____ of the old attendance figures after two registers went missing.",
    "choices": [
      "reliable",
      "reliably",
      "rely",
      "reliability"
    ],
    "right": 3,
    "why": "the 與 of 之間需要名詞，reliability 指出席數據的可靠性。"
  },
  {
    "id": "ms08",
    "mode": "R",
    "part": 5,
    "skill": "辨認讓步連接詞",
    "material": "",
    "prompt": "_____ the orchard produced fewer apples this year, the shop was able to fill every order.",
    "choices": [
      "Despite",
      "Although",
      "During",
      "Unless"
    ],
    "right": 1,
    "why": "空格後是完整子句。「產量降低」與「仍能完成所有訂單」形成讓步關係，選 Although。"
  },
  {
    "id": "ms09",
    "mode": "R",
    "part": 6,
    "skill": "根據前後文補句",
    "material": "Our lending library used to send reminder emails without naming the borrowed items. Some members returned the wrong tools. _____. Since that change, the number of mix-ups has fallen.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "We have extended the loan period for every member.",
      "The library buys its tools from local shops.",
      "We now include the tool name and serial number in each reminder.",
      "The workshop has moved to a larger building."
    ],
    "right": 2,
    "why": "問題出在提醒信無法辨認工具。在每封信加入工具名稱及序號能直接減少還錯工具的情況。"
  },
  {
    "id": "ms10",
    "mode": "R",
    "part": 6,
    "skill": "選擇符合情境的動詞",
    "material": "Please keep your coat-check ticket until you leave the hall. At the counter, hand it to the attendant so that you can _____ your coat. Lost tickets must be reported to the supervisor.",
    "prompt": "Which verb best fills the gap?",
    "choices": [
      "retrieve",
      "donate",
      "alter",
      "advertise"
    ],
    "right": 0,
    "why": "離場時把寄物票交給服務人員是為了 retrieve（領回）自己的外套。"
  },
  {
    "id": "ms11",
    "mode": "R",
    "part": 7,
    "skill": "辨識服務天數",
    "material": "Shoe repair notice • Express service covers heel replacements only. Customers who drop shoes off before noon on a weekday can collect them after four that day. Shoes dropped off later are ready after four the next weekday. The shop is closed on weekends.",
    "prompt": "A customer leaves shoes for express heel replacement at 1 p.m. on Friday. When can the shoes first be collected?",
    "choices": [
      "After four on Friday.",
      "At noon on Saturday.",
      "At opening time on Monday.",
      "After four on Monday."
    ],
    "right": 3,
    "why": "週五下午一點已過當日快修的收件時間。下一個工作日是週一，下午四點後可取件。"
  },
  {
    "id": "ms12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Rehearsal studio rates • Studio One costs $18 per hour and has no piano. Studio Two costs $25 per hour and includes an upright piano. A $5 booking fee applies once per reservation.\nBand's email • We need a studio with a piano for two consecutive hours. Please reserve it under a single booking.",
    "prompt": "What is the total cost of the band's booking?",
    "choices": [
      "$41.",
      "$50.",
      "$55.",
      "$60."
    ],
    "right": 2,
    "why": "樂團需要鋼琴，因此要選第二間。兩小時租金為 2 × 25 元，每筆預約加收一次 5 元，合計 55 元。"
  },
  {
    "id": "mt01",
    "mode": "L",
    "part": 2,
    "skill": "辨認交通方式",
    "material": "How did the survey team reach the island yesterday?",
    "prompt": "Choose the best response.",
    "choices": [
      "On the first ferry from the mainland.",
      "Just before the tide came in.",
      "The island has a new pier."
    ],
    "right": 0,
    "why": "How 詢問交通方式。on the first ferry 表示搭第一班渡輪。"
  },
  {
    "id": "mt02",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Should we use this group photo on the front page of the staff newsletter?",
    "prompt": "Choose the best response.",
    "choices": [
      "The last issue came out on Monday.",
      "I'll be on the front desk tomorrow.",
      "Two people in it haven't given us permission to publish it."
    ],
    "right": 2,
    "why": "照片中有兩人尚未同意刊登，暗示這張照片目前不適合用在頭版。"
  },
  {
    "id": "mt03",
    "mode": "L",
    "part": 3,
    "skill": "聽出維修範圍",
    "material": "The vending machine took my coins, but no drink came out. Is the whole machine out of order?||The water button works. It's just the juice dispenser that's jammed. I'll put a note over that button until the technician gets here.",
    "prompt": "What will the second speaker do?",
    "choices": [
      "Switch off the whole machine.",
      "Cover the juice button with a notice.",
      "Remove all the water bottles.",
      "Give the technician some coins."
    ],
    "right": 1,
    "why": "只有果汁出料口卡住。說話者打算用告示蓋住果汁按鈕，飲水功能仍可使用。"
  },
  {
    "id": "mt04",
    "mode": "L",
    "part": 3,
    "skill": "辨認挑選依據",
    "material": "Both picnic tables are the same length. Why did you order the heavier model?||It has feet we can adjust separately. The ground in the courtyard slopes, and we need the table to sit level.||That makes sense.",
    "prompt": "Which feature influenced the choice of table?",
    "choices": [
      "A shorter top.",
      "A lower price.",
      "A folding frame.",
      "Individually adjustable feet."
    ],
    "right": 3,
    "why": "決定因素是各桌腳可獨立調節，能讓桌面在傾斜的庭院地面上保持水平。"
  },
  {
    "id": "mt05",
    "mode": "L",
    "part": 4,
    "skill": "時間變更",
    "material": "This is a reminder for the interpreters working at the trade forum. Your briefing was originally listed for Friday at noon. We have moved it forward to Thursday. The hour and the room are unchanged. Friday morning's equipment test will go ahead as announced.",
    "prompt": "When should the interpreters attend the briefing?",
    "choices": [
      "Thursday at noon.",
      "Friday morning.",
      "Thursday morning.",
      "Friday at noon."
    ],
    "right": 0,
    "why": "briefing 從週五提前到週四，鐘點仍是中午。週五上午照常舉辦的是設備測試。"
  },
  {
    "id": "mt06",
    "mode": "L",
    "part": 4,
    "skill": "區分公告中的處理方式",
    "material": "A message for customers with reserved seed packets. We have put orders containing only seeds in the boxes beside the shop door. If your order also includes a watering can, please collect the whole order at the indoor counter. Your name will be on the bag.",
    "prompt": "Where should a customer collect an order containing seeds and a watering can?",
    "choices": [
      "At the garden gate.",
      "Beside the shop door.",
      "At the indoor counter.",
      "From the delivery driver."
    ],
    "right": 2,
    "why": "同時含種子和澆水壺的整筆訂單要到室內櫃檯取貨。門邊箱子只放純種子訂單。"
  },
  {
    "id": "mt07",
    "mode": "R",
    "part": 5,
    "skill": "辨認關係代名詞",
    "material": "",
    "prompt": "The engineer _____ design won the energy award will speak at the annual dinner.",
    "choices": [
      "whom",
      "which",
      "who",
      "whose"
    ],
    "right": 3,
    "why": "design 與先行詞 engineer 有所有關係，whose design 表示「這位工程師的設計」。"
  },
  {
    "id": "mt08",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "The outdoor display must be _____ anchored before the gates open.",
    "choices": [
      "security",
      "securely",
      "secure",
      "securing"
    ],
    "right": 1,
    "why": "空格修飾 anchored，表示「牢固地固定」，因此使用副詞 securely。"
  },
  {
    "id": "mt09",
    "mode": "R",
    "part": 6,
    "skill": "根據時間線選擇動詞",
    "material": "Last year the orchestra borrowed music stands for every rehearsal. This season it owns a complete set. A donation from a former player _____ the purchase possible last autumn.",
    "prompt": "Which word best fills the gap?",
    "choices": [
      "makes",
      "will make",
      "made",
      "is making"
    ],
    "right": 2,
    "why": "last autumn 把購買的時間定在過去，因此用 made。make something possible 表示使某事成為可能。"
  },
  {
    "id": "mt10",
    "mode": "R",
    "part": 6,
    "skill": "理解通知中的替代安排",
    "material": "The main reading room will be closed while the carpet is replaced. _____. Staff can bring requested books to that temporary space throughout the day.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "The ground-floor seminar room will serve as a reading area.",
      "Visitors borrowed more books last summer.",
      "We have ordered a darker carpet this time.",
      "The library's lending rules are available online."
    ],
    "right": 0,
    "why": "後句的 that temporary space 指讀者可使用的替代空間，因此選暫用一樓研討室當閱覽區。"
  },
  {
    "id": "mt11",
    "mode": "R",
    "part": 7,
    "skill": "辨認優惠適用條件",
    "material": "Bicycle shop offer • A basic tune-up is free within 60 days of buying a new bicycle from us. Bring the sales receipt. Replacement parts are charged separately, even during the offer period. Used bicycles do not qualify.",
    "prompt": "What must a customer pay for when getting a qualifying free tune-up?",
    "choices": [
      "The mechanic's time for the basic tune-up.",
      "A new copy of the sales receipt.",
      "Registration for the offer.",
      "Any replacement parts used."
    ],
    "right": 3,
    "why": "符合條件的是基本保養免費，但實際使用的替換零件仍另外收費。"
  },
  {
    "id": "mt12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Mobile library timetable • At Elm Square the van stops from 9:00 to 9:30. At Pier Street it stops from 10:00 to 10:30. At Hill Park it stops from 11:00 to 11:30.\nReader's message • I'll finish my shift at 10:15. It takes me twenty minutes to cycle from work to any of the three stops. I can wait for the van if I get there early.",
    "prompt": "At which stop can the reader meet the van after work?",
    "choices": [
      "Elm Square only.",
      "Pier Street only.",
      "Hill Park only.",
      "Both Pier Street and Hill Park."
    ],
    "right": 2,
    "why": "讀者下班後最快 10:35 抵達。Elm Square 和 Pier Street 的停靠時段都已結束，仍可到 Hill Park 等候 11:00 的車。"
  },
  {
    "id": "mu01",
    "mode": "L",
    "part": 2,
    "skill": "確認交件對象",
    "material": "Who should receive the original customs declaration?",
    "prompt": "Choose the best response.",
    "choices": [
      "In the envelope with the blue seal.",
      "The export clerk at counter four.",
      "We declared all three parcels."
    ],
    "right": 1,
    "why": "Who 詢問收件人。四號櫃檯的出口業務員是負責收正本的人。"
  },
  {
    "id": "mu02",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Can we start the interview in the conference room now?",
    "prompt": "Choose the best response.",
    "choices": [
      "The room was painted last month.",
      "I interviewed her on Tuesday.",
      "The previous candidate is still in there."
    ],
    "right": 2,
    "why": "前一位應徵者仍在會議室，暗示目前還不能使用。"
  },
  {
    "id": "mu03",
    "mode": "L",
    "part": 3,
    "skill": "辨認預期用途",
    "material": "Why did you order transparent pockets for the equipment cases?||Every case has a checklist. If we slip it into a pocket on the lid, the crew can read it without opening the case.||I'll attach them before the next job.",
    "prompt": "What are the pockets for?",
    "choices": [
      "Displaying the checklists.",
      "Storing spare keys.",
      "Keeping the lids shut.",
      "Protecting the crew's phones."
    ],
    "right": 0,
    "why": "透明袋裝在箱蓋上，用來展示核對清單，工作人員不必開箱就能閱讀。"
  },
  {
    "id": "mu04",
    "mode": "L",
    "part": 3,
    "skill": "辨認變更地點的原因",
    "material": "I thought the interview booth was going next to the coffee cart.||We tried recording there this morning. The grinder drowned out every other word. Let's use the corner by the coat rack instead.||I'll move the microphones.",
    "prompt": "Why will the speakers move the booth?",
    "choices": [
      "It blocks the way to the coat rack.",
      "The coffee cart needs more space.",
      "The microphones need a power outlet.",
      "Background noise interferes with the recording."
    ],
    "right": 3,
    "why": "drowned out 表示聲音被蓋過。咖啡研磨機讓人聽不清錄音內容，因此要換位置。"
  },
  {
    "id": "mu05",
    "mode": "L",
    "part": 4,
    "skill": "時間變更",
    "material": "Attention, auction volunteers. The preview still opens at nine, but the first lot will no longer go on sale at ten. Bidding will start forty minutes later to give visitors more time to examine the furniture. Please take your positions five minutes before bidding starts.",
    "prompt": "When will bidding begin?",
    "choices": [
      "At 9:00.",
      "At 10:00.",
      "At 10:35.",
      "At 10:40."
    ],
    "right": 3,
    "why": "原訂 10:00 開始競標，延後 40 分鐘即為 10:40。10:35 是志工就位時間。"
  },
  {
    "id": "mu06",
    "mode": "L",
    "part": 4,
    "skill": "依條件選擇登記方式",
    "material": "Welcome to the sailing club. If you have already passed our swimming test, give your name to the instructor on the pier. If you have not yet taken the test, sign up for it at the office. The instructor will assign boats only after checking the list.",
    "prompt": "What should members who have already passed the test do?",
    "choices": [
      "Choose a boat at the office.",
      "Give their names to the instructor.",
      "Sign up for another test.",
      "Wait for a notice by mail."
    ],
    "right": 1,
    "why": "通過測驗的會員要在碼頭向教練報姓名。還沒測驗的人才到辦公室報名。"
  },
  {
    "id": "mu07",
    "mode": "R",
    "part": 5,
    "skill": "主詞與動詞一致",
    "material": "",
    "prompt": "The list of items excluded from the moving company's insurance policy _____ on the last page of the contract.",
    "choices": [
      "appear",
      "appearing",
      "appears",
      "have appeared"
    ],
    "right": 2,
    "why": "主詞是單數的 The list，後面的 of items 不改變主詞數量，因此用 appears。"
  },
  {
    "id": "mu08",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "To avoid disturbing the tour, the guide reminded visitors to close the doors _____.",
    "choices": [
      "quietly",
      "quietness",
      "quiet",
      "quieter"
    ],
    "right": 0,
    "why": "空格修飾 close the doors 這個動作，表示「輕聲關門」，選副詞 quietly。"
  },
  {
    "id": "mu09",
    "mode": "R",
    "part": 6,
    "skill": "理解轉折與例外",
    "material": "The design team welcomes feedback on all three proposed logos. Comments may be brief. _____, each comment must identify the logo it refers to, or the team cannot use it.",
    "prompt": "Which expression best fills the gap?",
    "choices": [
      "In other words",
      "For instance",
      "As a result",
      "However"
    ],
    "right": 3,
    "why": "前句放寬字數要求，後句提出仍須遵守的條件，應以 However 轉折。"
  },
  {
    "id": "mu10",
    "mode": "R",
    "part": 6,
    "skill": "核對前後句的指涉",
    "material": "Our bike couriers sometimes struggled to find entrances in the industrial park. _____. The arrows on it show which side of each building has a delivery door.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "We introduced a larger size of courier bag.",
      "The park manager gave us a detailed map.",
      "The couriers now wear matching jackets.",
      "The buildings are numbered in order."
    ],
    "right": 1,
    "why": "後句的 it 指可畫上箭頭、標示入口位置的物件，因此應補入園區經理提供地圖。"
  },
  {
    "id": "mu11",
    "mode": "R",
    "part": 7,
    "skill": "理解政策適用範圍",
    "material": "Instrument hire policy • Rental violins come with a bow and a hard case. Strings broken during the rental must be replaced at the renter's expense. We replace strings free of charge if a defect is recorded on the pickup inspection sheet.",
    "prompt": "When will the shop cover the cost of replacing a string?",
    "choices": [
      "Whenever a violin is returned in its case.",
      "When a renter brings a spare bow.",
      "When the defect was noted at pickup.",
      "Whenever a string breaks during rehearsal."
    ],
    "right": 2,
    "why": "免費更換限於取件檢查表上已記錄的瑕疵。租用期間自行斷裂的琴弦由承租人負擔。"
  },
  {
    "id": "mu12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Luggage transfer service • The Basic van carries up to six bags for $30. The Plus van carries up to ten bags for $42. Both prices include one hotel stop. Each additional hotel stop costs $6.\nTour leader's request • Our group has eight suitcases. Please pick them all up at the station and drop them off at two hotels in a single trip.",
    "prompt": "What should the tour leader budget for the transfer?",
    "choices": [
      "$36.",
      "$42.",
      "$48.",
      "$54."
    ],
    "right": 2,
    "why": "8 件行李必須選 Plus 車，基本費 42 元含一間飯店。第二間飯店加 6 元，共 48 元。"
  },
  {
    "id": "mv01",
    "mode": "L",
    "part": 2,
    "skill": "詢問補貨頻率",
    "material": "How often do you replenish the first-aid boxes?",
    "prompt": "Choose the best response.",
    "choices": [
      "Every other Friday.",
      "On the shelf by the sink.",
      "We ordered the smaller boxes."
    ],
    "right": 0,
    "why": "How often 詢問頻率。Every other Friday 表示每隔一個星期五補貨。"
  },
  {
    "id": "mv02",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Do you have a spare ticket for the harbor tour?",
    "prompt": "Choose the best response.",
    "choices": [
      "The harbor is north of here.",
      "I just gave my last one to the receptionist.",
      "It was a guided tour."
    ],
    "right": 1,
    "why": "對方剛把最後一張票給了接待員，表示手上已經沒有多的票。"
  },
  {
    "id": "mv03",
    "mode": "L",
    "part": 3,
    "skill": "時間變更",
    "material": "I have the orientation down for the eighteenth. Is that still the date?||The speaker can't get here that week. We've pushed it back exactly one week, but we'll still start at nine.||I'll change the date on the welcome letters.",
    "prompt": "On what date will the orientation now take place?",
    "choices": [
      "On the eleventh.",
      "On the seventeenth.",
      "On the eighteenth.",
      "On the twenty-fifth."
    ],
    "right": 3,
    "why": "原訂 18 日，pushed it back exactly one week 表示延後七天，因此改到 25 日。"
  },
  {
    "id": "mv04",
    "mode": "L",
    "part": 3,
    "skill": "聽懂更換設備的理由",
    "material": "The display tablet works fine at my desk. Why swap it for the other one at the kiosk?||Visitors will be standing when they sign in. The other tablet has a wider viewing angle, so they won't need to bend down to read it.||I'll set it up there.",
    "prompt": "Why does the second speaker prefer the other tablet?",
    "choices": [
      "It weighs less.",
      "It stores more visitor names.",
      "People can read it more easily while standing.",
      "It takes less time to charge."
    ],
    "right": 2,
    "why": "另一台平板可視角較廣，訪客站著也能看清楚，無須彎腰。"
  },
  {
    "id": "mv05",
    "mode": "L",
    "part": 4,
    "skill": "辨識退費方式",
    "material": "A notice for riders of the lakeside tram. Service has been suspended for the rest of the day. If you bought your ticket online, the fare will go back to your card automatically. If you paid cash, take your ticket to the kiosk beside the tram stop for a refund.",
    "prompt": "What should a rider who paid cash do?",
    "choices": [
      "Take the ticket to the kiosk.",
      "Wait for a credit to appear on a card.",
      "Call the online booking office.",
      "Give the ticket to the driver."
    ],
    "right": 0,
    "why": "現金購票者須拿票到站旁服務亭辦理退費。自動退回卡片只適用線上購票。"
  },
  {
    "id": "mv06",
    "mode": "L",
    "part": 4,
    "skill": "辨認尚待確認的事項",
    "material": "Hello, this is June from the bakery equipment showroom. I've reserved the oven you asked to see. Before I prepare the demonstration, please let me know which dough you plan to bring. Bread and pastry need different settings, and I'd like the oven ready when you arrive.",
    "prompt": "What information does June request?",
    "choices": [
      "How many ovens the customer owns.",
      "Which type of dough the customer will bring.",
      "When the showroom should close.",
      "Who baked the demonstration samples."
    ],
    "right": 1,
    "why": "June 想提前調好烤箱，因此來電確認客人會帶哪一種麵糰。"
  },
  {
    "id": "mv07",
    "mode": "R",
    "part": 5,
    "skill": "辨認動詞搭配",
    "material": "",
    "prompt": "The supervisor reminded the evening crew _____ the alarm before locking the back door.",
    "choices": [
      "activating",
      "activated",
      "to activate",
      "activation"
    ],
    "right": 2,
    "why": "remind someone to do something 表示提醒某人去做某事，此處接 to activate。"
  },
  {
    "id": "mv08",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "Before approving the proposal, the board requested written _____ of the estimated costs.",
    "choices": [
      "confirm",
      "confirmed",
      "confirming",
      "confirmation"
    ],
    "right": 3,
    "why": "形容詞 written 修飾名詞，written confirmation of the estimated costs 表示對預估費用的書面確認。"
  },
  {
    "id": "mv09",
    "mode": "R",
    "part": 6,
    "skill": "選擇符合語境的動詞",
    "material": "We have enough volunteers to cover the ticket desk for most of the festival. One evening shift is still open. If you can _____ that shift, please contact the coordinator by noon.",
    "prompt": "Which verb best fills the gap?",
    "choices": [
      "cover",
      "print",
      "weigh",
      "label"
    ],
    "right": 0,
    "why": "尚有一個晚班缺人，cover a shift 表示接下該班次。"
  },
  {
    "id": "mv10",
    "mode": "R",
    "part": 6,
    "skill": "理解後句所述措施",
    "material": "The pottery studio shares a sink with the café next door. Clay residue kept blocking the drain. _____. The sediment now settles in those containers rather than entering the shared pipes.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "We began serving coffee in the studio.",
      "We moved the sink closer to the door.",
      "We put buckets beside the worktables for rinsing tools.",
      "We ordered new brushes for the café."
    ],
    "right": 2,
    "why": "those containers 指前句要出現的容器。改在桶內洗工具，泥沙就能沉在桶底。"
  },
  {
    "id": "mv11",
    "mode": "R",
    "part": 7,
    "skill": "辨認續借資格",
    "material": "Map archive notice • Folded trail maps may be borrowed for seven days. You may renew a map once if no one else has requested it. Wall maps must be consulted in the reading room, even if there is no waiting list.",
    "prompt": "Which map may a borrower renew?",
    "choices": [
      "A wall map with no waiting list.",
      "A folded map on its first loan with no pending request.",
      "A folded map that has already been renewed once.",
      "A wall map requested by another visitor."
    ],
    "right": 1,
    "why": "只有可外借的摺疊地圖能續借，且須尚未續借過、也無其他人預約。"
  },
  {
    "id": "mv12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Storage cabinet list • Cedar has an internal width of 84 cm and no lock. Ash is 76 cm wide inside and has a lock. Pine is 82 cm wide inside and has a lock. Each cabinet has a single undivided shelf.\nExhibitor's note • The sample tray is 80 cm wide and must lie flat across the shelf without turning. Our contract requires us to lock the samples away overnight.",
    "prompt": "Which cabinet should the exhibitor choose?",
    "choices": [
      "Cedar only.",
      "Ash only.",
      "Either Cedar or Pine.",
      "Pine only."
    ],
    "right": 3,
    "why": "展示盤需要至少 80 公分內寬，還要能上鎖。Cedar 沒有鎖，Ash 寬度不夠，只有 Pine 同時符合。"
  },
  {
    "id": "mw01",
    "mode": "L",
    "part": 2,
    "skill": "確認預約長度",
    "material": "How long is each appointment at the fitting clinic?",
    "prompt": "Choose the best response.",
    "choices": [
      "Half an hour per customer.",
      "On the second floor.",
      "The jacket fits quite well."
    ],
    "right": 0,
    "why": "How long 詢問每次預約的時長。half an hour per customer 表示每位顧客有三十分鐘。"
  },
  {
    "id": "mw02",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Could you translate the warranty into Italian by tomorrow?",
    "prompt": "Choose the best response.",
    "choices": [
      "It covers the first two years.",
      "My working languages are English and Portuguese.",
      "Tomorrow's shipment is from Milan."
    ],
    "right": 1,
    "why": "對方說明自己使用的工作語言是英語及葡萄牙語，間接指出無法承接義大利文翻譯。"
  },
  {
    "id": "mw03",
    "mode": "L",
    "part": 3,
    "skill": "辨認更正原因",
    "material": "The proof says the gallery is closed on Mondays. Can I send it to the printer?||Hold on. We open on Mondays during the summer, and this leaflet is for July.||Good catch. I'll change that line.",
    "prompt": "Why does the leaflet need a correction?",
    "choices": [
      "The printer has changed its address.",
      "The exhibition ends before July.",
      "The gallery follows different hours in summer.",
      "The gallery no longer prints leaflets."
    ],
    "right": 2,
    "why": "傳單適用於七月，而藝廊夏季週一有開放，所以不能沿用週一公休的資訊。"
  },
  {
    "id": "mw04",
    "mode": "L",
    "part": 3,
    "skill": "時間變更",
    "material": "The airport bus was going to pick us up at ten past eight. Is that still the plan?||The driver called. Roadworks will slow the trip, so she's moved the pickup twenty minutes earlier. Our flight time hasn't changed.||I'll pass the new pickup time on to everyone.",
    "prompt": "When will the bus pick up the group?",
    "choices": [
      "At 7:30.",
      "At 8:10.",
      "At 8:30.",
      "At 7:50."
    ],
    "right": 3,
    "why": "ten past eight 是 8:10。出發時間提前二十分鐘，接車時間為 7:50。"
  },
  {
    "id": "mw05",
    "mode": "L",
    "part": 4,
    "skill": "分辨領取憑證",
    "material": "Welcome to the craft fair. Your wristband lets you return to the exhibition hall all day. To collect a free sample from the soap stall, take the small green coupon from your program and hand it to the stall assistant. Please keep your wristband on.",
    "prompt": "What should visitors give the assistant to receive a sample?",
    "choices": [
      "Their wristband.",
      "The green coupon.",
      "The entire program.",
      "Their admission receipt."
    ],
    "right": 1,
    "why": "兌換肥皂試用品要交出節目單裡的綠色兌換券。手環是再次入場時用的。"
  },
  {
    "id": "mw06",
    "mode": "L",
    "part": 4,
    "skill": "判斷留言中的下一步",
    "material": "This is the office furniture workshop calling about your desk. The new drawer is ready. Before I send it out, could you measure the gap between the two metal rails inside the desk? I want to make sure the drawer will slide between them.",
    "prompt": "What is the customer asked to measure?",
    "choices": [
      "The height of the desk.",
      "The depth of the new drawer.",
      "The distance between the rails.",
      "The length of each handle."
    ],
    "right": 2,
    "why": "來電者需要桌內兩條金屬滑軌之間的距離，才能確認抽屜放得進去。"
  },
  {
    "id": "mw07",
    "mode": "R",
    "part": 5,
    "skill": "辨認表示期限的介系詞",
    "material": "",
    "prompt": "To appear in the printed directory, all corrections must reach the editor _____ noon on Friday.",
    "choices": [
      "by",
      "among",
      "during",
      "since"
    ],
    "right": 0,
    "why": "by noon on Friday 表示最遲須在週五中午前送達，符合收件截止時間的語意。"
  },
  {
    "id": "mw08",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "The glass partitions provide enough _____ for staff to hold private conversations.",
    "choices": [
      "private",
      "privately",
      "privatize",
      "privacy"
    ],
    "right": 3,
    "why": "enough 後面需要名詞作 provide 的受詞。privacy 指能讓人私下交談的隱私空間。"
  },
  {
    "id": "mw09",
    "mode": "R",
    "part": 6,
    "skill": "理解通知中的先後步驟",
    "material": "Your ceramics order is ready for collection. Please check the pieces for chips before signing the collection slip. _____. If you find damage, leave the slip unsigned and speak to the counter staff.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "The shop window faces the main street.",
      "Your signature confirms that you received the pieces in good condition.",
      "Several potters use the same kiln.",
      "You may choose a different glaze when ordering."
    ],
    "right": 1,
    "why": "簽名表示確認陶器完好，這句說明為何要先檢查，也銜接下文發現破損時不要簽名的指示。"
  },
  {
    "id": "mw10",
    "mode": "R",
    "part": 6,
    "skill": "選擇符合語境的動詞",
    "material": "The stationery cupboard is almost empty. A fresh supply of envelopes arrives tomorrow. Until then, please _____ the remaining envelopes for letters that must go out today.",
    "prompt": "Which verb best fills the gap?",
    "choices": [
      "weigh",
      "decorate",
      "reserve",
      "unpack"
    ],
    "right": 2,
    "why": "新貨隔天才到，目前應把所剩信封保留給今天一定要寄的信，選 reserve。"
  },
  {
    "id": "mw11",
    "mode": "R",
    "part": 7,
    "skill": "依條件選擇申報方式",
    "material": "Found property notice • We keep ordinary items for 30 days. To claim one, describe it and say where you lost it. For items bearing a serial number, you must also supply that number. Photographs are helpful but optional.",
    "prompt": "What additional information is required to claim a missing camera that bears a serial number?",
    "choices": [
      "The date it was purchased.",
      "A photograph of the camera.",
      "The name of the manufacturer.",
      "The camera's serial number."
    ],
    "right": 3,
    "why": "除了一般物品所需的描述與遺失地點，有序號的物品還必須提供該序號。照片可自行決定是否附上。"
  },
  {
    "id": "mw12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Private ferry fare sheet • A boat for up to six passengers costs $48 per crossing. A boat for seven to twelve passengers costs $72 per crossing. Bicycles cost $4 each in addition to the boat fare. There is no charge for backpacks.\nBooking request • Eight walkers and two cyclists would like to cross together in one direction. Each cyclist is bringing one bicycle.",
    "prompt": "What is the total fare for the requested crossing?",
    "choices": [
      "$80.",
      "$72.",
      "$56.",
      "$88."
    ],
    "right": 0,
    "why": "步行者與騎士合計十人，要選 72 元的船。兩輛自行車加收 2 × 4 元，單程共 80 元。"
  },
  {
    "id": "mx01",
    "mode": "L",
    "part": 2,
    "skill": "辨認指定路線",
    "material": "Which staircase leads to the roof garden?",
    "prompt": "Choose the best response.",
    "choices": [
      "The garden closes at sunset.",
      "There are chairs on the roof.",
      "The one beside the west elevator."
    ],
    "right": 2,
    "why": "Which staircase 詢問應走哪座樓梯。西側電梯旁的那座樓梯回答了位置。"
  },
  {
    "id": "mx02",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Are we allowed to put these notices on the lobby wall?",
    "prompt": "Choose the best response.",
    "choices": [
      "The building manager took down the last ones we put there.",
      "We printed them in large type.",
      "The lobby has a marble floor."
    ],
    "right": 0,
    "why": "上次貼在那裡的公告被管理員取下，暗示直接張貼很可能不被允許。"
  },
  {
    "id": "mx03",
    "mode": "L",
    "part": 3,
    "skill": "辨認服務範圍",
    "material": "Does the fee for scanning these old letters include typing out the text?||It covers image files only. If you need a searchable transcript as well, I can send you a separate estimate.||Please do. Our researchers need to search for family names.",
    "prompt": "What will the second speaker send?",
    "choices": [
      "The original letters.",
      "A list of family names.",
      "A receipt for the image files.",
      "A price estimate for the transcript."
    ],
    "right": 3,
    "why": "掃描費只含影像檔，第二位說話者答應另提供可搜尋逐字稿的報價。"
  },
  {
    "id": "mx04",
    "mode": "L",
    "part": 3,
    "skill": "理解替換零件的理由",
    "material": "Is there a problem with the wheels on the display rack?||They roll smoothly, but there's no way to lock them. The rack moves every time someone lifts off a heavy sample.||I'll order wheels with brakes.",
    "prompt": "Why will the speakers replace the wheels?",
    "choices": [
      "The wheels scratch the samples.",
      "The rack needs to stay still during use.",
      "The rack cannot pass through the door.",
      "The wheels are difficult to turn."
    ],
    "right": 1,
    "why": "現有輪子轉動順暢，卻無法鎖定；更換有煞車的輪子可固定展示架。"
  },
  {
    "id": "mx05",
    "mode": "L",
    "part": 4,
    "skill": "掌握登記時需提供的資料",
    "material": "A reminder for exhibitors at the textile show. If you would like us to announce a demonstration over the loudspeaker, bring your booth number and the title of the demonstration to the information desk. We already have your contact details on file.",
    "prompt": "Which two details should exhibitors bring to the desk?",
    "choices": [
      "Their phone number and company name.",
      "The fabric price and the booth number.",
      "Their booth number and the demonstration title.",
      "The speaker's address and phone number."
    ],
    "right": 2,
    "why": "服務台需要攤位編號與示範活動名稱。聯絡資料已經建檔。"
  },
  {
    "id": "mx06",
    "mode": "L",
    "part": 4,
    "skill": "時間變更",
    "material": "A scheduling update for the spring lecture series. The lecture on urban gardens was listed for the second Thursday in April. At the speaker's request, it will take place one week later, on the third Thursday. The doors will open at six as originally planned.",
    "prompt": "When will the lecture on urban gardens take place?",
    "choices": [
      "On the second Thursday in April.",
      "On the third Thursday in April.",
      "On the first Thursday in April.",
      "On the third Friday in April."
    ],
    "right": 1,
    "why": "講座由四月第二個星期四延後一週，改至第三個星期四。六點仍是開門時間。"
  },
  {
    "id": "mx07",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "The two versions of the brochure differ _____ in length, although they contain the same photographs.",
    "choices": [
      "considerable",
      "consideration",
      "consider",
      "considerably"
    ],
    "right": 3,
    "why": "空格修飾動詞 differ，要用副詞 considerably，表示長度相差很大。"
  },
  {
    "id": "mx08",
    "mode": "R",
    "part": 5,
    "skill": "辨認過去進行式",
    "material": "",
    "prompt": "When the courier rang the bell yesterday, the assistants _____ the last parcel and had to ask him to wait.",
    "choices": [
      "were still wrapping",
      "have already wrapped",
      "will have wrapped",
      "are still wrapping"
    ],
    "right": 0,
    "why": "快遞昨天按鈴時，包裝的動作仍在進行。複數主詞 the assistants 搭配 were still wrapping。"
  },
  {
    "id": "mx09",
    "mode": "R",
    "part": 6,
    "skill": "理解篇章中的因果關係",
    "material": "Our outdoor noticeboard has no cover. The ink on ordinary paper runs as soon as it rains. _____, please put every notice in a waterproof sleeve before pinning it up.",
    "prompt": "Which expression best fills the gap?",
    "choices": [
      "In the meantime",
      "In comparison",
      "For this reason",
      "For instance"
    ],
    "right": 2,
    "why": "前面說明雨水會讓墨水暈開，後面因此要求使用防水套，選 For this reason。"
  },
  {
    "id": "mx10",
    "mode": "R",
    "part": 6,
    "skill": "連結措施與指涉對象",
    "material": "We want callers to reach the right repair team on their first try. _____. Callers who choose the option for large appliances now speak directly to a technician in that department.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "Most technicians keep spare parts in their vans.",
      "We added a menu to the phone line that lists the types of equipment we repair.",
      "The service counter is opposite a bus stop.",
      "We recently bought larger tools for our workshop."
    ],
    "right": 1,
    "why": "後句的 option 指電話選單中的選項。依設備種類分流，可把來電直接轉給對應的維修人員。"
  },
  {
    "id": "mx11",
    "mode": "R",
    "part": 7,
    "skill": "辨識入場時段規則",
    "material": "Harbor tower tickets • Tickets show a 30-minute entry window. Arrive at any time during that window. Once admitted, you may stay until closing. Late arrivals may enter only if space is available in a later window.",
    "prompt": "A visitor enters during the time printed on her ticket. How long may she stay?",
    "choices": [
      "For ten minutes after admission.",
      "Only until the entry window ends.",
      "Until the next group arrives.",
      "Until the tower closes."
    ],
    "right": 3,
    "why": "三十分鐘限制的是入場時段。於時段內入場後，訪客可停留至關閉。"
  },
  {
    "id": "mx12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Cold storage directory • Bay A stays at 4 degrees Celsius and accepts loads up to 90 kg. Bay B stays at 4 degrees and accepts up to 150 kg. Bay C stays at minus 18 degrees and accepts up to 200 kg.\nDelivery note • The cheese pallet weighs 120 kg. Store it as one unit between 2 and 6 degrees Celsius. Do not freeze.",
    "prompt": "Which bay can accept this delivery?",
    "choices": [
      "Bay B only.",
      "Bay A only.",
      "Bay C only.",
      "Both Bays B and C."
    ],
    "right": 0,
    "why": "整托盤重 120 公斤，必須存放在攝氏 2 至 6 度。A 的重量上限不足，C 的溫度過低，只有 B 同時符合。"
  },
  {
    "id": "my01",
    "mode": "L",
    "part": 2,
    "skill": "辨認指定部門",
    "material": "Which department handles requests for a replacement staff badge?",
    "prompt": "Choose the best response.",
    "choices": [
      "Only during office hours.",
      "The security office downstairs.",
      "I clipped mine to my jacket."
    ],
    "right": 1,
    "why": "Which department 詢問負責單位。樓下的保全辦公室是三個選項中唯一的部門。"
  },
  {
    "id": "my02",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Could you lend me your bicycle for the trip to the depot?",
    "prompt": "Choose the best response.",
    "choices": [
      "The depot sells packing tape.",
      "I usually take the canal path.",
      "The repair shop still has it."
    ],
    "right": 2,
    "why": "腳踏車還在維修店，對方藉由說明車子的去向，表示現在無法出借。"
  },
  {
    "id": "my03",
    "mode": "L",
    "part": 3,
    "skill": "時間變更",
    "material": "Is the glass delivery still booked for a quarter past one?||The lift is reserved for the painters then. I called the supplier and put the delivery back by fifty minutes.||All right. I'll meet the driver downstairs.",
    "prompt": "When is the glass delivery now scheduled?",
    "choices": [
      "At 1:05.",
      "At 1:15.",
      "At 1:50.",
      "At 2:05."
    ],
    "right": 3,
    "why": "a quarter past one 是 1:15。put the delivery back by fifty minutes 指延後五十分鐘，新的送達時間是 2:05。"
  },
  {
    "id": "my04",
    "mode": "L",
    "part": 3,
    "skill": "辨認保留物件的用意",
    "material": "Can I recycle this torn carton now that we've checked the lamps?||Keep it until the supplier answers. They may want a picture of the dent to see how the shades got bent.||I'll put it beside my desk.",
    "prompt": "Why does the second speaker want to keep the carton?",
    "choices": [
      "It may provide evidence of shipping damage.",
      "It contains a spare lampshade.",
      "It must go back with the next order.",
      "It is the right size for a desk lamp."
    ],
    "right": 0,
    "why": "供應商可能需要外箱凹痕的照片，藉此查明燈罩受損原因，因此要先保留外箱。"
  },
  {
    "id": "my05",
    "mode": "L",
    "part": 4,
    "skill": "辨認公告適用條件",
    "material": "A reminder for participants in the design competition. If your entry fits in a standard envelope, send it to our post office box. Larger entries must be taken to the arts center in person. The reception team will give you a receipt when you arrive.",
    "prompt": "How should a participant submit an entry that is too large for a standard envelope?",
    "choices": [
      "Mail it to the post office box.",
      "Photograph it and email the receipt.",
      "Deliver it to the arts center in person.",
      "Wait for the reception team to collect it."
    ],
    "right": 2,
    "why": "公告依作品尺寸區分收件方式。放不進標準信封的作品必須親自送到藝術中心。"
  },
  {
    "id": "my06",
    "mode": "L",
    "part": 4,
    "skill": "理解留言中的請求",
    "material": "This is Eli from the kitchen showroom. The faucet you ordered is here. Before I book the installer, would you email a photo of the space beneath your sink? She needs to see where the pipes are. I'll call with appointment options after she checks it.",
    "prompt": "What does Eli ask the customer to send?",
    "choices": [
      "A copy of the installation invoice.",
      "A photo of the area below the sink.",
      "A list of possible appointment dates.",
      "The measurements of the faucet."
    ],
    "right": 1,
    "why": "安裝人員需要先看到管線位置，因此 Eli 請顧客寄水槽下方的照片，之後才安排時段。"
  },
  {
    "id": "my07",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "The stage manager praised the crew for the _____ of their equipment checks.",
    "choices": [
      "thoroughly",
      "thorough",
      "more thorough",
      "thoroughness"
    ],
    "right": 3,
    "why": "the 和 of 之間需要名詞。thoroughness 指檢查的仔細程度。"
  },
  {
    "id": "my08",
    "mode": "R",
    "part": 5,
    "skill": "分辨完成式與過去式",
    "material": "",
    "prompt": "Since the booking desk opened in May, the number of online reservations _____ steadily.",
    "choices": [
      "has risen",
      "rose",
      "had risen",
      "will rise"
    ],
    "right": 0,
    "why": "Since 引出五月的起點，敘述持續至今的變化，用現在完成式。主詞 the number 是單數，選 has risen。"
  },
  {
    "id": "my09",
    "mode": "R",
    "part": 6,
    "skill": "辨認上下句所指措施",
    "material": "Visitors kept asking which garden beds they were allowed to walk between. _____. The green symbols on these signs identify paths that are open to the public.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "The visitors arrived in small groups.",
      "The gardeners water the beds in the evening.",
      "We installed a sign at the entrance to each row.",
      "We ordered more seeds for next season."
    ],
    "right": 2,
    "why": "these signs 需要前文先提到標示。每排入口裝設的標示，也能解決訪客不清楚開放動線的問題。"
  },
  {
    "id": "my10",
    "mode": "R",
    "part": 6,
    "skill": "從語境判斷動詞",
    "material": "We have received both versions of your advertisement. To avoid printing the wrong one, please _____ which version you want us to use. Production will begin once we have your reply.",
    "prompt": "Which verb best fills the gap?",
    "choices": [
      "weigh",
      "specify",
      "fold",
      "postpone"
    ],
    "right": 1,
    "why": "印刷方手上有兩個版本，須請客戶明確指定其中一個。specify 表示明確指出。"
  },
  {
    "id": "my11",
    "mode": "R",
    "part": 7,
    "skill": "辨認換貨規定",
    "material": "Staff uniform exchanges • Unworn standard shirts may be exchanged for another size within 14 days. Bring your issue slip. Shirts with an employee's name stitched onto them can be exchanged only if the name was stitched incorrectly.",
    "prompt": "Which shirt qualifies for exchange solely because it is the wrong size?",
    "choices": [
      "A named shirt with the name spelled correctly.",
      "A standard shirt worn for one shift.",
      "An unworn standard shirt issued a month ago.",
      "An unworn standard shirt issued yesterday, with its issue slip."
    ],
    "right": 3,
    "why": "單因尺寸不合而換貨，須是未穿過的標準襯衫，且在領取後十四天內附領用單辦理。"
  },
  {
    "id": "my12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Translation service quote • Standard delivery takes five working days at $18 per page. Priority delivery takes two working days at $24 per page. A single $9 handling fee applies to each order.\nClient email • I need all four pages of our leaflet translated within three working days. Please send the pages together as one order.",
    "prompt": "What is the lowest quoted total that meets the client's deadline?",
    "choices": [
      "$72.",
      "$81.",
      "$96.",
      "$105."
    ],
    "right": 3,
    "why": "客戶三個工作天內需要成品，只有兩天的優先方案符合。四頁各 24 元，再加一次 9 元處理費，共 105 元。"
  },
  {
    "id": "mz01",
    "mode": "L",
    "part": 2,
    "skill": "辨認物品歸屬",
    "material": "Whose initials should appear beside each inspection result?",
    "prompt": "Choose the best response.",
    "choices": [
      "The technician who performed the check should initial it.",
      "Each result goes on a separate line.",
      "The inspection took place last week."
    ],
    "right": 0,
    "why": "Whose initials 詢問該由誰簽姓名縮寫，應由實際檢查的技術員簽註。"
  },
  {
    "id": "mz02",
    "mode": "L",
    "part": 2,
    "skill": "間接回應",
    "material": "Would this spot by the entrance work for the tasting table?",
    "prompt": "Choose the best response.",
    "choices": [
      "We have enough spoons.",
      "The fire exit has to stay clear.",
      "I tasted both recipes."
    ],
    "right": 1,
    "why": "對方提醒逃生出口必須保持暢通，暗示這裡不適合擺桌。"
  },
  {
    "id": "mz03",
    "mode": "L",
    "part": 3,
    "skill": "辨認調整包裝的原因",
    "material": "The invoices keep coming back with a crease through the barcode.||The envelopes are too short, so the team folds each invoice across the middle. Let's try the longer envelopes in this drawer.||I'll test one with the scanner.",
    "prompt": "Why does the second speaker suggest longer envelopes?",
    "choices": [
      "To include more than one invoice.",
      "To make the envelopes easier to weigh.",
      "To leave room for an address label.",
      "To avoid folding the barcode."
    ],
    "right": 3,
    "why": "短信封迫使人員從發票中間折起，折痕正好壓過條碼。換長信封可免折條碼。"
  },
  {
    "id": "mz04",
    "mode": "L",
    "part": 3,
    "skill": "判斷下一個步驟",
    "material": "The draft poster looks good on my screen, but I'm worried the light blue text will disappear against the paper.||Let's print just the heading on a scrap from the actual batch. That should tell us before we order a full run.||I'll get a sheet.",
    "prompt": "What do the speakers plan to do first?",
    "choices": [
      "Order paper in a darker color.",
      "Send the full poster to a printer.",
      "Print a small test on the intended paper.",
      "Remove the heading from the design."
    ],
    "right": 2,
    "why": "兩人想先用正式紙材試印標題，確認淺藍字的可讀性，再決定是否大量印刷。"
  },
  {
    "id": "mz05",
    "mode": "L",
    "part": 4,
    "skill": "時間變更",
    "material": "An update for participants in the evening ceramics course. The final session was planned for the last Monday in June. The instructor will be away that week, so we have brought the session forward by one week. It will still be held on a Monday evening in the same room.",
    "prompt": "When will the final session take place?",
    "choices": [
      "On the Monday one week before the original date.",
      "On the last Monday in June as planned.",
      "On the Monday one week after the original date.",
      "On the Sunday before the original date."
    ],
    "right": 0,
    "why": "brought the session forward by one week 表示提前一週，星期與時段均維持原安排。"
  },
  {
    "id": "mz06",
    "mode": "L",
    "part": 4,
    "skill": "辨認分流對象",
    "material": "Welcome to the business breakfast. If you requested a vegetarian meal when you registered, pick up a green place card from the desk beside the coffee urn. The servers use those cards to identify the correct tables. All other guests can go straight to their seats.",
    "prompt": "Who should collect a green place card?",
    "choices": [
      "Everyone attending the breakfast.",
      "The staff who serve the coffee.",
      "Guests who arrive without registering.",
      "Guests who ordered a vegetarian meal in advance."
    ],
    "right": 3,
    "why": "綠色座位卡供報名時已預訂素食的來賓領取，方便服務人員辨識送餐位置。"
  },
  {
    "id": "mz07",
    "mode": "R",
    "part": 5,
    "skill": "辨認條件連接詞",
    "material": "",
    "prompt": "Renters may use the workshop after hours _____ a supervisor is present throughout the session.",
    "choices": [
      "despite",
      "provided that",
      "because of",
      "instead of"
    ],
    "right": 1,
    "why": "空格後是完整子句，內容是下班後使用工作室的條件。provided that 表示「只要」。"
  },
  {
    "id": "mz08",
    "mode": "R",
    "part": 5,
    "skill": "詞性判斷",
    "material": "",
    "prompt": "The supplier agreed to replace the _____ components before the assembly line restarted.",
    "choices": [
      "defectively",
      "defects",
      "defective",
      "defectiveness"
    ],
    "right": 2,
    "why": "components 是名詞，需要形容詞 defective 修飾，表示有瑕疵的零件。"
  },
  {
    "id": "mz09",
    "mode": "R",
    "part": 6,
    "skill": "理解舉例關係",
    "material": "Our front desk can arrange several services for conference guests. _____, staff can book a taxi to the airport and print a boarding pass while you wait.",
    "prompt": "Which expression best fills the gap?",
    "choices": [
      "For example",
      "Nevertheless",
      "Otherwise",
      "As a result"
    ],
    "right": 0,
    "why": "第二句列舉櫃檯可代辦的具體服務，是前句的例子。"
  },
  {
    "id": "mz10",
    "mode": "R",
    "part": 6,
    "skill": "推論缺句的內容",
    "material": "The gallery used to lend tablets to visitors without recording which one each person took. This made it difficult to trace missing devices. _____. We now know exactly which visitor signed out each tablet.",
    "prompt": "Which sentence best fills the gap?",
    "choices": [
      "We bought thicker protective covers.",
      "A local artist designed the welcome screen.",
      "The gallery now opens earlier on Fridays.",
      "Staff now log the tablet number beside each borrower's name."
    ],
    "right": 3,
    "why": "若要追查遺失的平板，必須把設備編號與借用人配對。這也解釋了後句為何現在能查到借用人。"
  },
  {
    "id": "mz11",
    "mode": "R",
    "part": 7,
    "skill": "核對服務範圍",
    "material": "Costume cleaning service • Our standard service includes cleaning and pressing. We remove detachable buttons before cleaning and sew the same buttons back on at no extra cost. Supplying replacements for missing buttons is a separate, paid service.",
    "prompt": "Which task carries an additional charge?",
    "choices": [
      "Pressing a costume after cleaning.",
      "Sewing the original buttons back on.",
      "Supplying new buttons to replace missing ones.",
      "Removing detachable buttons before cleaning."
    ],
    "right": 2,
    "why": "拆下並縫回原有鈕扣包含在標準服務內。提供新鈕扣補上原本缺少的部分才要加收費用。"
  },
  {
    "id": "mz12",
    "mode": "R",
    "part": 7,
    "skill": "跨文件核對",
    "material": "Equipment desk inventory • Kit A includes a projector with an HDMI input and no speakers. Kit B includes a projector with an HDMI input and two speakers. Kit C includes a projector with two speakers but only a VGA input. No adapters are available.\nTrainer's request • My laptop has only an HDMI output. The room has no sound system, and participants need to hear the audio in my presentation. Please reserve a single kit.",
    "prompt": "Which kit meets both of the trainer's requirements?",
    "choices": [
      "Kit A only.",
      "Kit B only.",
      "Kit C only.",
      "Either Kit A or Kit C."
    ],
    "right": 1,
    "why": "講師需要 HDMI 連接，也需要喇叭。A 缺喇叭，C 只有 VGA 且無轉接器，只有 B 同時符合。"
  }
];
