// Reserved for the next-day check after a completed shortlist exercise.
const stepVerificationQuestions = [
  {
    id:'step-check-reply-1', part:2, mode:'L', material:'Could you sign for the parcel at reception?',
    choices:["I'm on the train until noon.",'The sign points to the exit.','It was packed in a cardboard box.'], right:0,
    reasons:['說話者中午前都在火車上，暗示無法到櫃檯代簽。','把動詞 sign（簽收）誤當成名詞「指示牌」。','包裹用什麼包裝，無法回答能不能代簽。']
  },
  {
    id:'step-check-reply-2', part:2, mode:'L', material:'Why is the side entrance locked?',
    choices:['I usually take the side street.','The floor there is still wet.','The keys are on the blue ring.'], right:1,
    reasons:['平時走哪條路，無法解釋入口上鎖的原因。','地板還沒乾，暗示入口暫時關閉以免有人滑倒。','知道鑰匙放在哪裡，仍無法解釋為什麼上鎖。']
  },
  {
    id:'step-check-reply-3', part:2, mode:'L', material:'Do we have enough chairs for the briefing?',
    choices:['She chaired the last meeting.','The briefing starts at ten.',"I've asked the next office for six more."], right:2,
    reasons:['chaired 指主持會議，與座椅數量無關。','開始時間無法判斷座位夠不夠。','已向隔壁辦公室再借六張椅子，暗示現有的數量不足。']
  },
  {
    id:'step-check-docs-1', part:7, mode:'R',
    material:'Studio directory • Cedar has a sink and seats eight. Birch has a sink and seats twelve. Oak seats sixteen but has no sink.\nBooking request • Ten people will attend our watercolor class. We need a sink inside the studio to wash our brushes.',
    prompt:'Which studio meets both requirements?',choices:['Cedar only','Birch only','Oak only','Both Cedar and Birch'],right:1,
    evidence:'Birch has a sink and seats twelve. / Ten people will attend our watercolor class. We need a sink inside the studio to wash our brushes.',
    reasons:['Cedar 有水槽，但只坐得下八人。','Birch 有水槽，十二個座位足夠十人使用。','Oak 的座位足夠，卻沒有水槽。','兩間都有水槽，只有 Birch 容得下十人。']
  },
  {
    id:'step-check-docs-2', part:7, mode:'R',
    material:'Equipment desk • A locker costs $9 per day. Members pay $6 per day. A $5 refundable key deposit is collected once at pickup.\nVisitor note • I have a current membership and need one locker for two days. How much should I bring when I pick up the key?',
    prompt:'How much will the visitor pay at pickup?',choices:['$12','$18','$22','$17'],right:3,
    evidence:'Members pay $6 per day. A $5 refundable key deposit is collected once at pickup. / I have a current membership and need one locker for two days.',
    reasons:['12 元只有兩天的會員租金，未計取鑰匙時的押金。','18 元是兩天的一般租金，也未計押金。','22 元把押金按天加了兩次。','會員租兩天是 12 元，取鑰匙另付一次 5 元押金，共 17 元。']
  },
  {
    id:'step-check-docs-3', part:7, mode:'R',
    material:'Shuttle board • The Red shuttle leaves at 8:10 and reaches the pier at 8:45. The Blue shuttle leaves at 8:25 and reaches the pier at 8:55. The Green shuttle leaves at 8:40 and reaches the pier at 9:10.\nCrew message • We can leave the hotel at 8:20 at the earliest. Everyone must be at the pier by 9:00.',
    prompt:'Which shuttle can the crew take?',choices:['The Blue shuttle','The Red shuttle','The Green shuttle','Either Red or Blue'],right:0,
    evidence:'The Blue shuttle leaves at 8:25 and reaches the pier at 8:55. / We can leave the hotel at 8:20 at the earliest. Everyone must be at the pier by 9:00.',
    reasons:['藍線 8:25 出發、8:55 到達，符合兩個時間條件。','紅線 8:10 已開走，早於團隊能離開飯店的時間。','綠線 9:10 才抵達，超過集合期限。','兩班都在九點前抵達，但團隊趕不上紅線。']
  }
];
