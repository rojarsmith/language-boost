// Dedicated comparison items never enter mock papers, drills, or verification.
const similarQuestions = [
  {
    id:'similar-reply-1', mode:'L', part:2, material:'Do you still need the projector in this room?',
    clues:[{prompt:'對方想確認什麼？', options:['投影機放在哪個房間','投影機是否還有人要用','誰要負責簡報'], right:1}],
    choices:['The room is on the third floor.', 'Our last guest just finished her slides.', 'I can project the sales figures for June.'], right:1,
    reasons:['說的是房間的位置，無法判斷投影機是否還在使用。','最後一位來賓剛放完投影片，暗示現在可以收走投影機。','project 在這裡指預估銷售數字，沒有回答設備是否還需要。']
  },
  {
    id:'similar-reply-2', mode:'L', part:2, material:'Should I leave these samples at the front desk?',
    clues:[{prompt:'對方想確認什麼？', options:['該把樣品交到哪裡','供應商寄了幾份樣品','櫃檯今天幾點關閉'], right:0}],
    choices:['The supplier sent us three samples.', 'Yes, the desk is made of oak.', 'Nora is waiting for them in the lab.'], right:2,
    reasons:['樣品的數量無法決定交件地點。','desk 的材質與是否把樣品留在櫃檯無關。','Nora 正在實驗室等樣品，暗示應直接把樣品送去實驗室。']
  },
  {
    id:'similar-reply-3', mode:'L', part:2, material:'Can we send the invitations this afternoon?',
    clues:[{prompt:'對方想確認什麼？', options:['邀請函是誰寄來的','活動當天幾點入場','今天下午是否可以寄出邀請函'], right:2}],
    choices:['The venue still needs to confirm the date.', 'The invitations arrived by mail.', 'I really enjoyed the reception.'], right:0,
    reasons:['場地方還沒確認日期，暗示現在寄出邀請函太早。','說的是收到邀請函的方式，沒有回應今天能否寄出。','這是參加完活動的感想，無法回答寄送時機。']
  },
  {
    id:'similar-docs-1', mode:'R', part:7,
    clues:[
      {prompt:'Rental list 裡，哪一項決定車子載得動多少？', options:['兩種車都能搭貨梯','手推車限重 60 公斤，平台車限重 140 公斤'], right:1},
      {prompt:'Delivery note 對這次搬運有什麼限制？', options:['95 公斤的窯必須整件搬運','只要每趟少於 60 公斤就可拆件搬運'], right:0}
    ],
    material:'Rental list • A handcart carries up to 60 kg. A platform cart carries up to 140 kg. Both fit in the service lift.\nDelivery note • The kiln weighs 95 kg and must travel in one piece. Take it upstairs in the service lift.',
    prompt:'How should the crew move the kiln?', choices:['In two loads on the handcart.', 'In one load on the handcart.', 'In one load on the platform cart.', 'In two loads on the platform cart.'], right:2,
    evidence:'A platform cart carries up to 140 kg. / The kiln weighs 95 kg and must travel in one piece.',
    reasons:['窯必須整件搬運，不能分兩趟。','手推車只能載 60 公斤，載不動 95 公斤的窯。','平台車可載 140 公斤，能整件搬運 95 公斤的窯。','平台車能承重，但分兩趟違反整件搬運要求。']
  },
  {
    id:'similar-docs-2', mode:'R', part:7,
    clues:[
      {prompt:'依 Print shop rates，彩色海報自取適用哪個費率？', options:['每張 8 元，自取免運費','每張 8 元，另收 6 元運費'], right:0},
      {prompt:'Order email 指定哪一種交件方式與數量？', options:['寄送四張彩色海報','自取四張彩色海報'], right:1}
    ],
    material:'Print shop rates • Color posters cost $8 each. Black-and-white posters cost $5 each. Delivery costs $6 per order. Pickup is free.\nOrder email • Please print four copies of our poster in color. My colleague will collect them on Friday.',
    prompt:'How much should the print shop charge?', choices:['$32', '$38', '$20', '$26'], right:0,
    evidence:'Color posters cost $8 each. / Pickup is free. / Please print four copies of our poster in color. My colleague will collect them on Friday.',
    reasons:['四張彩色海報共 32 元，自取免運費。','38 元多算了一次配送費；同事會自取。','20 元是四張黑白海報的價格，訂單指定彩色。','26 元採用了黑白價格並加運費，兩者都不符訂單。']
  },
  {
    id:'similar-docs-3', mode:'R', part:7,
    clues:[
      {prompt:'Workshop schedule 列的浮水染開課時間是哪些？', options:['上午九點和下午兩點','上午十一點和下午三點'], right:1},
      {prompt:'Visitor message 中的旅客可在哪段時間參加？', options:['上午九點到中午','中午抵達後到下午五點'], right:1}
    ],
    material:'Workshop schedule • Binding starts at 9 a.m. and 2 p.m. Marbling starts at 11 a.m. and 3 p.m. All sessions last one hour.\nVisitor message • My train arrives at noon. I want to try marbling and can stay until five.',
    prompt:'Which session suits the visitor?', choices:['9 a.m.', '11 a.m.', '2 p.m.', '3 p.m.'], right:3,
    evidence:'Marbling starts at 11 a.m. and 3 p.m. / My train arrives at noon. I want to try marbling and can stay until five.',
    reasons:['九點是裝訂課，而且早於抵達時間。','十一點雖有浮水染課，但旅客中午才抵達。','下午兩點開的是裝訂課。','三點的浮水染課在旅客抵達後開始，四點結束，來得及參加。']
  }
];
